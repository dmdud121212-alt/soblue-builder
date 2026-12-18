import type { SkinDef } from './types';
import { drawGlow, path } from './types';
import { rng } from '../core/random';

/** 크레용 낙서 — 채움에 해칭 질감, 겹친 크레용 선 (블루/흑백 팔레트) */
const skin: SkinDef = {
  id: 'crayon',
  name: '크레용',
  order: 2,
  defaults: { fill: '#FFFFFF', stroke: '#1F3A93', textColor: '#1F3A93' },
  draw(ctx, parts, el) {
    const r = rng(el.seed + 11);
    for (const part of parts) {
      const p = path(part.d);
      if (part.glow) drawGlow(ctx, p, el.stroke, part.glow);
      if (part.fill === 'paper' || part.fill === 'ink') {
        ctx.fillStyle = part.fill === 'paper' ? el.fill : el.stroke;
        ctx.fill(p);
        if (part.fill === 'paper') {
          // 해칭
          ctx.save();
          ctx.clip(p);
          ctx.strokeStyle = el.stroke;
          ctx.globalAlpha = 0.16;
          ctx.lineCap = 'round';
          const span = el.w + el.h;
          for (let x = -el.h; x < span; x += 7 + r() * 5) {
            ctx.lineWidth = 1.5 + r() * 2.5;
            ctx.beginPath();
            ctx.moveTo(x, el.h + 10);
            ctx.lineTo(x + el.h * 0.6 + (r() - 0.5) * 14, -10);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      if (part.stroke && el.strokeWidth > 0) {
        const lw = el.strokeWidth * (part.width ?? 1);
        ctx.save();
        ctx.strokeStyle = el.stroke;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.globalAlpha = k === 0 ? 0.85 : 0.45;
          ctx.lineWidth = lw * (k === 0 ? 0.9 : 0.55);
          ctx.translate((r() - 0.5) * lw * 0.9, (r() - 0.5) * lw * 0.9);
          ctx.setLineDash(part.dash ? part.dash.map((v) => v * el.strokeWidth) : [lw * (3 + r() * 4), lw * (0.3 + r() * 0.5)]);
          ctx.lineDashOffset = r() * 20;
          ctx.stroke(p);
          ctx.restore();
        }
        ctx.restore();
      }
    }
  },
};
export default skin;
