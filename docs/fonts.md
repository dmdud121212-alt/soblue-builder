# 폰트 라이선스 확인 기록

번들 폰트는 모두 npm 패키지(`@fontsource/*` Google Fonts 배포본, 갈무리는 `galmuri`)로 넣었고, **SIL Open Font License 1.1(OFL)** 입니다.
OFL은 상업적 이용·웹폰트 임베딩·이미지(PNG) 결과물 상업 사용이 모두 허용됩니다. (폰트 파일 자체 단독 판매만 금지)
확인 방법: 각 패키지의 `node_modules/@fontsource/<이름>/LICENSE` 파일.

## 번들한 폰트 (1단계)
| 폰트 | 패키지 | 라이선스 | 쓰임 |
|---|---|---|---|
| Noto Sans KR (본고딕) | @fontsource/noto-sans-kr | OFL 1.1 | UI, 기본 템플릿, 글자 스티커, 일반 대사 (KoPub 돋움 대체) |
| 고운바탕 | @fontsource/gowun-batang | OFL 1.1 | 바탕체 무드, 나레이션B (KoPub 바탕·경기천년바탕 대체) |
| 고운돋움 | @fontsource/gowun-dodum | OFL 1.1 | 사각 대사 (서울남산장체 대체) |
| 나눔명조 | @fontsource/nanum-myeongjo | OFL 1.1 | 생각 말풍선, 감성형 표지 |
| 송명 | @fontsource/song-myung | OFL 1.1 | 이세계 언어 (국립박물관문화재단 클래식 대체) |
| 검은고딕 | @fontsource/black-han-sans | OFL 1.1 | 분노 (국대떡볶이체 대체) |
| 도현 | @fontsource/do-hyeon | OFL 1.1 | 나레이션A (경기천년제목 대체) |
| 주아 | @fontsource/jua | OFL 1.1 | 귀여운 대사 (배달의민족 주아와 같은 계열의 OFL 배포본) |
| 나눔손글씨 펜 | @fontsource/nanum-pen-script | OFL 1.1 | 아무말 (손글씨) |
| 베이글 팻 원 | @fontsource/bagel-fat-one | OFL 1.1 | 레트로 입체 블루 글자 스티커 (둥근 왕굵은 글자) |
| 가석 원 | @fontsource/gasoek-one | OFL 1.1 | 글자 스티커 글꼴 선택지 (각진 왕굵은 글자) |
| 갈무리11 | galmuri (npm) | OFL 1.1 | 도트 스킨 (픽셀) |

## 기획서 후보 중 번들하지 않은 폰트
| 폰트 | 이유 / 대체 |
|---|---|
| KoPub 돋움·바탕 | 무료이나 재배포 조건이 별도 약관(한국출판인회의). 웹 임베딩 재배포 확인 전까지 Noto Sans KR·고운바탕으로 대체 |
| 서울남산장체·서울한강체 | 서울시 서체 — 무료 사용 가능하나 npm 배포본이 없어 1단계는 고운돋움/나눔명조로 대체. 원하면 폰트 업로드(2단계)로 추가 |
| 나눔바른고딕 | OFL이지만 npm 웹폰트 배포본 부재 → Noto Sans KR 900 + 기울기로 외침 표현 |
| 국대떡볶이체, 국립박물관문화재단 클래식, 경기천년제목·바탕 | 기관 배포 폰트로 약관이 각각 다름 → 확인 전 제외, 위 대체 폰트 사용 |
| 윤디자인 계열, 다래손글씨 | 기획서 지침대로 제외 (라이선스 불확실) |

사용자 폰트 업로드(TTF/OTF/WOFF2)와 말풍선별 기본 폰트 매핑 변경은 2단계에서 구현합니다.
