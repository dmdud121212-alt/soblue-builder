import type { BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 아무말 — 말풍선 없음, 작은 손글씨 (나눔손글씨 펜) */
const def: BubbleDef = {
  id: 'murmur',
  name: '아무말',
  order: 6,
  font: { family: FONTS.pen, weight: 400 },
  tail: 'none',
  defaultSize: [360, 120],
  defaultTail: () => null,
  textBox: [0, 0, 1, 1],
  halo: true,
  build: () => [],
};
export default def;
