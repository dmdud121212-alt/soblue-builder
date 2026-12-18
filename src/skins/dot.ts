import type { SkinDef } from './types';
import { path, ctxScale } from './types';
import { FONTS } from '../core/tokens';

/** 도트(픽셀) — 저해상도로 그린 뒤 확대(계단 외곽) + 약한 흰 광택 */
const cache = new Map<string, HTMLCanvasElement>();

function hex(c: string): [number, number, number] {
  const m = c.replace('#', '');
  const v = m.length === 3 ? m.split('').map((x) => x + x).join('') : m;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

const skin: SkinDef = {
  id: 'dot',
  name: '도트',
  order: 3,
  defaults: { fill: '#1E3FD8', stroke: '#0B1A6B', textColor: '#FFFFFF', font: FONTS.pixel, fontWeight: 700 },
  draw(ctx, parts, el) {
    const px = Math.max(4, Math.max(el.w, el.h) / 64);
    const margin = Math.max(el.w, el.h) * 0.7;
    const key = `${parts.map((p) => p.d).join('|').length}|${el.w}|${el.h}|${el.fill}|${el.stroke}|${el.strokeWidth}|${el.tail?.x},${el.tail?.y}|${el.shape}|${el.seed}`;
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil((el.w + margin * 2) / px);
      c.height = Math.ceil((el.h + margin * 2) / px);
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.scale(1 / px, 1 / px);
      g.translate(margin, margin);
      for (const part of parts) {
        const p = path(part.d);
        if (part.fill === 'paper' || part.fill === 'ink') {
          g.fillStyle = part.fill === 'paper' ? el.fill : el.stroke;
          g.fill(p);
        }
        if (part.stroke) {
          g.strokeStyle = el.stroke;
          g.lineWidth = Math.max(px * 1.2, el.strokeWidth * (part.width ?? 1));
          g.stroke(p);
        }
      }
      // 알파/색 양자화 → 또렷한 픽셀
      const id = g.getImageData(0, 0, c.width, c.height);
      const d = id.data;
      const F = hex(el.fill), S = hex(el.stroke);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
        const df = Math.abs(d[i] - F[0]) + Math.abs(d[i + 1] - F[1]) + Math.abs(d[i + 2] - F[2]);
        const ds = Math.abs(d[i] - S[0]) + Math.abs(d[i + 1] - S[1]) + Math.abs(d[i + 2] - S[2]);
        const t = df <= ds ? F : S;
        d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; d[i + 3] = 255;
      }
      g.putImageData(id, 0, 0);
      if (cache.size > 60) cache.clear();
      cache.set(key, c);
    }
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const W = c.width * px, H = c.height * px;
    // 흰 광택 외곽
    ctx.save();
    ctx.globalAlpha = 0.55;
    const k = ctxScale(ctx);
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = px * 1.5 * k;
    ctx.drawImage(c, -margin, -margin, W, H);
    ctx.restore();
    ctx.drawImage(c, -margin, -margin, W, H);
    ctx.imageSmoothingEnabled = prev;
  },
};
export default skin;
