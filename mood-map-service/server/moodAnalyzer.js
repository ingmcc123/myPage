/**
 * 텍스트로 표현된 추상적인 "기분"을 분석해서 어울리는 메뉴 카테고리를 추천하는 모듈.
 * 외부 NLP API 없이도 동작하도록 키워드 사전 기반의 경량 규칙 엔진으로 구현했습니다.
 */

const MENU_CATALOG = [
  {
    id: 'gukbap',
    label: '국밥',
    emoji: '🍲',
    query: '국밥',
    keywords: ['우울', '슬프', '슬픔', '눈물', '속상', '힘들', '지치', '지침', '기운', '위로', '쓸쓸', '허전', '외로', '축 처지', '멘붕', '번아웃'],
    reason: '마음이 지칠 땐 뜨끈한 국물 한 그릇이 큰 위로가 되어줘요.',
  },
  {
    id: 'ramyeon',
    label: '라면',
    emoji: '🍜',
    query: '라면',
    keywords: ['귀찮', '나른', '무기력', '집순이', '집돌이', '그냥', '심심', '아무거나', '평범'],
    reason: '별생각 없이 편하게, 부담 없는 한 그릇이 어울려요.',
  },
  {
    id: 'jjambbong',
    label: '짬뽕',
    emoji: '🌶️',
    query: '짬뽕',
    keywords: ['답답', '체증', '얼큰', '개운', '땀 빼고 싶'],
    reason: '얼큰하고 개운한 국물로 답답한 속을 확 풀어보세요.',
  },
  {
    id: 'tteokbokki',
    label: '떡볶이',
    emoji: '🔥',
    query: '떡볶이',
    keywords: ['스트레스', '짜증', '화나', '빡치', '열받', '분노', '억울', '매운거', '매운 거', '매콤'],
    reason: '스트레스는 매콤달콤한 맛으로 날려버리는 게 최고죠.',
  },
  {
    id: 'malatang',
    label: '마라탕',
    emoji: '🌶️',
    query: '마라탕',
    keywords: ['자극', '화끈', '얼얼', '중독', '텐션', '불태우'],
    reason: '화끈하고 얼얼한 마라의 매력이 기분 전환에 딱이에요.',
  },
  {
    id: 'coffee',
    label: '커피',
    emoji: '☕',
    query: '카페',
    keywords: ['피곤', '졸림', '졸려', '집중', '몽롱', '나른', '잠', '아침', '출근', '카페인'],
    reason: '나른한 기분엔 향긋한 커피 한 잔으로 정신을 깨워보세요.',
  },
  {
    id: 'dessert',
    label: '디저트',
    emoji: '🍰',
    query: '디저트',
    keywords: ['달달', '당떨어', '당 떨어', '기분전환', '기분 전환', '소소한 행복', '힐링', '토닥'],
    reason: '당 충전이 필요한 순간엔 달콤한 디저트가 정답이에요.',
  },
  {
    id: 'pasta',
    label: '파스타',
    emoji: '🍝',
    query: '파스타',
    keywords: ['설렘', '설레', '데이트', '기분좋', '기분 좋', '두근', '산뜻', '경쾌', '좋아', '좋다', '좋은 일'],
    reason: '설레는 기분엔 근사한 파스타 한 접시로 분위기를 내보세요.',
  },
  {
    id: 'steak',
    label: '스테이크',
    emoji: '🥩',
    query: '스테이크',
    keywords: ['축하', '기념일', '뿌듯', '성취', '승진', '합격', '자축', '특별한 날'],
    reason: '스스로를 축하하고 싶은 날엔 근사한 한 끼가 필요해요.',
  },
  {
    id: 'sushi',
    label: '초밥',
    emoji: '🍣',
    query: '초밥',
    keywords: ['고급', '리프레시', '재충전', '여유', '기분내고', '기분 내고'],
    reason: '깔끔하고 정갈한 한 끼로 스스로를 대접해보세요.',
  },
  {
    id: 'naengmyeon',
    label: '냉면',
    emoji: '🍧',
    query: '냉면',
    keywords: ['더워', '더움', '무더위', '땀', '시원한', '찜통', '열대야'],
    reason: '더운 날엔 시원한 면발로 열기를 식혀보세요.',
  },
  {
    id: 'samgyeopsal',
    label: '삼겹살',
    emoji: '🥓',
    query: '삼겹살',
    keywords: ['회식', '든든', '힘내', '기운내', '허기', '배고파', '보양'],
    reason: '든든하게 배를 채우면 기운이 다시 날 거예요.',
  },
  {
    id: 'chicken',
    label: '치킨',
    emoji: '🍗',
    query: '치킨',
    keywords: ['행복', '주말', '한주 고생', '수고', '치맥', '축배', '신나', '신남', '즐겁', '즐거워', '최고', '기쁘', '기쁨', '룰루랄라'],
    reason: '행복한 순간엔 역시 치킨이 빠질 수 없죠.',
  },
  {
    id: 'salad',
    label: '샐러드',
    emoji: '🥗',
    query: '샐러드',
    keywords: ['가볍', '산뜻', '개운', '다이어트', '건강', '상쾌', '깨끗'],
    reason: '가볍고 산뜻한 기분엔 건강한 한 끼가 잘 어울려요.',
  },
  {
    id: 'jeongol',
    label: '전골',
    emoji: '🍲',
    query: '전골',
    keywords: ['춥', '쌀쌀', '겨울', '한기', '으슬'],
    reason: '쌀쌀할 땐 보글보글 끓는 전골로 몸을 녹여보세요.',
  },
  {
    id: 'bingsu',
    label: '빙수',
    emoji: '🍨',
    query: '빙수',
    keywords: ['짜증', '무더움', '답답한 날씨', '더위'],
    reason: '시원한 빙수 한 그릇이면 답답함이 싹 풀릴 거예요.',
  },
  {
    id: 'brunch',
    label: '브런치',
    emoji: '🥐',
    query: '브런치',
    keywords: ['여유', '느긋', '주말 아침', '힐링', '휴식'],
    reason: '느긋한 기분엔 여유로운 브런치 타임이 딱이에요.',
  },
];

const DEFAULT_POOL_IDS = ['gukbap', 'coffee', 'ramyeon', 'pasta', 'tteokbokki', 'brunch'];

// 명시적으로 매칭되는 메뉴 카테고리가 부족할 때, 대략적인 긍/부정 뉘앙스만이라도 파악해서
// 조금 더 그럴듯한 기본 추천 풀을 고르기 위한 경량 감성 힌트 사전
const POSITIVE_HINTS = ['좋', '행복', '신나', '신남', '기쁘', '기쁨', '최고', '즐겁', '설레', '두근', '즐거워', '만족'];
const NEGATIVE_HINTS = ['싫', '짜증', '화나', '우울', '슬프', '힘들', '스트레스', '속상', '답답', '피곤', '지치', '나쁘', '최악'];

const POSITIVE_POOL_IDS = ['chicken', 'pasta', 'dessert', 'steak', 'sushi'];
const NEGATIVE_POOL_IDS = ['gukbap', 'tteokbokki', 'ramyeon', 'malatang', 'coffee'];

const normalize = (text) => (text || '').trim().toLowerCase();

function pickFallbackPoolIds(text) {
  const positiveCount = POSITIVE_HINTS.filter((kw) => text.includes(kw)).length;
  const negativeCount = NEGATIVE_HINTS.filter((kw) => text.includes(kw)).length;
  if (positiveCount > negativeCount) return POSITIVE_POOL_IDS;
  if (negativeCount > positiveCount) return NEGATIVE_POOL_IDS;
  return DEFAULT_POOL_IDS;
}

/**
 * @param {string} moodText 사용자가 입력한 기분/상황 텍스트
 * @param {number} maxCandidates 반환할 최대 카테고리 수
 * @returns {{id:string,label:string,emoji:string,query:string,reason:string,score:number}[]}
 */
function analyzeMood(moodText, maxCandidates = 6) {
  const text = normalize(moodText);

  const scored = MENU_CATALOG.map((menu) => {
    const matched = menu.keywords.filter((kw) => text.includes(kw));
    return { menu, score: matched.length, matched };
  }).filter((entry) => entry.score > 0);

  scored.sort((a, b) => b.score - a.score);

  const picked = [];
  const seen = new Set();

  for (const entry of scored) {
    if (picked.length >= maxCandidates) break;
    picked.push(entry);
    seen.add(entry.menu.id);
  }

  // 매칭된 카테고리가 부족하면, 대략적인 긍/부정 뉘앙스를 반영한 기본 풀로 채워서
  // 항상 몇 가지는 그럴듯하게 추천되도록 함
  if (picked.length < maxCandidates) {
    const fallbackIds = pickFallbackPoolIds(text);
    const fallbackOrder = [...fallbackIds, ...DEFAULT_POOL_IDS];
    for (const id of fallbackOrder) {
      if (picked.length >= maxCandidates) break;
      if (seen.has(id)) continue;
      const menu = MENU_CATALOG.find((m) => m.id === id);
      if (menu) {
        picked.push({ menu, score: 0, matched: [] });
        seen.add(id);
      }
    }
  }

  return picked.map(({ menu, score }) => ({
    id: menu.id,
    label: menu.label,
    emoji: menu.emoji,
    query: menu.query,
    reason: menu.reason,
    score,
  }));
}

module.exports = { analyzeMood, MENU_CATALOG };
