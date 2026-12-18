import { ellipsePts, smoothClosed, rng, tailDots, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 생각 — 방사형 집중선 테두리 (KoPub 바탕 → 고운바탕) */
const def: BubbleDef = {
  id: 'think',
  name: '생각',
  order: 3,
  font: { family: FONTS.batang, weight: 700 },
  tail: 'dots',
  defaultSize: [520, 340],
  defaultTail: () => null,
  textBox: [0.2, 0.24, 0.6, 0.52],
  build: (w, h, o) => {
    const r = rng(o.seed);
    const cx = w / 2, cy = h / 2;
    const rx = (w / 2) * 0.8, ry = (h / 2) * 0.8;
    const body = smoothClosed(ellipsePts(cx, cy, rx, ry, 48, { rough: o.rough, seed: o.seed, amp: 0.025 }));
    const per = Math.PI * (rx + ry);
    const n = Math.round(per / 7);
    let lines = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.03;
      const k0 = 0.99 + r() * 0.04;
      const k1 = Math.min(1.24, 1.07 + r() * r() * 0.22 + (r() < 0.12 ? 0.08 : 0));
      const c = Math.cos(a), s = Math.sin(a);
      lines += `M${(cx + c * rx * k0).toFixed(1)} ${(cy + s * ry * k0).toFixed(1)} L${(cx + c * rx * k1).toFixed(1)} ${(cy + s * ry * k1).toFixed(1)} `;
    }
    return [
      { d: body, fill: 'paper', stroke: false },
      { d: lines, fill: 'none', stroke: true, width: 0.32 },
      ...tailDots(w, h, rx * 1.15, ry * 1.15, o.tail),
    ];
  },
};
export default def;
