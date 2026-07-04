const { offsetCoordinate, distanceMeters, toWalkingLabel } = require('./geo');

/** 문자열을 32bit 정수 해시로 변환 (외부 라이브러리 없이 결정적 시드 생성용) */
function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

/** mulberry32 시드 기반 의사난수 생성기 (매 요청마다 같은 위치/메뉴면 비슷한 결과가 나오도록) */
function createRng(seed) {
  let a = seed;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAME_PREFIXES = ['동네', '골목', '원조', '전통', '유명', '단골', '엄마손', '정성', '행복', '옛날'];
const NAME_SUFFIXES = ['맛집', '식당', '하우스', '전문점', '포차', '가게', '키친', '분식'];
const ROAD_NAMES = ['중앙로', '역전길', '먹자골목', '큰길가', '뒷골목', '상가길', '시장길'];

/**
 * 실제 매장 검색 API 키가 없을 때, 데모/개발 목적으로 현재 위치 주변의
 * 그럴듯한 매장 목업 데이터를 생성한다. 실제 서비스에서는 naverLocalSearch 모듈로 대체된다.
 */
function generateMockStores({ menuLabel, menuId, userLat, userLng, walkRadius, limit = 5 }) {
  const seed = hashString(`${menuId}:${Math.round(userLat * 1000)}:${Math.round(userLng * 1000)}`);
  const rng = createRng(seed);

  const count = Math.min(limit, 4 + Math.floor(rng() * 2)); // 4~5개
  const stores = [];

  for (let i = 0; i < count; i += 1) {
    const bearing = rng() * 360;
    const minDistance = 120;
    const maxDistance = Math.max(minDistance + 50, walkRadius * 0.92);
    const dist = minDistance + rng() * (maxDistance - minDistance);
    const coord = offsetCoordinate(userLat, userLng, bearing, dist);

    const prefix = NAME_PREFIXES[Math.floor(rng() * NAME_PREFIXES.length)];
    const suffix = NAME_SUFFIXES[Math.floor(rng() * NAME_SUFFIXES.length)];
    const road = ROAD_NAMES[Math.floor(rng() * ROAD_NAMES.length)];
    const buildingNo = 1 + Math.floor(rng() * 120);

    const actualDistance = distanceMeters(userLat, userLng, coord.lat, coord.lng);

    stores.push({
      id: `mock-${menuId}-${i}`,
      name: `${prefix} ${menuLabel} ${suffix}`,
      category: `음식점 > ${menuLabel}`,
      address: `${road} ${buildingNo}`,
      roadAddress: `${road} ${buildingNo}`,
      lat: coord.lat,
      lng: coord.lng,
      distanceMeters: Math.round(actualDistance),
      walkingLabel: toWalkingLabel(actualDistance),
      link: '',
      isMock: true,
    });
  }

  return stores.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

module.exports = { generateMockStores };
