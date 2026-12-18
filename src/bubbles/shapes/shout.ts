import { poly, rng, outsideEllipse, paramAngle, type BubbleDef, type Pt } from '../geom';
import { FONTS } from '../../core/tokens';

/** 외침 — 손그림 폭발형 (나눔바른고딕 Bold + 기울기 → 본고딕 900) */
const def: BubbleDef = {
  id: 'shout',
  name: '외침',
  order: 2,
  font: { family: FONTS.sans, weight: 900, skew: 9 },
  tail: 'spike',
  defaultSize: [500, 380],
  defaultTail: () => null,
  textBox: [0.22, 0.28, 0.56, 0.44],
  build: (w, h, o) => {
    const r = rng(o.seed);
    const cx = w / 2, cy = h / 2;
    const rx = w / 2 - o.sw, ry = h / 2 - o.sw;
    const n = 22;
    const pts: Pt[] = [];
    const a0 = r() * Math.PI;
    for (let i = 0; i < n * 2; i++) {
      const outer = i % 2 === 0;
      const a = a0 + (i / (n * 2)) * Math.PI * 2 + (r() - 0.5) * 0.09 * (0.5 + o.rough);
      const k = outer ? 0.9 + r() * 0.1 : 0.72 + r() * 0.1 * (0.4 + o.rough);
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    // 꼬리: 꼬리 방향에 가장 가까운 뾰족한 끝을 끝점까지 늘림
    if (o.tail && outsideEllipse(cx, cy, rx, ry, o.tail)) {
      const th = paramAngle(cx, cy, rx, ry, o.tail);
      let best = 0, bd = Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        const a = Math.atan2((pts[i][1] - cy) / ry, (pts[i][0] - cx) / rx);
        const d = Math.abs(Math.atan2(Math.sin(a - th), Math.cos(a - th)));
        if (d < bd) { bd = d; best = i; }
      }
      pts[best] = [o.tail.x, o.tail.y];
    }
    return [{ d: poly(pts), fill: 'paper', stroke: true }];
  },
};
export default def;
