// Claude 페이지(아티팩트) 빌드용 — 같은 OFL 폰트를 Google Fonts / jsDelivr 에서 불러온다
const CSS = [
  'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Black+Han+Sans&family=Jua&family=Nanum+Pen+Script&family=Do+Hyeon&family=Song+Myung&family=Nanum+Myeongjo:wght@400;700;800&family=Bagel+Fat+One&family=Gasoek+One&display=swap',
  'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css',
];
for (const href of CSS) {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}
export {};
