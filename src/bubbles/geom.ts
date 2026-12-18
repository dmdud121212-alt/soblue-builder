// 말풍선 path 생성 도구 (손떨림 = roughness)
import { loopNoise, rng } from '../core/random';

export type Pt = [number, number];

export interface Part {
  d: string;
  /** paper = 말풍선 채움색, ink = 선색 */
  fill?: 'paper' | 'ink' | 'none';
  stroke?: boolean;
  /** 선두께 배수 */
  width?: number;
  /** 선두께 배수 단위 대시 */
  dash?: number[];
  /** 번짐 반경(px) — 분노 말풍선 */
  glow?: number;
}

export interface BuildOpts {
  tail: { x: number; y: number } | null;
  rough: number;
  seed: number;
  sw: number;
}

export interface BubbleDef {
  id: string;
  name: string;
  order: number;
  /** 추천 폰트 (원본 폰트 → 번들 대체 폰트는 docs/fonts.md) */
  font: { family: string; weight: number; italic?: boolean; skew?: number };
  tail: 'wedge' | 'dots' | 'spike' | 'none';
  defaultSize: [number, number];
  defaultTail: (w: number, h: number) => { x: number; y: number } | null;
  /** 글자 영역 (비율) [x, y, w, h] */
  textBox: [number, number, number, number];
  halo?: boolean;
  build: (w: number, h: number, o: BuildOpts) => Part[];
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

export function poly(pts: Pt[], closed = true) {
  if (!pts.length) return '';
  return 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L') + (closed ? ' Z' : '');
}

/** Catmull-Rom → 3차 베지어 (닫힌 곡선) */
export function smoothClosed(pts: Pt[], tension = 1) {
  const n = pts.length;
  if (n < 3) return poly(pts);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
}

/** 열린 곡선 (끝은 닫지 않음, 이어서 L 로 붙일 수 있게 'Z' 없음) */
export function smoothOpen(pts: Pt[]) {
  const n = pts.length;
  if (n < 3) return poly(pts, false);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

export function circleD(cx: number, cy: number, r: number) {
  return `M${f(cx - r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)} Z`;
}

/** 타원 위 점들 (손떨림 반경 노이즈 포함) */
export function ellipsePts(
  cx: number, cy: number, rx: number, ry: number, n: number,
  o: { rough: number; seed: number; a0?: number; a1?: number; rot?: number; amp?: number },
): Pt[] {
  const noise = loopNoise(o.seed);
  const a0 = o.a0 ?? 0;
  const a1 = o.a1 ?? Math.PI * 2;
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const amp = (o.amp ?? 0.03) * o.rough;
  const rot = o.rot ?? 0;
  const out: Pt[] = [];
  const count = full ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const t = (((a / (Math.PI * 2)) % 1) + 1) % 1;
    const k = 1 + amp * noise(t);
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
}

/** 꼭짓점 사이를 잘게 나눠 수직 방향으로 흔듦 (모서리는 유지) */
export function roughPoly(corners: Pt[], rough: number, seed: number, seg = 40, amp = 2.2): Pt[] {
  const r = rng(seed);
  const out: Pt[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const a = corners[i], b = corners[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / seg));
    const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
    // 선분 전체가 살짝 휘는 느낌
    const bow = (r() - 0.5) * amp * rough * 2.2;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const j = s === 0 ? 0 : (r() - 0.5) * amp * rough + Math.sin(t * Math.PI) * bow;
      out.push([a[0] + (b[0] - a[0]) * t + nx * j, a[1] + (b[1] - a[1]) * t + ny * j]);
    }
  }
  return out;
}

/** 꼬리 끝점이 타원 바깥인지 */
export function outsideEllipse(cx: number, cy: number, rx: number, ry: number, p: { x: number; y: number }) {
  const dx = (p.x - cx) / rx, dy = (p.y - cy) / ry;
  return dx * dx + dy * dy > 1.05;
}

export function paramAngle(cx: number, cy: number, rx: number, ry: number, p: { x: number; y: number }) {
  return Math.atan2((p.y - cy) / ry, (p.x - cx) / rx);
}

/** 사각형 둘레에 꼬리(쐐기) 끼워 넣은 꼭짓점 목록 */
export function rectWithTail(x0: number, y0: number, x1: number, y1: number, tail: { x: number; y: number } | null, tailW: number): Pt[] {
  const tl: Pt = [x0, y0], tr: Pt = [x1, y0], br: Pt = [x1, y1], bl: Pt = [x0, y1];
  if (!tail || (tail.x > x0 && tail.x < x1 && tail.y > y0 && tail.y < y1)) return [tl, tr, br, bl];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const w = x1 - x0, h = y1 - y0;
  const dx = (tail.x - cx) / (w / 2), dy = (tail.y - cy) / (h / 2);
  const hw = tailW / 2;
  const clampX = (v: number) => Math.max(x0 + hw + 4, Math.min(x1 - hw - 4, v));
  const clampY = (v: number) => Math.max(y0 + hw + 4, Math.min(y1 - hw - 4, v));
  const T: Pt = [tail.x, tail.y];
  if (Math.abs(dy) >= Math.abs(dx)) {
    const bx = clampX(cx + (tail.x - cx) * 0.55);
    if (dy > 0) return [tl, tr, br, [bx + hw, y1], T, [bx - hw, y1], bl];
    return [tl, [bx - hw, y0], T, [bx + hw, y0], tr, br, bl];
  }
  const by = clampY(cy + (tail.y - cy) * 0.55);
  if (dx > 0) return [tl, tr, [x1, by - hw], T, [x1, by + hw], br, bl];
  return [tl, tr, br, bl, [x0, by + hw], T, [x0, by - hw]];
}

/** 타원 + 쐐기 꼬리 */
export function ellipseWithTail(w: number, h: number, o: BuildOpts, inset: number, amp = 0.03): string {
  const cx = w / 2, cy = h / 2;
  const rx = w / 2 - inset, ry = h / 2 - inset;
  const n = 56;
  if (!o.tail || !outsideEllipse(cx, cy, rx, ry, o.tail)) {
    return smoothClosed(ellipsePts(cx, cy, rx, ry, n, { rough: o.rough, seed: o.seed, amp }));
  }
  const th = paramAngle(cx, cy, rx, ry, o.tail);
  const tailW = Math.min(w, h) * 0.26;
  const delta = Math.max(0.1, Math.min(0.55, tailW / (rx + ry)));
  const pts = ellipsePts(cx, cy, rx, ry, n, { rough: o.rough, seed: o.seed, a0: th + delta, a1: th + Math.PI * 2 - delta, amp });
  // 꼬리를 살짝 휘게 (시안처럼 안쪽으로 굽은 꼬리)
  const a = pts[pts.length - 1], b = pts[0];
  const T: Pt = [o.tail.x, o.tail.y];
  const m1: Pt = [(a[0] + T[0]) / 2, (a[1] + T[1]) / 2];
  const m2: Pt = [(b[0] + T[0]) / 2, (b[1] + T[1]) / 2];
  const bend = 0.12;
  const q1: Pt = [m1[0] + (cx - m1[0]) * bend, m1[1] + (cy - m1[1]) * bend];
  const q2: Pt = [m2[0] + (cx - m2[0]) * bend * 0.4, m2[1] + (cy - m2[1]) * bend * 0.4];
  return `${smoothOpen(pts)} Q${f(q1[0])} ${f(q1[1])} ${f(T[0])} ${f(T[1])} Q${f(q2[0])} ${f(q2[1])} ${f(b[0])} ${f(b[1])} Z`;
}

/** 생각/회상 말풍선용 꼬리 동그라미 */
export function tailDots(w: number, h: number, rx: number, ry: number, tail: { x: number; y: number } | null): Part[] {
  if (!tail) return [];
  const cx = w / 2, cy = h / 2;
  if (!outsideEllipse(cx, cy, rx, ry, tail)) return [];
  const th = paramAngle(cx, cy, rx, ry, tail);
  const ex = cx + Math.cos(th) * rx, ey = cy + Math.sin(th) * ry;
  const m = Math.min(w, h);
  const dots: [number, number][] = [
    [0.42, 0.058],
    [1, 0.034],
  ];
  return dots.map(([t, r]) => ({
    d: circleD(ex + (tail.x - ex) * t, ey + (tail.y - ey) * t, m * r),
    fill: 'paper' as const,
    stroke: true,
    width: 0.9,
  }));
}

export { rng };
