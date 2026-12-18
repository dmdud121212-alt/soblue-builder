// 텍스트 조판 엔진: 자동 줄바꿈 · 자동 크기 맞춤 · 키워드 색 강조 · 세로쓰기
import { ensureFont, fontString } from './fonts';
import type { Align } from './types';

export interface Run {
  text: string;
  color?: string;
  weight?: number;
  family?: string;
  /** 글자 크기 배율 */
  scale?: number;
}

export const SMALL_LINE_SCALE = 0.66;

export interface TextStyle {
  family: string;
  size: number;
  weight: number;
  italic?: boolean;
  lineHeight: number;
  letterSpacing: number;
  align: Align;
  vertical?: boolean;
  color: string;
}

export interface Glyph {
  ch: string;
  x: number;
  /** 줄 가운데 (textBaseline = middle) */
  y: number;
  w: number;
  font: string;
  family: string;
  weight: number;
  color: string;
}

export interface Layout {
  glyphs: Glyph[];
  width: number;
  height: number;
  lines: number;
  size: number;
}

/**
 * 마크업: "*강조*" = accent 색, 줄 맨 앞 "^" = 작은 글씨(부제) 줄
 */
export function parseMarkup(text: string, accent: string): Run[] {
  const runs: Run[] = [];
  let on = false;
  const lines = text.split('\n');
  lines.forEach((line, li) => {
    const small = line.startsWith('^');
    const body = small ? line.slice(1) : line;
    const extra: Partial<Run> = small ? { scale: SMALL_LINE_SCALE, weight: 400 } : {};
    let buf = '';
    const flush = () => {
      if (buf) runs.push({ text: buf, ...(on ? { color: accent } : {}), ...extra });
      buf = '';
    };
    for (const ch of body) {
      if (ch === '*') {
        flush();
        on = !on;
      } else buf += ch;
    }
    flush();
    if (li < lines.length - 1) runs.push({ text: '\n' });
  });
  return runs;
}

export function plainText(text: string) {
  return text.replace(/\*/g, '').replace(/^\^/gm, '');
}

let measureCtx: CanvasRenderingContext2D | null = null;
const widthCache = new Map<string, Map<string, number>>();

function charWidth(font: string, size: number, ch: string): number {
  if (typeof document === 'undefined') {
    // 테스트(node) 환경 근사치
    return ch.charCodeAt(0) < 0x2e80 ? size * 0.55 : size;
  }
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  let m = widthCache.get(font);
  if (!m) {
    m = new Map();
    widthCache.set(font, m);
  }
  let w = m.get(ch);
  if (w === undefined) {
    measureCtx!.font = font;
    w = measureCtx!.measureText(ch).width;
    m.set(ch, w);
  }
  return w;
}

/** 폰트 로드 직후 측정값이 바뀌므로 캐시 비움 */
export function clearMeasureCache() {
  widthCache.clear();
}
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.addEventListener?.('loadingdone', () => clearMeasureCache());
}

interface Atom {
  ch: string;
  w: number;
  /** 글자 크기 */
  s: number;
  font: string;
  family: string;
  weight: number;
  color: string;
}

function toAtoms(runs: Run[], st: TextStyle): Atom[] {
  const out: Atom[] = [];
  for (const r of runs) {
    const family = r.family ?? st.family;
    const weight = r.weight ?? st.weight;
    const size = st.size * (r.scale ?? 1);
    const font = fontString(family, size, weight, st.italic);
    ensureFont(family, weight, r.text, st.italic);
    for (const ch of Array.from(r.text)) {
      out.push({ ch, w: ch === '\n' ? 0 : charWidth(font, size, ch), s: size, font, family, weight, color: r.color ?? st.color });
    }
  }
  return out;
}

export function layoutText(runs: Run[], st: TextStyle, maxW?: number, maxH?: number): Layout {
  return st.vertical ? layoutVertical(runs, st, maxH) : layoutHorizontal(runs, st, maxW);
}

function layoutHorizontal(runs: Run[], st: TextStyle, maxW?: number): Layout {
  const atoms = toAtoms(runs, st);
  const ls = st.letterSpacing;
  const lines: Atom[][] = [[]];
  let lw = 0;
  const limit = maxW && maxW > 0 ? maxW : Infinity;
  const adv = (a: Atom) => a.w + ls;

  let i = 0;
  while (i < atoms.length) {
    const a = atoms[i];
    if (a.ch === '\n') {
      lines.push([]);
      lw = 0;
      i++;
      continue;
    }
    if (a.ch === ' ') {
      if (lines[lines.length - 1].length) {
        lines[lines.length - 1].push(a);
        lw += adv(a);
      }
      i++;
      continue;
    }
    // 단어 하나 모으기
    let j = i;
    let ww = 0;
    while (j < atoms.length && atoms[j].ch !== ' ' && atoms[j].ch !== '\n') {
      ww += adv(atoms[j]);
      j++;
    }
    const word = atoms.slice(i, j);
    const cur = lines[lines.length - 1];
    if (cur.length === 0 || lw + ww - ls <= limit) {
      if (ww - ls <= limit) {
        cur.push(...word);
        lw += ww;
      } else {
        // 단어가 한 줄보다 김 → 글자 단위 줄바꿈
        for (const c of word) {
          if (lw + c.w > limit && lines[lines.length - 1].length) {
            lines.push([]);
            lw = 0;
          }
          lines[lines.length - 1].push(c);
          lw += adv(c);
        }
      }
    } else {
      // 줄 끝 공백 제거하고 새 줄에서 같은 단어 다시 처리
      while (cur.length && cur[cur.length - 1].ch === ' ') cur.pop();
      lines.push([]);
      lw = 0;
      continue;
    }
    i = j;
  }

  const lineHs = lines.map((l) => {
    let m = 0;
    for (const a of l) if (a.ch !== ' ') m = Math.max(m, a.s);
    return (m || (l[0]?.s ?? st.size)) * st.lineHeight;
  });
  const widths = lines.map((l) => {
    let e = l.length;
    while (e > 0 && l[e - 1].ch === ' ') e--;
    let w = 0;
    for (let k = 0; k < e; k++) w += adv(l[k]);
    return Math.max(0, w - (e ? ls : 0));
  });
  const width = isFinite(limit) ? limit : Math.max(0, ...widths);
  const glyphs: Glyph[] = [];
  let top = 0;
  lines.forEach((l, li) => {
    const lwid = widths[li];
    let x = st.align === 'center' ? (width - lwid) / 2 : st.align === 'right' ? width - lwid : 0;
    const y = top + lineHs[li] / 2;
    for (const a of l) {
      if (a.ch !== ' ') glyphs.push({ ch: a.ch, x, y, w: a.w, font: a.font, family: a.family, weight: a.weight, color: a.color });
      x += adv(a);
    }
    top += lineHs[li];
  });
  return { glyphs, width, height: top, lines: lines.length, size: st.size };
}

function layoutVertical(runs: Run[], st: TextStyle, maxH?: number): Layout {
  const atoms = toAtoms(runs, st);
  const step = st.size * 1.02 + st.letterSpacing;
  const colW = st.size * st.lineHeight;
  const limit = maxH && maxH > 0 ? maxH : Infinity;
  const cols: Atom[][] = [[]];
  let h = 0;
  for (const a of atoms) {
    if (a.ch === '\n') {
      cols.push([]);
      h = 0;
      continue;
    }
    const s = a.ch === ' ' ? step * 0.5 : step;
    if (h + s > limit && cols[cols.length - 1].length) {
      cols.push([]);
      h = 0;
      if (a.ch === ' ') continue;
    }
    cols[cols.length - 1].push(a);
    h += s;
  }
  const heights = cols.map((c) => c.reduce((s, a) => s + (a.ch === ' ' ? step * 0.5 : step), 0));
  const height = isFinite(limit) ? limit : Math.max(0, ...heights);
  const width = cols.length * colW;
  const glyphs: Glyph[] = [];
  cols.forEach((c, ci) => {
    const cx = width - (ci + 0.5) * colW;
    let y = st.align === 'center' ? (height - heights[ci]) / 2 : st.align === 'right' ? height - heights[ci] : 0;
    for (const a of c) {
      const s = a.ch === ' ' ? step * 0.5 : step;
      if (a.ch !== ' ') glyphs.push({ ch: a.ch, x: cx - a.w / 2, y: y + s / 2, w: a.w, font: a.font, family: a.family, weight: a.weight, color: a.color });
      y += s;
    }
  });
  return { glyphs, width, height, lines: cols.length, size: st.size };
}

/** 상자 안에 들어갈 때까지 글자 크기를 줄임 (최대 = st.size) */
export function fitText(runs: Run[], st: TextStyle, boxW: number, boxH: number, minSize = 10): Layout {
  const tryAt = (size: number) =>
    st.vertical ? layoutText(runs, { ...st, size }, undefined, boxH) : layoutText(runs, { ...st, size }, boxW);
  const fits = (l: Layout) => (st.vertical ? l.width <= boxW + 0.5 : l.height <= boxH + 0.5 && maxGlyphRight(l) <= boxW + 0.5);
  let l = tryAt(st.size);
  if (fits(l)) return l;
  let lo = minSize;
  let hi = st.size;
  let best = tryAt(lo);
  for (let k = 0; k < 9; k++) {
    const mid = (lo + hi) / 2;
    l = tryAt(mid);
    if (fits(l)) {
      best = l;
      lo = mid;
    } else hi = mid;
  }
  return best;
}

function maxGlyphRight(l: Layout) {
  let m = 0;
  for (const g of l.glyphs) m = Math.max(m, g.x + g.w);
  return m;
}

export interface DrawOpts {
  halo?: { color: string; width: number } | null;
  outline?: { color: string; width: number } | null;
  /** 모든 글자를 이 색으로 (압출 레이어 등) */
  color?: string;
  fillStyle?: string | CanvasPattern | null;
  strokeOver?: { color: string; width: number } | null;
}

export function drawLayout(ctx: CanvasRenderingContext2D, L: Layout, ox: number, oy: number, o: DrawOpts = {}) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  if (o.halo && o.halo.width > 0) {
    ctx.strokeStyle = o.halo.color;
    ctx.lineWidth = o.halo.width * 2;
    for (const g of L.glyphs) {
      ctx.font = g.font;
      ctx.strokeText(g.ch, ox + g.x, oy + g.y);
    }
  }
  if (o.outline && o.outline.width > 0) {
    ctx.strokeStyle = o.outline.color;
    ctx.lineWidth = o.outline.width;
    for (const g of L.glyphs) {
      ctx.font = g.font;
      ctx.strokeText(g.ch, ox + g.x, oy + g.y);
    }
  } else {
    for (const g of L.glyphs) {
      ctx.font = g.font;
      ctx.fillStyle = o.fillStyle ?? o.color ?? g.color;
      ctx.fillText(g.ch, ox + g.x, oy + g.y);
    }
  }
  if (o.strokeOver && o.strokeOver.width > 0) {
    ctx.strokeStyle = o.strokeOver.color;
    ctx.lineWidth = o.strokeOver.width;
    for (const g of L.glyphs) {
      ctx.font = g.font;
      ctx.strokeText(g.ch, ox + g.x, oy + g.y);
    }
  }
  ctx.restore();
}

/** [작품명] 같은 입력칸과 {{page}} {{total}} 치환 */
export function resolveText(text: string, fields: Record<string, string>, page?: number, total?: number) {
  let s = text.replace(/\[([^\]\n]{1,20})\]/g, (m, k: string) => {
    const v = fields[k.trim()];
    return v && v.trim() ? v : m;
  });
  if (page !== undefined) s = s.replace(/\{\{page\}\}/g, String(page).padStart(2, '0'));
  if (total !== undefined) s = s.replace(/\{\{total\}\}/g, String(total).padStart(2, '0'));
  return s;
}

/** 텍스트에서 [입력칸] 이름 추출 */
export function findFields(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\[([^\]\n]{1,20})\]/g)) out.push(m[1].trim());
  return [...new Set(out)];
}
