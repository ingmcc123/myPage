const path = require('path');
const express = require('express');

const config = require('./config');
const { analyzeMood } = require('./moodAnalyzer');
const { searchStoresForMenu } = require('./naverLocalSearch');
const { generateMockStores } = require('./mockStores');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/config', (_req, res) => {
  res.json({
    naverMapClientId: config.naverMapClientId,
    walkRadiusMeters: config.walkRadiusMeters,
    liveSearch: config.isLiveSearchEnabled,
  });
});

/** 특정 메뉴 후보에 대한 매장 목록을 (가능하면 실시간 검색으로, 아니면 목업으로) 조회 */
async function resolveStoresForCandidate(candidate, { userLat, userLng, region, walkRadius }) {
  let stores = [];
  let usedMock = !config.isLiveSearchEnabled;

  if (config.isLiveSearchEnabled) {
    try {
      const scopedQuery = region ? `${region} ${candidate.query}` : candidate.query;
      stores = await searchStoresForMenu({
        query: scopedQuery,
        userLat,
        userLng,
        walkRadius,
        limit: 5,
      });

      if (stores.length === 0 && region) {
        stores = await searchStoresForMenu({
          query: candidate.query,
          userLat,
          userLng,
          walkRadius,
          limit: 5,
        });
      }
    } catch (err) {
      console.error(`[naverLocalSearch] "${candidate.label}" 검색 실패, 목업으로 대체합니다:`, err.message);
      usedMock = true;
    }
  }

  if (stores.length === 0) {
    stores = generateMockStores({
      menuLabel: candidate.label,
      menuId: candidate.id,
      userLat,
      userLng,
      walkRadius,
      limit: 5,
    });
    usedMock = true;
  }

  return { stores, usedMock };
}

const MAX_RECOMMENDATIONS = 4;
const CANDIDATE_POOL_SIZE = 8;

app.post('/api/recommend', async (req, res) => {
  const { mood, lat, lng, region } = req.body || {};

  if (typeof mood !== 'string' || !mood.trim()) {
    return res.status(400).json({ error: '기분을 나타내는 문장을 입력해주세요.' });
  }

  const userLat = Number(lat);
  const userLng = Number(lng);
  if (!Number.isFinite(userLat) || !Number.isFinite(userLng)) {
    return res.status(400).json({ error: '현재 위치 정보(lat, lng)가 필요합니다.' });
  }

  const walkRadius = config.walkRadiusMeters;
  const candidates = analyzeMood(mood, CANDIDATE_POOL_SIZE);
  const recommendations = [];
  let anyMockUsed = false;

  for (const candidate of candidates) {
    if (recommendations.length >= MAX_RECOMMENDATIONS) break;

    const { stores, usedMock } = await resolveStoresForCandidate(candidate, {
      userLat,
      userLng,
      region: typeof region === 'string' ? region.trim() : '',
      walkRadius,
    });

    if (stores.length === 0) continue;

    anyMockUsed = anyMockUsed || usedMock;
    recommendations.push({
      id: candidate.id,
      label: candidate.label,
      emoji: candidate.emoji,
      reason: candidate.reason,
      matchScore: candidate.score,
      storeCount: stores.length,
      isMock: usedMock,
      stores,
    });
  }

  res.json({
    mood: mood.trim(),
    walkRadiusMeters: walkRadius,
    liveSearch: config.isLiveSearchEnabled,
    usedMock: anyMockUsed,
    recommendations,
  });
});

app.listen(config.port, () => {
  const mode = config.isLiveSearchEnabled ? '실시간 네이버 검색' : '목업(mock) 데이터';
  console.log(`mood-map-service가 http://localhost:${config.port} 에서 실행 중입니다. (매장 검색 모드: ${mode})`);
  if (!config.naverMapClientId) {
    console.warn('⚠️  NAVER_MAP_CLIENT_ID가 설정되지 않았습니다. 지도는 안내 화면으로 대체 표시됩니다. .env를 확인하세요.');
  }
});
