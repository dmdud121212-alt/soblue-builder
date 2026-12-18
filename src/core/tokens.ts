// 브랜드 토큰 — references/character, text-stickers, 시안에서 추출
// soblue: 캐릭터 몸통 실제 색(#7CC0F8 근처), deep/signature 는 시안 값 사용
export const T = {
  soblue: '#7CC0F8',
  soblueDeep: '#1F3A93',
  signature: '#1E3FD8',
  signatureLight: '#4F7BFF',
  signatureTint: '#C3CEFF',
  accentOnDark: '#9DB5FF',
  ink: '#111111',
  paper: '#F5F4EF',
  white: '#FFFFFF',
  halftone: '#BDBDBD',
  halftoneDark: '#B9B9B9',
} as const;

export const FONTS = {
  sans: 'Noto Sans KR',
  batang: 'Gowun Batang',
  dodum: 'Gowun Dodum',
  display: 'Black Han Sans',
  jua: 'Jua',
  pen: 'Nanum Pen Script',
  dohyeon: 'Do Hyeon',
  songmyung: 'Song Myung',
  myeongjo: 'Nanum Myeongjo',
  pixel: 'Galmuri11',
  bagel: 'Bagel Fat One',
  gasoek: 'Gasoek One',
} as const;

/** 폰트 선택 목록 (UI 표시 이름 = 대체 원본 폰트 안내 포함) */
export const FONT_OPTIONS: { family: string; label: string; weights: number[] }[] = [
  { family: FONTS.sans, label: '본고딕 (KoPub 돋움 대체)', weights: [400, 500, 700, 900] },
  { family: FONTS.batang, label: '고운바탕 (KoPub 바탕 대체)', weights: [400, 700] },
  { family: FONTS.dodum, label: '고운돋움 (서울남산장체 대체)', weights: [400] },
  { family: FONTS.display, label: '검은고딕 (레트로 제목)', weights: [400] },
  { family: FONTS.jua, label: '배민 주아', weights: [400] },
  { family: FONTS.pen, label: '나눔손글씨 펜', weights: [400] },
  { family: FONTS.dohyeon, label: '배민 도현 (경기천년제목 대체)', weights: [400] },
  { family: FONTS.songmyung, label: '송명 (국립박물관 클래식 대체)', weights: [400] },
  { family: FONTS.myeongjo, label: '나눔명조 (서울한강체 대체)', weights: [400, 700, 800] },
  { family: FONTS.pixel, label: '갈무리11 (픽셀)', weights: [400, 700] },
  { family: FONTS.bagel, label: '베이글 팻 (둥근 왕굵은 제목)', weights: [400] },
  { family: FONTS.gasoek, label: '가석 (각진 왕굵은 제목)', weights: [400] },
];

export const PALETTE = ['#111111', '#FFFFFF', '#1E3FD8', '#1F3A93', '#7CC0F8', '#9DB5FF', '#BDBDBD', '#555555', '#E2364B'];
