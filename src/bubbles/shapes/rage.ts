import { ellipsePts, smoothClosed, circleD, rng, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 분노 — 검은 번짐(글로우) 테두리 (국대떡볶이체 → 검은고딕) */
const def: BubbleDef = {
  id: 'rage',
  name: '분노',
  order: 8,
  font: { family: FONTS.display, weight: 400 },
  tail: 'none',
  defaultSize: [480, 400],
  defaultTail: () => null,
  textBox: [0.2, 0.22, 0.6, 0.56],
  build: (w, h, o) => {
    const r = rng(o.seed);
    const cx = w / 2, cy = h / 2;
    const m = Math.min(w, h);
    const rx = (w / 2) * 0.8, ry = (h / 2) * 0.8;
    const ring = smoothClosed(ellipsePts(cx, cy, rx * 1.1, ry * 1.1, 40, { rough: 1, seed: o.seed + 7, amp: 0.05 }));
    let specks = '';
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2;
      const k = 1.0 + r() * 0.16;
      specks += circleD(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, m * (0.004 + r() * r() * 0.012)) + ' ';
    }
    const body = smoothClosed(ellipsePts(cx, cy, rx, ry, 90, { rough: 0.6 + o.rough, seed: o.seed, amp: 0.035 }));
    return [
      { d: ring, fill: 'ink', glow: m * 0.07 },
      { d: specks, fill: 'paper' },
      { d: body, fill: 'paper', stroke: false },
    ];
  },
};
export default def;
