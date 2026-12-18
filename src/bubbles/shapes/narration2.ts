import { rng, type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 나레이션 B — 가시 테두리 사각형 (경기천년바탕 → 고운바탕) */
const def: BubbleDef = {
  id: 'narration2',
  name: '나레이션B',
  order: 11,
  font: { family: FONTS.batang, weight: 400 },
  tail: 'none',
  defaultSize: [560, 260],
  defaultTail: () => null,
  textBox: [0.1, 0.16, 0.8, 0.68],
  build: (w, h, o) => {
    const r = rng(o.seed);
    const m = 12;
    const gap = 6;
    let spikes = '';
    const needle = (x: number, y: number, vx: number, vy: number, L: number) => {
      // (vx,vy) = 가시 방향 (테두리에 수직)
      const px = -vy * 1.1, py = vx * 1.1;
      spikes += `M${(x - vx * L * 0.5).toFixed(1)} ${(y - vy * L * 0.5).toFixed(1)} L${(x + px).toFixed(1)} ${(y + py).toFixed(1)} L${(x + vx * L * 0.5).toFixed(1)} ${(y + vy * L * 0.5).toFixed(1)} L${(x - px).toFixed(1)} ${(y - py).toFixed(1)} Z `;
    };
    const step = 9;
    const L = () => 10 + r() * 10 * (0.5 + o.rough);
    for (let x = m; x <= w - m; x += step) {
      needle(x, m, 0, 1, L());
      needle(x, h - m, 0, 1, L());
    }
    for (let y = m + step; y < h - m; y += step) {
      needle(m, y, 1, 0, L());
      needle(w - m, y, 1, 0, L());
    }
    const rect = (i: number) => `M${m + i} ${m + i} L${w - m - i} ${m + i} L${w - m - i} ${h - m - i} L${m + i} ${h - m - i} Z`;
    return [
      { d: rect(0), fill: 'paper', stroke: true, width: 0.35 },
      { d: rect(gap), fill: 'none', stroke: true, width: 0.3 },
      { d: spikes, fill: 'ink' },
    ];
  },
};
export default def;
