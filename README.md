# 소블루 말풍선 리뷰 빌더 (1단계 MVP)

**피드(4:5)·릴스(9:16) 둘 다 만들 수 있어요.** **바로 쓰기:** https://dmdud121212-alt.github.io/soblue-builder/  
`main`에 올리면 GitHub Actions가 테스트·빌드 후 GitHub Pages에 자동 배포합니다.

## 영상 · GIF
- 사진 칸에 사진, 영상(MP4·MOV), 움직이는 GIF 를 넣을 수 있어요.
- 게시물 영상은 **최대 3분**. 더 긴 영상은 3분 구간만 쓰고, [미디어] 탭에서 시작 위치를 고를 수 있어요.
- 영상·GIF 가 있는 장은 MP4(H.264, 1080×1350)로 저장돼요. 원본 소리(AAC)는 다시 인코딩하지 않고 그대로 넣어요.
- 영상 저장은 영상 길이만큼 걸려요(실제로 재생하면서 만듦). 그동안 화면을 켜 두세요.

## 실행
```bash
npm install
npm run dev          # http://localhost:5173 (폰은 같은 와이파이에서 표시되는 Network 주소로 접속)
```

## 확인
```bash
npm test             # 단위 테스트 (PNG 해상도 판독, 파일명, 말풍선 11종, 템플릿, 15장 제한)
npm run build        # 타입 검사 + 배포용 빌드 (dist/)
npm run test:e2e     # 빌드 결과를 브라우저로 열어 추출 PNG가 1080×1350 / 2x 2160×2700인지 확인
```

## 소블루 스티커 다시 자르기
```bash
npm run slice        # references/character/*.jpg → src/assets/soblue/*.png
```
※ 원본 시트(`references/`)는 이 공개 저장소에 올리지 않았습니다. 다시 자르려면 원본을 `references/character/`에 넣고 실행하세요.
결과는 앱의 `#/assets` 페이지에서 투명 배경 위로 확인할 수 있습니다.
글자 없는 원본 PNG가 있으면 `src/assets/soblue/`에 넣고 `manifest.json`에 등록하면 됩니다.

## 확장
- 말풍선 모양: `src/bubbles/shapes/*.ts` 파일 추가
- 스킨: `src/skins/*.ts` / 글자 스티커: `src/textfx/presets/*.ts`
- 장 템플릿: `src/templates/slides/*.json`, 홈 세트: `src/templates/sets.json`
