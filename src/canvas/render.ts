// 요소 그리기/측정 — 편집 화면(Konva)과 PNG 추출이 같은 코드를 사용
import type {
  El, PhotoEl, StickerEl, BubbleEl, TextEl, TextFxEl, LogoEl, RatingEl, DialogueEl, Slide, BoxStyle,
} from '../core/types';
import { getFiltered, getImage, getOutlined, LOGO_FACE } from '../core/assets';
import { layoutText, parseMarkup, fitText, drawLayout, resolveText, type Layout, type Run } from '../core/text';
import { buildBubble, getBubble } from '../bubbles';
import { getSkin } from '../skins';
import { mediaFrame, mediaKind, filteredFrame, frameSize, type Frame, type FrameSource } from '../media/clips';
import { drawFx, measureFx } from '../textfx';
import { halftonePattern } from '../core/pattern';
import { FONTS, T } from '../core/tokens';
import { poly, roughPoly } from '../bubbles/geom';

export interface Env {
  fields: Record<string, string>;
  page: number;
  total: number;
  account: string;
  /** 편집 화면 전용 표시(빈 사진 안내문 등) */
  editing: boolean;
  /** 내보내기: 영상 프레임을 이 시각에 맞춰 둔 것 */
  frames?: FrameSource;
  /** 썸네일 등: 영상을 재생시키지 않고 지금 프레임만 */
  still?: boolean;
}

const rt = (s: string, env: Env) => resolveText(s, env.fields, env.page, env.total);

// ---------------- photo ----------------
function drawPhoto(ctx: CanvasRenderingContext2D, el: PhotoEl, env: Env) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, el.w, el.h);
  ctx.clip();
  const kind = mediaKind(el.src);
  let img: Frame | undefined;
  if (kind === 'image') img = getFiltered(el.src, el.filter);
  else {
    const f = mediaFrame(el, env.frames, !env.still && !env.frames);
    img = f && filteredFrame(el.id + (env.frames ? ':x' : ''), f, el.filter, env.frames ? 1800 : 720);
  }
  if (img) {
    const { w: iw, h: ih } = frameSize(img);
    const sc = Math.max(el.w / iw, el.h / ih) * Math.max(1, el.zoom);
    const dw = iw * sc, dh = ih * sc;
    const x = ((el.w - dw) / 2) * (1 + clamp(el.ox));
    const y = ((el.h - dh) / 2) * (1 + clamp(el.oy));
    ctx.drawImage(img, x, y, dw, dh);
  } else {
    ctx.fillStyle = el.background ? '#3b3b3b' : '#464646';
    ctx.fillRect(0, 0, el.w, el.h);
    if (env.editing && el.placeholder) {
      const L = layoutText([{ text: el.placeholder }], { family: FONTS.sans, size: 26, weight: 400, lineHeight: 1.3, letterSpacing: 0, align: 'center', color: '#9a9a9a' }, el.w - 40);
      const y = el.background ? 180 : (el.h - L.height) / 2;
      drawLayout(ctx, L, 20, y);
    }
  }
  ctx.restore();
  if (el.border && el.border.width > 0) {
    ctx.strokeStyle = el.border.color;
    ctx.lineWidth = el.border.width;
    ctx.strokeRect(el.border.width / 2, el.border.width / 2, el.w - el.border.width, el.h - el.border.width);
  }
}
const clamp = (v: number) => Math.max(-1, Math.min(1, v || 0));

/** 사진 드래그 → 오프셋 변화량 */
export function photoPanDelta(el: PhotoEl, dx: number, dy: number) {
  const img = mediaKind(el.src) === 'image' ? getFiltered(el.src, 'none') : mediaFrame(el, undefined, false);
  if (!img) return { ox: el.ox, oy: el.oy };
  const { w: iw, h: ih } = frameSize(img);
  const sc = Math.max(el.w / iw, el.h / ih) * Math.max(1, el.zoom);
  const ow = iw * sc - el.w, oh = ih * sc - el.h;
  return {
    ox: ow > 0.5 ? clamp(el.ox - (2 * dx) / ow) : 0,
    oy: oh > 0.5 ? clamp(el.oy - (2 * dy) / oh) : 0,
  };
}

// ---------------- sticker ----------------
function drawSticker(ctx: CanvasRenderingContext2D, el: StickerEl) {
  const img = getImage(el.src);
  if (!img) {
    ctx.fillStyle = 'rgba(124,192,248,0.25)';
    ctx.fillRect(0, 0, el.w, el.h);
    return;
  }
  const s = el.w / img.naturalWidth;
  const o = getOutlined(el.src, el.outline > 0 ? el.outline / s : 0);
  if (!o) return;
  ctx.save();
  if (el.flipX) {
    ctx.translate(el.w, 0);
    ctx.scale(-1, 1);
  }
  const sy = el.h / img.naturalHeight;
  const cw = (o.canvas as HTMLCanvasElement).width ?? (o.canvas as HTMLImageElement).naturalWidth;
  const ch = (o.canvas as HTMLCanvasElement).height ?? (o.canvas as HTMLImageElement).naturalHeight;
  ctx.drawImage(o.canvas, -o.pad * s, -o.pad * sy, cw * s, ch * sy);
  ctx.restore();
}

// ---------------- bubble ----------------
export function bubbleTextBox(el: BubbleEl) {
  const [fx, fy, fw, fh] = getBubble(el.shape).textBox;
  return { x: el.w * fx, y: el.h * fy, w: el.w * fw, h: el.h * fh };
}

function drawBubble(ctx: CanvasRenderingContext2D, el: BubbleEl, env: Env) {
  const parts = buildBubble(el.shape, el.w, el.h, { tail: el.tail, rough: el.roughness, seed: el.seed, sw: el.strokeWidth });
  getSkin(el.skin).draw(ctx, parts, el);
  const box = bubbleTextBox(el);
  const runs = parseMarkup(rt(el.text, env), T.signature);
  const L = fitText(runs, {
    family: el.font, size: el.fontSize, weight: el.fontWeight, italic: el.italic, lineHeight: el.lineHeight,
    letterSpacing: 0, align: el.align, vertical: el.vertical, color: el.textColor,
  }, box.w, box.h, 12);
  const ox = box.x + (box.w - L.width) / 2;
  const oy = box.y + (box.h - L.height) / 2;
  ctx.save();
  if (el.skew) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.translate(cx, cy);
    ctx.transform(1, 0, -Math.tan((el.skew * Math.PI) / 180), 1, 0, 0);
    ctx.translate(-cx, -cy);
  }
  drawLayout(ctx, L, ox, oy, { halo: el.halo });
  ctx.restore();
}

// ---------------- text (box/label) ----------------
interface TextMeasure {
  L: Layout;
  w: number;
  h: number;
}
function measureTextEl(el: TextEl, env: Env): TextMeasure {
  const runs = parseMarkup(rt(el.text, env), el.accent);
  const b = el.box;
  const padX = b ? b.padX : 0, padY = b ? b.padY : 0;
  const maxW = el.w > 0 ? el.w - padX * 2 : undefined;
  const L = layoutText(runs, {
    family: el.font, size: el.fontSize, weight: el.fontWeight, italic: el.italic, lineHeight: el.lineHeight,
    letterSpacing: el.letterSpacing, align: el.align, color: el.color,
  }, maxW);
  return { L, w: (el.w > 0 ? el.w - padX * 2 : L.width) + padX * 2, h: L.height + padY * 2 };
}

function drawBox(ctx: CanvasRenderingContext2D, b: BoxStyle, w: number, h: number) {
  const rect = (x: number, y: number, ww: number, hh: number, r: number) => {
    ctx.beginPath();
    if (r > 0 && 'roundRect' in ctx) (ctx as CanvasRenderingContext2D & { roundRect: (...a: number[]) => void }).roundRect(x, y, ww, hh, Math.min(r, hh / 2));
    else ctx.rect(x, y, ww, hh);
  };
  const sw = b.strokeWidth;
  if (b.shadow) {
    ctx.fillStyle = b.shadow.color;
    rect(b.shadow.dx - sw / 2, b.shadow.dy - sw / 2, w + sw, h + sw, b.radius);
    ctx.fill();
  }
  ctx.save();
  ctx.globalAlpha *= b.fillOpacity ?? 1;
  ctx.fillStyle = b.fill;
  rect(0, 0, w, h, b.radius);
  ctx.fill();
  ctx.restore();
  if (sw > 0) {
    ctx.strokeStyle = b.stroke;
    ctx.lineWidth = sw;
    rect(0, 0, w, h, b.radius);
    ctx.stroke();
  }
  if (b.dotted) {
    ctx.save();
    ctx.strokeStyle = b.stroke;
    ctx.lineWidth = 3;
    ctx.setLineDash([3, 3]);
    const o = 9 + sw / 2 + 1.5;
    ctx.strokeRect(-o, -o, w + o * 2, h + o * 2);
    ctx.restore();
  }
}

function drawTextEl(ctx: CanvasRenderingContext2D, el: TextEl, env: Env) {
  const m = measureTextEl(el, env);
  if (el.box) drawBox(ctx, el.box, m.w, m.h);
  drawLayout(ctx, m.L, el.box?.padX ?? 0, el.box?.padY ?? 0, { halo: el.halo, outline: el.outline });
}

// ---------------- logo ----------------
function logoLayout(el: LogoEl, env: Env) {
  return layoutText([{ text: env.account || 'SOBLUE' }], {
    family: FONTS.sans, size: el.size * 0.586, weight: 400, lineHeight: 1.2, letterSpacing: el.size * 0.1,
    align: 'left', color: el.theme === 'light' ? '#FFFFFF' : T.ink,
  });
}
export function drawFaceCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, border: string, bw: number, key = LOGO_FACE) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.clip();
  const img = getImage(key);
  if (img) {
    // 눈·코·입이 원 가운데 오도록, 원 안이 전부 얼굴로 채워지게 (흰 배경이 안 보이게)
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const side = iw * 0.655;
    const sx = iw * 0.18, sy = ih * 0.175;
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
  if (bw > 0) {
    ctx.strokeStyle = border;
    ctx.lineWidth = bw;
    ctx.beginPath();
    ctx.arc(cx, cy, r - bw / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}
function drawLogo(ctx: CanvasRenderingContext2D, el: LogoEl, env: Env) {
  const s = el.size;
  drawFaceCircle(ctx, s / 2, s / 2, s / 2, el.theme === 'light' ? '#fff' : T.ink, Math.max(2, s * 0.055));
  const L = logoLayout(el, env);
  drawLayout(ctx, L, s + s * 0.24, (s - L.height) / 2);
}

// ---------------- rating ----------------
function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}
function ratingHeight(el: RatingEl) {
  return el.rows.length * (96 + 6) * el.fs - 6 * el.fs;
}
function drawRating(ctx: CanvasRenderingContext2D, el: RatingEl, env: Env) {
  const k = el.fs;
  const rowH = 96 * k;
  const icon = 74 * k;
  el.rows.forEach((row, i) => {
    const y = i * (rowH + 6 * k);
    const label = layoutText([{ text: rt(row.label, env) }], { family: FONTS.sans, size: 42 * k, weight: 700, lineHeight: 1.2, letterSpacing: 0, align: 'left', color: T.ink }, 290 * k);
    drawLayout(ctx, label, 0, y + (rowH - label.height) / 2);
    const v = Math.max(0, Math.min(5, row.score));
    for (let j = 1; j <= 5; j++) {
      const cx = 300 * k + (j - 1) * (icon + 12 * k) + icon / 2;
      const cy = y + rowH / 2;
      const full = j <= v, half = !full && j - 0.5 <= v;
      ctx.save();
      ctx.globalAlpha *= full ? 1 : half ? 0.55 : 0.18;
      if (el.icon === 'face') {
        drawFaceCircle(ctx, cx, cy, icon / 2, T.soblueDeep, 3 * k, full || half ? LOGO_FACE : LOGO_FACE);
        if (!full && !half) {
          // 빈 칸은 회색조
          ctx.globalCompositeOperation = 'saturation';
          ctx.fillStyle = '#888';
          ctx.beginPath();
          ctx.arc(cx, cy, icon / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        drawStar(ctx, cx, cy, icon / 2);
        ctx.fillStyle = full || half ? T.signature : '#BDBDBD';
        ctx.fill();
        ctx.strokeStyle = T.ink;
        ctx.lineWidth = 2.5 * k;
        ctx.stroke();
      }
      ctx.restore();
    }
    const score = layoutText([{ text: v.toFixed(1) }], { family: FONTS.sans, size: 44 * k, weight: 400, lineHeight: 1.2, letterSpacing: 0, align: 'left', color: T.signature });
    drawLayout(ctx, score, el.w - score.width, y + (rowH - score.height) / 2);
    ctx.fillStyle = T.ink;
    ctx.fillRect(0, y + rowH - 2 * k, el.w, 2 * k);
  });
}

// ---------------- dialogue ----------------
function dialogueLayouts(el: DialogueEl, env: Env) {
  const k = el.fs;
  const padX = 22 * k, padY = 14 * k;
  const maxW = el.w * 0.82;
  return el.lines.map((ln) => {
    const sp = el.speakers.find((s) => s.id === ln.speaker);
    const runs: Run[] = [];
    if (sp) {
      runs.push({ text: sp.name, color: sp.color, weight: 700, family: FONTS.sans });
      runs.push({ text: '  |  ', color: '#888888', family: FONTS.sans });
    }
    runs.push({ text: rt(ln.text, env) });
    const L = layoutText(runs, { family: FONTS.batang, size: 30 * k, weight: 400, lineHeight: 1.45, letterSpacing: 0, align: 'left', color: T.ink }, maxW - padX * 2);
    const textW = Math.max(...L.glyphs.map((g) => g.x + g.w), 0);
    return { L, w: textW + padX * 2, h: L.height + padY * 2, padX, padY };
  });
}
function dialogueHeight(el: DialogueEl, env: Env) {
  const ls = dialogueLayouts(el, env);
  return ls.reduce((s, l) => s + l.h, 0) + Math.max(0, ls.length - 1) * 18 * el.fs || 80;
}
function drawDialogue(ctx: CanvasRenderingContext2D, el: DialogueEl, env: Env) {
  const ls = dialogueLayouts(el, env);
  let y = 0;
  ls.forEach((l, i) => {
    const right = el.alternate && i % 2 === 1;
    const x = right ? el.w - l.w : 0;
    ctx.save();
    ctx.translate(x, y);
    const pts = roughPoly([[0, 0], [l.w, 0], [l.w, l.h], [0, l.h]], 0.6, el.seed + i, 50, 1.6);
    const p = new Path2D(poly(pts));
    ctx.save();
    ctx.globalAlpha *= el.boxOpacity;
    ctx.fillStyle = '#fff';
    ctx.fill(p);
    ctx.restore();
    ctx.strokeStyle = T.ink;
    ctx.lineWidth = 2.5 * el.fs;
    ctx.lineJoin = 'round';
    ctx.stroke(p);
    drawLayout(ctx, l.L, l.padX, l.padY);
    ctx.restore();
    y += l.h + 18 * el.fs;
  });
  if (!ls.length && env.editing) {
    ctx.strokeStyle = '#4F7BFF';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(0, 0, el.w, 80);
  }
}

// ---------------- registry ----------------
export interface ElDef {
  label: string;
  measure: (el: El, env: Env) => { w: number; h: number };
  draw: (ctx: CanvasRenderingContext2D, el: El, env: Env) => void;
  applyScale: (el: El, sx: number, sy: number) => Partial<El>;
  keepRatio: (el: El) => boolean;
  anchors: (el: El) => string[];
}

const ALL = ['top-left', 'top-center', 'top-right', 'middle-right', 'middle-left', 'bottom-left', 'bottom-center', 'bottom-right'];
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const SIDES_CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right'];

export const EL_DEFS: Record<El['type'], ElDef> = {
  photo: {
    label: '사진',
    measure: (el) => ({ w: (el as PhotoEl).w, h: (el as PhotoEl).h }),
    draw: (c, el, env) => drawPhoto(c, el as PhotoEl, env),
    applyScale: (el, sx, sy) => ({ w: (el as PhotoEl).w * sx, h: (el as PhotoEl).h * sy }),
    keepRatio: () => false,
    anchors: () => ALL,
  },
  sticker: {
    label: '스티커',
    measure: (el) => ({ w: (el as StickerEl).w, h: (el as StickerEl).h }),
    draw: (c, el) => drawSticker(c, el as StickerEl),
    applyScale: (el, sx, sy) => ({ w: (el as StickerEl).w * sx, h: (el as StickerEl).h * sy }),
    keepRatio: () => true,
    anchors: () => CORNERS,
  },
  bubble: {
    label: '말풍선',
    measure: (el) => ({ w: (el as BubbleEl).w, h: (el as BubbleEl).h }),
    draw: (c, el, env) => drawBubble(c, el as BubbleEl, env),
    applyScale: (el, sx, sy) => {
      const b = el as BubbleEl;
      return { w: b.w * sx, h: b.h * sy, tail: b.tail ? { x: b.tail.x * sx, y: b.tail.y * sy } : null };
    },
    keepRatio: () => false,
    anchors: () => ALL,
  },
  text: {
    label: '텍스트',
    measure: (el, env) => {
      const m = measureTextEl(el as TextEl, env);
      return { w: m.w, h: m.h };
    },
    draw: (c, el, env) => drawTextEl(c, el as TextEl, env),
    applyScale: (el, sx, sy) => {
      const t = el as TextEl;
      const s = t.w > 0 ? sy : Math.max(sx, sy);
      return {
        w: t.w > 0 ? t.w * sx : 0,
        fontSize: t.fontSize * s,
        letterSpacing: t.letterSpacing * s,
        box: t.box ? { ...t.box, padX: t.box.padX * s, padY: t.box.padY * s } : t.box,
      } as Partial<TextEl>;
    },
    keepRatio: (el) => !((el as TextEl).w > 0),
    anchors: (el) => ((el as TextEl).w > 0 ? SIDES_CORNERS : CORNERS),
  },
  textfx: {
    label: '글자 스티커',
    measure: (el, env) => {
      const t = el as TextFxEl;
      return measureFx(t, rt(t.text, env), rt(t.sub, env), rt(t.under, env));
    },
    draw: (c, el, env) => {
      const t = el as TextFxEl;
      drawFx(c, t, rt(t.text, env), rt(t.sub, env), rt(t.under, env), t.subColor === '#FFFFFF' ? T.accentOnDark : T.signature);
    },
    applyScale: (el, _sx, sy) => {
      const t = el as TextFxEl;
      return { fontSize: t.fontSize * sy, depth: t.depth * sy, outline: t.outline * sy, dot: Math.max(3, t.dot * sy) } as Partial<TextFxEl>;
    },
    keepRatio: () => true,
    anchors: () => CORNERS,
  },
  logo: {
    label: '로고',
    measure: (el, env) => {
      const l = el as LogoEl;
      const L = logoLayout(l, env);
      return { w: l.size * 1.24 + L.width, h: l.size };
    },
    draw: (c, el, env) => drawLogo(c, el as LogoEl, env),
    applyScale: (el, _sx, sy) => ({ size: (el as LogoEl).size * sy }) as Partial<LogoEl>,
    keepRatio: () => true,
    anchors: () => CORNERS,
  },
  rating: {
    label: '별점',
    measure: (el) => ({ w: (el as RatingEl).w, h: ratingHeight(el as RatingEl) }),
    draw: (c, el, env) => drawRating(c, el as RatingEl, env),
    applyScale: (el, sx, sy) => ({ w: (el as RatingEl).w * sx, fs: (el as RatingEl).fs * sy }) as Partial<RatingEl>,
    keepRatio: () => false,
    anchors: () => SIDES_CORNERS,
  },
  dialogue: {
    label: '대사 장면',
    measure: (el, env) => ({ w: (el as DialogueEl).w, h: dialogueHeight(el as DialogueEl, env) }),
    draw: (c, el, env) => drawDialogue(c, el as DialogueEl, env),
    applyScale: (el, sx, sy) => ({ w: (el as DialogueEl).w * sx, fs: (el as DialogueEl).fs * sy }) as Partial<DialogueEl>,
    keepRatio: () => false,
    anchors: () => SIDES_CORNERS,
  },
};

// ---------------- slide ----------------
export function drawBgColor(ctx: CanvasRenderingContext2D, slide: Slide, W: number, H: number) {
  ctx.fillStyle = slide.bg.color;
  ctx.fillRect(0, 0, W, H);
}

export function drawOverlays(ctx: CanvasRenderingContext2D, slide: Slide, W: number, H: number) {
  const { dots, gradient } = slide.bg;
  if (dots) {
    ctx.fillStyle = halftonePattern(ctx, dots.size, dots.radius, dots.color, null);
    ctx.fillRect(0, 0, W, H);
  }
  if (gradient && gradient.opacity > 0) {
    const g = ctx.createLinearGradient(0, H - gradient.height, 0, H);
    g.addColorStop(0, 'rgba(10,10,14,0)');
    g.addColorStop(0.7, `rgba(10,10,14,${gradient.opacity})`);
    g.addColorStop(1, `rgba(10,10,14,${gradient.opacity})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, H - gradient.height, W, gradient.height);
  }
}

export function isBgLayer(el: El) {
  return el.type === 'photo' && !!(el as PhotoEl).background;
}

export function drawElement(ctx: CanvasRenderingContext2D, el: El, env: Env) {
  ctx.save();
  ctx.translate(el.x, el.y);
  if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);
  if (el.opacity !== undefined && el.opacity < 1) ctx.globalAlpha *= el.opacity;
  EL_DEFS[el.type].draw(ctx, el, env);
  ctx.restore();
}

/** 슬라이드 전체를 2D 캔버스에 (PNG 추출용) */
export function renderSlide(ctx: CanvasRenderingContext2D, slide: Slide, env: Env, W: number, H: number) {
  drawBgColor(ctx, slide, W, H);
  for (const el of slide.elements) if (isBgLayer(el)) drawElement(ctx, el, env);
  drawOverlays(ctx, slide, W, H);
  for (const el of slide.elements) if (!isBgLayer(el)) drawElement(ctx, el, env);
}

/** 슬라이드에 쓰인 이미지 키 */
export function slideImageKeys(slide: Slide): string[] {
  const keys: string[] = [LOGO_FACE];
  for (const el of slide.elements) {
    if ((el.type === 'photo' || el.type === 'sticker') && (el as PhotoEl).src) keys.push((el as PhotoEl).src!);
  }
  return keys;
}
