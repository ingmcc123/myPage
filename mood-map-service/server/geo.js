const EARTH_RADIUS_METERS = 6371000;

const toRad = (deg) => (deg * Math.PI) / 180;

/** 하버사인 공식으로 두 좌표 사이의 직선 거리(m)를 계산 */
function distanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/** 사람이 읽기 쉬운 도보 예상 시간/거리 텍스트로 변환 (평균 도보 속도 약 67m/분 가정) */
function toWalkingLabel(meters) {
  const minutes = Math.max(1, Math.round(meters / 67));
  if (meters < 1000) {
    return `도보 약 ${minutes}분 (${Math.round(meters)}m)`;
  }
  return `도보 약 ${minutes}분 (${(meters / 1000).toFixed(1)}km)`;
}

/** 위/경도 좌표에 임의의 방위각(deg)과 거리(m)만큼 오프셋을 적용한 새 좌표 반환 */
function offsetCoordinate(lat, lng, bearingDeg, meters) {
  const bearing = toRad(bearingDeg);
  const angularDistance = meters / EARTH_RADIUS_METERS;
  const lat1 = toRad(lat);
  const lng1 = toRad(lng);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDistance) +
      Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing)
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
      Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2)
    );

  return { lat: (lat2 * 180) / Math.PI, lng: (lng2 * 180) / Math.PI };
}

module.exports = { distanceMeters, toWalkingLabel, offsetCoordinate };
