import { rng, circleD, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 귀여운 대사 — 말풍선 없음 + 꽃 장식 (배달의민족 주아) */
function flower(cx: number, cy: number, R: number, rot: number) {
  const n = 60;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = R * (0.6 + 0.4 * Math.abs(Math.cos((a * 5) / 2)));
    const x = cx + Math.cos(a + rot) * r, y = cy + Math.sin(a + rot) * r;
    d += (i ? ' L' : 'M') + `${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + ' Z';
}

const def: BubbleDef = {
  id: 'cute',
  name: '귀여움',
  order: 5,
  font: { family: FONTS.jua, weight: 400 },
  tail: 'none',
  defaultSize: [460, 280],
  defaultTail: () => null,
  textBox: [0.14, 0.18, 0.72, 0.64],
  halo: true,
  build: (w, h, o) => {
    const r = rng(o.seed);
    const m = Math.min(w, h);
    const parts = [];
    const count = 6;
    const base = r() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const R = m * (0.06 + r() * 0.04);
      const a = base + (i / count) * Math.PI * 2 + (r() - 0.5) * 0.5;
      const cx = w / 2 + Math.cos(a) * (w / 2 - R - 2);
      const cy = h / 2 + Math.sin(a) * (h / 2 - R - 2);
      parts.push({ d: flower(cx, cy, R, r() * 3), fill: 'paper' as const, stroke: true, width: 0.6 });
      parts.push({ d: circleD(cx, cy, R * 0.22), fill: 'none' as const, stroke: true, width: 0.5 });
    }
    return parts;
  },
};
export default def;
