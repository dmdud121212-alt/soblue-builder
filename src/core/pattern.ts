// 하프톤 도트 패턴 (고해상도 패턴 캔버스 + 역스케일 → 2x 추출에서도 또렷)
const cache = new Map<string, HTMLCanvasElement>();
const RES = 4;

export function halftoneCanvas(cell: number, radius: number, dot: string, bg: string | null) {
  const key = `${cell}|${radius}|${dot}|${bg}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    const s = Math.max(2, Math.round(cell * RES));
    c.width = c.height = s;
    const g = c.getContext('2d')!;
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, s, s);
    }
    g.fillStyle = dot;
    g.beginPath();
    g.arc(s / 2, s / 2, radius * RES, 0, Math.PI * 2);
    g.fill();
    cache.set(key, c);
  }
  return c;
}

export function halftonePattern(ctx: CanvasRenderingContext2D, cell: number, radius: number, dot: string, bg: string | null) {
  const pat = ctx.createPattern(halftoneCanvas(cell, radius, dot, bg), 'repeat')!;
  pat.setTransform(new DOMMatrix().scale((cell / Math.round(cell * RES)), (cell / Math.round(cell * RES))));
  return pat;
}
