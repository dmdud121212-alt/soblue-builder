import { poly, rectWithTail, roughPoly, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 사각형 대사 — 직사각 박스 (서울남산장체 → 고운돋움) */
const def: BubbleDef = {
  id: 'box',
  name: '사각',
  order: 4,
  font: { family: FONTS.dodum, weight: 400 },
  tail: 'wedge',
  defaultSize: [520, 240],
  defaultTail: () => null,
  textBox: [0.08, 0.12, 0.84, 0.76],
  build: (w, h, o) => {
    const i = o.sw / 2 + 1;
    const corners = rectWithTail(i, i, w - i, h - i, o.tail, Math.min(w, h) * 0.22);
    return [{ d: poly(roughPoly(corners, o.rough, o.seed)), fill: 'paper', stroke: true }];
  },
};
export default def;
