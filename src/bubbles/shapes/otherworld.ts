import { ellipsePts, smoothClosed, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 이세계 언어 — 이중 점선 원 (국립박물관문화재단 클래식 → 송명) */
const def: BubbleDef = {
  id: 'otherworld',
  name: '이세계',
  order: 9,
  font: { family: FONTS.songmyung, weight: 400 },
  tail: 'none',
  defaultSize: [460, 400],
  defaultTail: () => null,
  textBox: [0.2, 0.22, 0.6, 0.56],
  build: (w, h, o) => {
    const cx = w / 2, cy = h / 2;
    const rx = w / 2 - o.sw * 1.5, ry = h / 2 - o.sw * 1.5;
    const a = smoothClosed(ellipsePts(cx, cy, rx, ry, 48, { rough: o.rough, seed: o.seed, amp: 0.02, rot: 0.04 }));
    const b = smoothClosed(ellipsePts(cx, cy, rx * 0.955, ry * 0.94, 48, { rough: o.rough, seed: o.seed + 3, amp: 0.02, rot: -0.07 }));
    return [
      { d: a, fill: 'paper', stroke: true, width: 0.45, dash: [0.1, 1.6] },
      { d: b, fill: 'none', stroke: true, width: 0.45, dash: [0.1, 1.6] },
    ];
  },
};
export default def;
