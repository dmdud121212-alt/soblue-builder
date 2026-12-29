// 프로젝트 전역 데이터 구조

export type Align = 'left' | 'center' | 'right';
export type PhotoFilter = 'none' | 'gray' | 'duotone';

export interface BaseEl {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  opacity?: number;
  locked?: boolean;
}

export interface PhotoEl extends BaseEl {
  type: 'photo';
  w: number;
  h: number;
  /** 에셋 키 (up:<id>) — 비어 있으면 빈 슬롯 */
  src?: string;
  zoom: number;
  /** -1..1, 프레임 안 위치 (0 = 가운데) */
  ox: number;
  oy: number;
  filter: PhotoFilter;
  placeholder?: string;
  /** 배경 레이어(하프톤·그라데이션 아래)에 그림. 프레임 고정, 드래그 = 사진 이동 */
  background?: boolean;
  border?: { color: string; width: number } | null;
  /** 영상: 사용할 구간 시작(초). 구간 길이는 최대 3분 */
  trimStart?: number;
  /** 영상: 내보낼 때 원본 소리 빼기 */
  muted?: boolean;
}

export interface StickerEl extends BaseEl {
  type: 'sticker';
  w: number;
  h: number;
  src: string;
  /** 흰 테두리 두께(px, 0 = 없음) */
  outline: number;
  flipX?: boolean;
}

export interface BubbleEl extends BaseEl {
  type: 'bubble';
  w: number;
  h: number;
  shape: string;
  skin: string;
  text: string;
  font: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  /** 기울기(도) */
  skew: number;
  align: Align;
  vertical: boolean;
  lineHeight: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  textColor: string;
  /** 꼬리 끝점(말풍선 좌상단 기준 로컬 좌표). null = 꼬리 없음 */
  tail: { x: number; y: number } | null;
  roughness: number;
  seed: number;
  /** 글자 바깥 테두리 (말풍선 없는 모양용) */
  halo?: { color: string; width: number } | null;
}

export interface BoxStyle {
  fill: string;
  fillOpacity?: number;
  stroke: string;
  strokeWidth: number;
  padX: number;
  padY: number;
  radius: number;
  /** 오프셋 그림자 박스 */
  shadow?: { dx: number; dy: number; color: string } | null;
  /** 바깥 점선 테두리 */
  dotted?: boolean;
}

export interface TextEl extends BaseEl {
  type: 'text';
  /** 0 = 글자에 맞춤(hug), 그 외 = 고정 너비 + 자동 줄바꿈 */
  w: number;
  text: string;
  font: string;
  fontSize: number;
  fontWeight: number;
  italic?: boolean;
  color: string;
  /** *별표* 로 감싼 부분의 색 (키워드 강조) */
  accent: string;
  align: Align;
  lineHeight: number;
  letterSpacing: number;
  /** 외곽선만 있는 글자 */
  outline?: { color: string; width: number } | null;
  /** 글자 바깥 테두리(가독성용) */
  halo?: { color: string; width: number } | null;
  box?: BoxStyle | null;
}

export interface TextFxEl extends BaseEl {
  type: 'textfx';
  preset: string;
  text: string;
  sub: string;
  under: string;
  fontSize: number;
  depth: number;
  /** 압출 방향(단위 벡터 성분) */
  dirX: number;
  dirY: number;
  dot: number;
  outline: number;
  lineHeight: number;
  /** 'blue' | 'bw' — 팔레트 */
  palette: string;
  subColor: string;
  /** 글꼴 (비우면 프리셋 기본) */
  font?: string;
  /** 기울임(도) — 이탤릭처럼 옆으로 누임 */
  skew?: number;
  /** 줄마다 오른쪽으로 들여쓰기 (글자 크기 배수) */
  stagger?: number;
}

export interface LogoEl extends BaseEl {
  type: 'logo';
  size: number;
  theme: 'light' | 'dark';
}

export interface RatingRow {
  label: string;
  score: number;
}
export interface RatingEl extends BaseEl {
  type: 'rating';
  w: number;
  rows: RatingRow[];
  icon: 'face' | 'star';
  fs: number;
}

export interface Speaker {
  id: string;
  name: string;
  color: string;
}
export interface DialogueEl extends BaseEl {
  type: 'dialogue';
  w: number;
  speakers: Speaker[];
  lines: { speaker: string; text: string }[];
  boxOpacity: number;
  fs: number;
  alternate: boolean;
  seed: number;
}

export type El = PhotoEl | StickerEl | BubbleEl | TextEl | TextFxEl | LogoEl | RatingEl | DialogueEl;
export type ElType = El['type'];

export interface SlideBg {
  color: string;
  /** 하프톤 도트 오버레이 */
  dots: { color: string; size: number; radius: number } | null;
  /** 하단 어둡게 그라데이션 */
  gradient: { height: number; opacity: number } | null;
}

export interface Slide {
  id: string;
  kind: string;
  name: string;
  bg: SlideBg;
  elements: El[];
}

export interface Project {
  id: string;
  title: string;
  setId: string;
  width: number;
  height: number;
  /** [작품명] 같은 대괄호 입력칸 값 */
  fields: Record<string, string>;
  slides: Slide[];
  createdAt: number;
  updatedAt: number;
}

export interface ProjectMeta {
  id: string;
  title: string;
  updatedAt: number;
  slideCount: number;
  thumb?: string;
  /** [임시저장] 버튼으로 저장한 시각 — 있으면 홈 '임시저장한 작업'에 보임 */
  draftAt?: number;
  /** 세로 크기 (1920 = 릴스) */
  height?: number;
}

export const MAX_SLIDES = 15;
export const DEFAULT_SLIDES = 5;
