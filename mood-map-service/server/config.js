require('dotenv').config();

const toNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const config = {
  port: toNumber(process.env.PORT, 3000),
  naverMapClientId: process.env.NAVER_MAP_CLIENT_ID || '',
  naverSearchClientId: process.env.NAVER_SEARCH_CLIENT_ID || '',
  naverSearchClientSecret: process.env.NAVER_SEARCH_CLIENT_SECRET || '',
  walkRadiusMeters: toNumber(process.env.WALK_RADIUS_METERS, 1200),
};

config.isLiveSearchEnabled = Boolean(
  config.naverSearchClientId && config.naverSearchClientSecret
);

module.exports = config;
