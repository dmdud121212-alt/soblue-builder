/**
 * 소블루 캐릭터 시트 → 개별 투명 PNG 스티커 (글자 없는 버전)
 *
 * 실행: npm run slice
 *
 * 1) 시트 가장자리에서부터 흰 배경을 flood fill 로 찾아 투명 처리
 *    (컵·접시처럼 선으로 둘러싸인 안쪽 흰색은 그대로 남음)
 * 2) 전경 픽셀을 행/열 투영으로 나눠 칸(그리드)을 찾음
 * 3) 칸마다 연결 영역(8-이웃)을 분석:
 *    - 가장 큰 덩어리 = 캐릭터 본체 (맞닿은 소품은 같은 덩어리라 자동 포함)
 *    - 떨어진 덩어리는 sheet 설정의 detached 정책에 따라 유지/제거
 *      'remove-text' : 본체에서 멀리 떨어졌거나 글자 획처럼 보이는 작은 덩어리를 제거 (손글씨 대사가 있는 시트용)
 *      'keep'        : 효과선·zzz·반짝이만 있고 글자가 없는 시트용 (현재 references/character 두 장 모두 해당)
 * 4) 가장자리 반투명 처리(흰 번짐 제거) 후 src/assets/soblue/*.png 로 저장
 *    + src/assets/soblue/manifest.json 생성 (앱의 '소블루 에셋 확인' 화면에서 미리보기)
 */
import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

type Detached = 'keep' | 'remove-text';
interface SheetDef {
  file: string;
  cols: number;
  rows: number;
  detached: Detached;
  /** 칸 순서(왼→오, 위→아래)대로 [id, 이름, 분류] */
  names: [string, string, 'pose' | 'face'][];
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'src/assets/soblue');

const SHEETS: SheetDef[] = [
  {
    file: 'references/character/photo_1797402969.jpg',
    cols: 5,
    rows: 2,
    detached: 'keep',
    names: [
      ['pose-bowtie', '손 흔들기(나비넥타이)', 'pose'],
      ['pose-coffee', '커피', 'pose'],
      ['pose-fish', '생선', 'pose'],
      ['pose-flower', '꽃', 'pose'],
      ['pose-tears', '눈물', 'pose'],
      ['pose-sleepy', '졸림', 'pose'],
      ['pose-reading', '독서', 'pose'],
      ['pose-cake', '케이크', 'pose'],
      ['pose-hat', '인사(모자)', 'pose'],
      ['pose-back', '뒷모습 손인사', 'pose'],
    ],
  },
  {
    file: 'references/character/photo_1797402968.jpg',
    cols: 5,
    rows: 2,
    detached: 'keep',
    names: [
      ['face-01', '시큰둥', 'face'],
      ['face-02', '헤헤', 'face'],
      ['face-03', '글썽', 'face'],
      ['face-04', '울컥', 'face'],
      ['face-05', '체념', 'face'],
      ['face-06', '놀람', 'face'],
      ['face-07', '삐죽', 'face'],
      ['face-08', '활짝', 'face'],
      ['face-09', '부끄', 'face'],
      ['face-10', '버럭', 'face'],
    ],
  },
];

const WHITE_MIN = 228; // 이 값보다 밝고
const WHITE_SAT = 28; // 채도(최대-최소)가 낮으면 배경 후보

function isWhiteish(d: Uint8Array, i: number) {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
  return mn >= WHITE_MIN && mx - mn <= WHITE_SAT;
}

function floodBackground(d: Uint8Array, w: number, h: number): Uint8Array {
  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const p = y * w + x;
    if (bg[p] || !isWhiteish(d, p * 4)) return;
    bg[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  return bg;
}

/** 투영 프로파일로 전경 구간(band) 찾기 */
function bands(profile: number[], minCount: number, minGap: number, expected: number): [number, number][] {
  const runs: [number, number][] = [];
  let start = -1, lastOn = -1;
  for (let i = 0; i < profile.length; i++) {
    if (profile[i] > minCount) {
      if (start < 0) start = i;
      else if (i - lastOn > minGap) { runs.push([start, lastOn]); start = i; }
      lastOn = i;
    }
  }
  if (start >= 0) runs.push([start, lastOn]);
  // 예상 개수보다 많으면 가장 좁은 간격끼리 병합
  while (runs.length > expected) {
    let best = 0, bestGap = Infinity;
    for (let i = 0; i < runs.length - 1; i++) {
      const g = runs[i + 1][0] - runs[i][1];
      if (g < bestGap) { bestGap = g; best = i; }
    }
    runs.splice(best, 2, [runs[best][0], runs[best + 1][1]]);
  }
  return runs;
}

interface Comp { pixels: number[]; minX: number; minY: number; maxX: number; maxY: number }

function components(fg: Uint8Array, w: number, x0: number, y0: number, x1: number, y1: number): Comp[] {
  const seen = new Uint8Array(fg.length);
  const out: Comp[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const p = y * w + x;
    if (!fg[p] || seen[p]) continue;
    const c: Comp = { pixels: [], minX: x, minY: y, maxX: x, maxY: y };
    const st = [p];
    seen[p] = 1;
    while (st.length) {
      const q = st.pop()!;
      c.pixels.push(q);
      const qx = q % w, qy = (q / w) | 0;
      if (qx < c.minX) c.minX = qx; if (qx > c.maxX) c.maxX = qx;
      if (qy < c.minY) c.minY = qy; if (qy > c.maxY) c.maxY = qy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
        const n = ny * w + nx;
        if (fg[n] && !seen[n]) { seen[n] = 1; st.push(n); }
      }
    }
    out.push(c);
  }
  return out;
}

function boxDist(a: Comp, b: Comp) {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
  return Math.hypot(dx, dy);
}

/** 글자 획처럼 보이는 떨어진 덩어리인지 (손글씨 대사 제거용) */
function looksLikeText(c: Comp, body: Comp) {
  const bodyH = body.maxY - body.minY;
  const far = boxDist(c, body) > bodyH * 0.06;
  const small = c.pixels.length < body.pixels.length * 0.04;
  return far && small;
}

function processSheet(sheet: SheetDef) {
  const raw = fs.readFileSync(path.join(ROOT, sheet.file));
  const img = jpeg.decode(raw, { useTArray: true, maxMemoryUsageInMB: 1024 });
  const { width: w, height: h } = img;
  const d = img.data as Uint8Array;
  const bg = floodBackground(d, w, h);
  const fg = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) fg[p] = bg[p] ? 0 : 1;

  const rowProf = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rowProf[y] += fg[y * w + x];
  const rowBands = bands(rowProf, 3, 25, sheet.rows);
  if (rowBands.length !== sheet.rows) throw new Error(`${sheet.file}: 행 ${rowBands.length}개 발견 (예상 ${sheet.rows})`);

  const results: { id: string; name: string; kind: string; w: number; h: number; removed: number }[] = [];
  let idx = 0;
  for (const [ry0, ry1] of rowBands) {
    // 행 안의 연결 영역을 모두 구하고, 가장 큰 덩어리 cols개 = 캐릭터 본체(왼→오 정렬)
    const rowComps = components(fg, w, 0, ry0, w - 1, ry1).filter((c) => c.pixels.length > 25); // 잡티 제거
    rowComps.sort((a, b) => b.pixels.length - a.pixels.length);
    const bodies = rowComps.slice(0, sheet.cols).sort((a, b) => a.minX - b.minX);
    if (bodies.length !== sheet.cols || bodies[sheet.cols - 1].pixels.length < bodies[0].pixels.length * 0.2)
      throw new Error(`${sheet.file}: 본체 ${sheet.cols}개를 찾지 못함`);
    // 나머지 덩어리는 가장 가까운 본체에 배정
    const groups = bodies.map((b) => [b]);
    for (const c of rowComps.slice(sheet.cols)) {
      let bi = 0, bd = Infinity;
      bodies.forEach((b, i) => { const dd = boxDist(c, b); if (dd < bd) { bd = dd; bi = i; } });
      groups[bi].push(c);
    }
    for (const comps of groups) {
      const [id, name, kind] = sheet.names[idx++];
      const body = comps[0];
      let keep = comps;
      if (sheet.detached === 'remove-text') keep = comps.filter((c) => c === body || !looksLikeText(c, body));
      const removed = comps.length - keep.length;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const c of keep) {
        minX = Math.min(minX, c.minX); minY = Math.min(minY, c.minY);
        maxX = Math.max(maxX, c.maxX); maxY = Math.max(maxY, c.maxY);
      }
      const pad = 6;
      const ow = maxX - minX + 1 + pad * 2, oh = maxY - minY + 1 + pad * 2;
      const png = new PNG({ width: ow, height: oh });
      png.data.fill(0);
      const keepMask = new Uint8Array(w * h);
      for (const c of keep) for (const p of c.pixels) keepMask[p] = 1;
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const p = y * w + x;
        if (!keepMask[p]) continue;
        const si = p * 4;
        let r = d[si], g = d[si + 1], b = d[si + 2];
        let a = 255;
        // 배경과 맞닿은 가장자리: 밝기 기반 알파 + 흰색 번짐 제거(un-blend)
        let edge = false;
        for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) {
          const n = (y + dy) * w + (x + dx);
          if (n >= 0 && n < w * h && bg[n]) { edge = true; break; }
        }
        if (edge) {
          const mn = Math.min(r, g, b);
          const t = Math.max(0, Math.min(1, (255 - mn) / 150));
          a = Math.round(255 * Math.max(t, 0.0));
          if (a < 8) continue;
          const af = a / 255;
          r = Math.max(0, Math.min(255, Math.round((r - 255 * (1 - af)) / af)));
          g = Math.max(0, Math.min(255, Math.round((g - 255 * (1 - af)) / af)));
          b = Math.max(0, Math.min(255, Math.round((b - 255 * (1 - af)) / af)));
        }
        const oi = ((y - minY + pad) * ow + (x - minX + pad)) * 4;
        png.data[oi] = r; png.data[oi + 1] = g; png.data[oi + 2] = b; png.data[oi + 3] = a;
      }
      fs.writeFileSync(path.join(OUT, `${id}.png`), PNG.sync.write(png));
      results.push({ id, name, kind, w: ow, h: oh, removed });
      console.log(`  ${id.padEnd(14)} ${name.padEnd(12)} ${ow}x${oh}  덩어리 ${comps.length}개 (제거 ${removed})`);
    }
  }
  return results;
}

fs.mkdirSync(OUT, { recursive: true });
const all = [];
for (const s of SHEETS) {
  console.log(`▶ ${s.file}`);
  all.push(...processSheet(s));
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(all, null, 2));
console.log(`완료: ${all.length}개 → ${path.relative(ROOT, OUT)}`);
