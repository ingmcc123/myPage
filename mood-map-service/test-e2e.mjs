// 모바일 뷰포트 + 가짜 GPS 좌표로 "기분 검색 → 추천 메뉴 → 매장 표시" 전체 플로우를 점검하는 스모크 테스트.
// 사용법: 1) 별도 터미널에서 `npm start`로 서버를 띄운 뒤 2) `npm run test:e2e` 실행 (최초 1회 `npx playwright install chromium` 필요)
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const run = async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, // iPhone 12/13 mobile viewport
    geolocation: { latitude: 37.4979, longitude: 127.0276 }, // 강남역
    permissions: ['geolocation'],
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`console.error: ${msg.text()}`);
  });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });

  await page.waitForSelector('#locationLabel');
  await page.waitForFunction(
    () => document.getElementById('locationLabel').textContent.includes('확인됨'),
    { timeout: 10000 }
  );
  console.log('✅ 현재 위치 확인:', await page.textContent('#locationLabel'));

  const mapFallbackVisible = await page.isVisible('#mapFallback');
  console.log(`ℹ️  지도 표시 상태: ${mapFallbackVisible ? '폴백 화면(지도 키 없음)' : '지도 렌더링됨'}`);

  await page.fill('#moodInput', '오늘따라 너무 우울하고 힘든 하루였어');
  await page.click('#searchBtn');

  await page.waitForSelector('.menu-chip', { timeout: 10000 });
  const chipTexts = await page.$$eval('.menu-chip', (nodes) => nodes.map((n) => n.textContent.trim()));
  console.log('✅ 추천 메뉴 칩 개수:', chipTexts.length);
  chipTexts.forEach((t, i) => console.log(`   ${i + 1}.`, t.replace(/\s+/g, ' ')));

  if (chipTexts.length === 0) throw new Error('추천 메뉴가 렌더링되지 않았습니다.');

  await page.click('.menu-chip');
  await page.waitForSelector('#storeStrip:not(.hidden)', { timeout: 5000 });
  const storeCount = await page.$$eval('.store-card', (nodes) => nodes.length);
  console.log('✅ 선택된 메뉴의 매장 카드 개수:', storeCount);
  if (storeCount === 0) throw new Error('매장 카드가 렌더링되지 않았습니다.');

  const firstStoreText = await page.textContent('.store-card');
  console.log('   첫 매장:', firstStoreText.replace(/\s+/g, ' '));

  await page.screenshot({ path: 'e2e-screenshot.png', fullPage: false });
  console.log('📸 스크린샷 저장: e2e-screenshot.png');

  if (consoleErrors.length) {
    console.log('⚠️  콘솔/페이지 에러 발생:');
    consoleErrors.forEach((e) => console.log('  -', e));
  } else {
    console.log('✅ 콘솔 에러 없음');
  }

  await browser.close();

  const fatalErrors = consoleErrors.filter(
    (e) => !e.includes('naver') && !e.includes('MAPS_SDK') && !e.includes('NO_CLIENT_ID')
  );
  if (fatalErrors.length) {
    console.error('❌ 치명적인 콘솔 에러 발견');
    process.exit(1);
  }

  console.log('\n🎉 전체 플로우 테스트 통과');
};

run().catch((err) => {
  console.error('❌ 테스트 실패:', err);
  process.exit(1);
});
