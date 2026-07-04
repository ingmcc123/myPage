const config = require('./config');
const { distanceMeters, toWalkingLabel } = require('./geo');

const LOCAL_SEARCH_URL = 'https://openapi.naver.com/v1/search/local.json';

/** 응답에 포함된 <b> 강조 태그와 HTML 엔티티를 제거해 순수 텍스트로 변환 */
function stripHtml(text) {
  return String(text || '')
    .replace(/<\/?b>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

/** 네이버 지역 검색 API의 mapx/mapy(WGS84 * 10^7 정수)를 위경도 실수로 변환 */
function toLatLng(item) {
  return {
    lng: Number(item.mapx) / 10000000,
    lat: Number(item.mapy) / 10000000,
  };
}

/**
 * 네이버 지역 검색(Local Search) API를 호출해 주어진 쿼리에 대한 매장 목록을 가져온 뒤,
 * 사용자 현재 위치 기준 도보 반경 이내로 필터링해 가까운 순으로 정렬해 반환한다.
 *
 * @param {object} params
 * @param {string} params.query 검색어 (예: "강남구 역삼동 국밥")
 * @param {number} params.userLat
 * @param {number} params.userLng
 * @param {number} [params.walkRadius] 미터 단위 도보 반경. 생략 시 설정값 사용
 * @param {number} [params.limit] 반환할 최대 매장 수
 * @returns {Promise<Array>} 거리순 정렬된 매장 배열
 */
async function searchStoresForMenu({ query, userLat, userLng, walkRadius, limit = 5 }) {
  if (!config.isLiveSearchEnabled) {
    throw new Error('NAVER_LOCAL_SEARCH_DISABLED');
  }

  const radius = walkRadius || config.walkRadiusMeters;
  const url = new URL(LOCAL_SEARCH_URL);
  url.searchParams.set('query', query);
  url.searchParams.set('display', '30');
  url.searchParams.set('sort', 'comb');

  const response = await fetch(url, {
    headers: {
      'X-Naver-Client-Id': config.naverSearchClientId,
      'X-Naver-Client-Secret': config.naverSearchClientSecret,
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`NAVER_LOCAL_SEARCH_FAILED: ${response.status} ${body}`);
  }

  const data = await response.json();
  const items = Array.isArray(data.items) ? data.items : [];

  const stores = items
    .map((item, index) => {
      const { lat, lng } = toLatLng(item);
      const dist = distanceMeters(userLat, userLng, lat, lng);
      return {
        id: `live-${index}-${lat.toFixed(6)}-${lng.toFixed(6)}`,
        name: stripHtml(item.title),
        category: stripHtml(item.category),
        address: stripHtml(item.address),
        roadAddress: stripHtml(item.roadAddress),
        lat,
        lng,
        distanceMeters: Math.round(dist),
        walkingLabel: toWalkingLabel(dist),
        link: item.link || '',
        isMock: false,
      };
    })
    .filter((store) => Number.isFinite(store.lat) && Number.isFinite(store.lng))
    .filter((store) => store.distanceMeters <= radius)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  return stores.slice(0, limit);
}

module.exports = { searchStoresForMenu };
