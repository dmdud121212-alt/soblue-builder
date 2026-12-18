import type { Part } from '../bubbles/geom';
import type { BubbleEl } from '../core/types';

export interface SkinDef {
  id: string;
  name: string;
  order: number;
  /** 스킨을 고르면 적용되는 기본 색/폰트 (흑백·블루 팔레트) */
  defaults: Partial<Pick<BubbleEl, 'fill' | 'stroke' | 'textColor' | 'font' | 'fontWeight'>>;
  /** 모든 말풍선 모양(parts)에 적용 가능 */
  draw: (ctx: CanvasRenderingContext2D, parts: Part[], el: BubbleEl) => void;
}

/** 현재 변환 행렬의 배율 (shadowBlur 는 변환 영향을 안 받으므로 보정용) */
export function ctxScale(ctx: CanvasRenderingContext2D) {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}

const p2d = new Map<string, Path2D>();
export function path(d: string) {
  let p = p2d.get(d);
  if (!p) {
    p = new Path2D(d);
    if (p2d.size > 2000) p2d.clear();
    p2d.set(d, p);
  }
  return p;
}

export function drawGlow(ctx: CanvasRenderingContext2D, p: Path2D, color: string, blur: number) {
  const k = ctxScale(ctx);
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  for (const b of [blur, blur * 0.55, blur * 0.25]) {
    ctx.shadowBlur = b * k;
    ctx.fill(p);
  }
  ctx.restore();
}
