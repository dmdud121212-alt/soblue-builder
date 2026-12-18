// 글자 스티커 (코드 렌더링 — 글자 수정 가능 상태 유지). presets/ 에 정의 파일을 추가하면 자동 등록
import type { TextFxPreset } from './types';
import type { TextFxEl } from '../core/types';
import { layoutText, parseMarkup, drawLayout, type Layout } from '../core/text';
import { halftonePattern } from '../core/pattern';
import { FONTS } from '../core/tokens';

const mods = import.meta.glob('./presets/*.ts', { eager: true }) as Record<string, { default: TextFxPreset }>;
export const TEXTFX: TextFxPreset[] = Object.values(mods)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);
const byId = new Map(TEXTFX.map((p) => [p.id, p]));
export function getFx(id: string) {
  return byId.get(id) ?? TEXTFX[0];
}

interface FxLayout {
  main: Layout;
  sub: Layout | null;
  under: Layout | null;
  w: number;
  h: number;
  /** 본문 블록의 왼쪽 위 (기울임·압출 여백 포함) */
  mainX: number;
  mainY: number;
  mainH: number;
  underY: number;
  pad: number;
}

/** 줄마다 오른쪽으로 계단식 들여쓰기 */
function applyStagger(L: Layout, step: number): Layout {
  if (!step || L.lines < 2) return L;
  const ys = [...new Set(L.glyphs.map((g) => Math.round(g.y)))].sort((a, b) => a - b);
  const glyphs = L.glyphs.map((g) => ({ ...g, x: g.x + ys.indexOf(Math.round(g.y)) * step }));
  const width = Math.max(...glyphs.map((g) => g.x + g.w));
  return { ...L, glyphs, width };
}

export const fxFamily = (el: TextFxEl) => el.font || getFx(el.preset).family;
const fxSkew = (el: TextFxEl) => Math.tan(((el.skew ?? getFx(el.preset).defaults.skew) * Math.PI) / 180);
const fxStagger = (el: TextFxEl) => el.stagger ?? getFx(el.preset).defaults.stagger;

function layoutFx(el: TextFxEl, text: string, sub: string, under: string, accent: string): FxLayout {
  const p = getFx(el.preset);
  const family = fxFamily(el);
  const weight = el.font && el.font !== p.family ? (el.font === FONTS.sans ? 900 : 400) : p.weight;
  let main = layoutText([{ text }], {
    family, size: el.fontSize, weight, lineHeight: el.lineHeight,
    letterSpacing: p.letterSpacing * el.fontSize, align: 'left', color: '#000',
  });
  main = applyStagger(main, fxStagger(el) * el.fontSize);
  const subL = sub
    ? layoutText([{ text: sub }], { family: FONTS.sans, size: Math.max(14, el.fontSize * 0.27), weight: 500, lineHeight: 1.2, letterSpacing: 2, align: 'left', color: '#000' })
    : null;
  const underL = under
    ? layoutText(parseMarkup(under, accent), { family: FONTS.sans, size: Math.max(14, el.fontSize * 0.24), weight: 900, lineHeight: 1.3, letterSpacing: 0, align: 'left', color: el.subColor })
    : null;
  const pad = el.outline + 2;
  const ext = el.depth;
  const gap = el.fontSize * 0.09;
  const mainH = main.height + ext * Math.abs(el.dirY);
  const skewPad = Math.abs(fxSkew(el)) * main.height / 2;
  const mainW = main.width + ext * Math.abs(el.dirX) + skewPad * 2;
  const w = Math.max(mainW, subL?.width ?? 0, underL?.width ?? 0) + pad * 2;
  const mainY = (subL ? subL.height + gap : 0) + pad;
  const mainX = pad + (w - pad * 2 - mainW) / 2;
  const underY = mainY + mainH + gap * 0.7;
  const h = underY + (underL ? underL.height : 0) + pad;
  return { main, sub: subL, under: underL, w, h, mainX, mainY, mainH, underY, pad };
}

export function measureFx(el: TextFxEl, text: string, sub: string, under: string) {
  const L = layoutFx(el, text, sub, under, '#9DB5FF');
  return { w: L.w, h: L.h };
}

export function drawFx(ctx: CanvasRenderingContext2D, el: TextFxEl, text: string, sub: string, under: string, accent: string) {
  const p = getFx(el.preset);
  const pal = p.palettes[el.palette] ?? Object.values(p.palettes)[0];
  const L = layoutFx(el, text, sub, under, accent);
  // 서브카피 · 보조 글자는 가운데 정렬
  if (L.sub) {
    drawLayout(ctx, L.sub, (L.w - L.sub.width) / 2, L.pad, { outline: { color: el.subColor, width: Math.max(1.4, el.fontSize * 0.011) } });
  }

  const tan = fxSkew(el);
  const skewPad = Math.abs(tan) * L.main.height / 2;
  const ox = L.mainX + skewPad + (el.dirX < 0 ? el.depth : 0);
  const oy = L.mainY + (el.dirY < 0 ? el.depth : 0);
  ctx.save();
  if (tan) {
    // 본문 블록 가운데 높이를 기준으로 기울임
    const cy = oy + L.main.height / 2;
    ctx.transform(1, 0, tan, 1, -tan * cy, 0);
  }
  // 압출 (멀리 있는 레이어부터)
  const total = el.depth;
  const step = Math.max(0.75, total / 24);
  const bands: { color: string; from: number }[] = [];
  let acc = 0;
  for (const [color, frac] of pal.extrude) {
    bands.push({ color, from: acc });
    acc += frac * total;
  }
  for (let d = total; d >= step * 0.99; d -= step) {
    let color = bands[0].color;
    for (const b of bands) if (d > b.from) color = b.color;
    drawLayout(ctx, L.main, ox + el.dirX * d, oy + el.dirY * d, { color, halo: { color, width: el.outline } });
  }
  // 앞면: 하프톤 채움 + 외곽선 (외곽선을 채움 뒤에 그려 글리프 겹침선이 안 보이게)
  const pat = halftonePattern(ctx, el.dot, el.dot * (pal.dotR ?? 0.3), pal.dot, pal.dotBg);
  drawLayout(ctx, L.main, ox, oy, { fillStyle: pat, halo: { color: pal.outline, width: el.outline } });
  ctx.restore();
  if (L.under) drawLayout(ctx, L.under, (L.w - L.under.width) / 2, L.underY);
}

export type { TextFxPreset };
