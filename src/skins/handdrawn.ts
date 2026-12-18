import type { SkinDef } from './types';
import { drawGlow, path } from './types';

/** 손그림 — 흑백 펜 선 (기본) */
const skin: SkinDef = {
  id: 'handdrawn',
  name: '손그림',
  order: 1,
  defaults: { fill: '#FFFFFF', stroke: '#111111', textColor: '#111111' },
  draw(ctx, parts, el) {
    for (const part of parts) {
      const p = path(part.d);
      if (part.glow) drawGlow(ctx, p, el.stroke, part.glow);
      if (part.fill === 'paper' || part.fill === 'ink') {
        ctx.fillStyle = part.fill === 'paper' ? el.fill : el.stroke;
        ctx.fill(p);
      }
      if (part.stroke && el.strokeWidth > 0) {
        const lw = el.strokeWidth * (part.width ?? 1);
        ctx.save();
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (part.dash) ctx.setLineDash(part.dash.map((v) => v * el.strokeWidth));
        ctx.stroke(p);
        // 펜 선의 미세한 겹침 (손떨림이 클수록)
        if (el.roughness > 0.45 && !part.dash) {
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = lw * 0.4;
          ctx.translate(lw * 0.18, lw * 0.12);
          ctx.stroke(p);
        }
        ctx.restore();
      }
    }
  },
};
export default skin;
