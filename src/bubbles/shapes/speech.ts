import { ellipseWithTail, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 일반 대사 — 손그림 타원 + 꼬리 (KoPub 돋움 → 본고딕) */
const def: BubbleDef = {
  id: 'speech',
  name: '일반',
  order: 1,
  font: { family: FONTS.sans, weight: 500 },
  tail: 'wedge',
  defaultSize: [540, 320],
  defaultTail: (w, h) => ({ x: w * 0.2, y: h * 1.18 }),
  textBox: [0.11, 0.16, 0.78, 0.62],
  build: (w, h, o) => [{ d: ellipseWithTail(w, h, o, o.sw / 2 + 1), fill: 'paper', stroke: true }],
};
export default def;
