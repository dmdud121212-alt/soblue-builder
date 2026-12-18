import { ellipsePts, rng, tailDots, type BubbleDef, type Pt } from '../geom';
import { FONTS } from '../../core/tokens';

/** 회상 — 구름형 (서울한강체 → 나눔명조) */
const def: BubbleDef = {
  id: 'flashback',
  name: '회상',
  order: 7,
  font: { family: FONTS.batang, weight: 700 },
  tail: 'dots',
  defaultSize: [432, 280],
  defaultTail: (w, h) => ({ x: w * 0.05, y: h * 1.08 }),
  textBox: [0.14, 0.16, 0.72, 0.68],
  build: (w, h, o) => {
    const r = rng(o.seed);
    const m = Math.min(w, h);
    const bulge = m * 0.09;
    const cx = w / 2, cy = h / 2;
    const rx = w / 2 - bulge - o.sw, ry = h / 2 - bulge - o.sw;
    const per = Math.PI * (rx + ry);
    const n = Math.max(7, Math.min(16, Math.round(per / (m * 0.3))));
    const pts: Pt[] = ellipsePts(cx, cy, rx, ry, n, { rough: o.rough, seed: o.seed, amp: 0.05, a0: r() });
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      let nx = (mx - cx) / (rx * rx), ny = (my - cy) / (ry * ry);
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.min(bulge * 1.25, chord * 0.62) * (0.85 + r() * 0.3 * (0.4 + o.rough));
      d += ` C${(a[0] + nx * k).toFixed(1)} ${(a[1] + ny * k).toFixed(1)} ${(b[0] + nx * k).toFixed(1)} ${(b[1] + ny * k).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    d += ' Z';
    return [{ d, fill: 'paper', stroke: true }, ...tailDots(w, h, rx + bulge * 0.6, ry + bulge * 0.6, o.tail)];
  },
};
export default def;
