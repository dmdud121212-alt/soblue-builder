// 에셋 레지스트리: 기본 제공(소블루)과 사용자 업로드를 같은 구조(Asset)로 관리
import { get, set, del } from './kv';
import manifest from '../assets/soblue/manifest.json';
import { bumpRevision } from './revision';
import { uid } from './random';
import type { PhotoFilter } from './types';

export type AssetCategory = '말풍선' | '글자 스티커' | '캐릭터' | '기타' | '사진';

export interface Asset {
  key: string;
  name: string;
  category: AssetCategory;
  tags: string[];
  w: number;
  h: number;
  builtin: boolean;
  favorite?: boolean;
  /** 사진(기본) / 영상 / 움직이는 GIF */
  kind?: 'image' | 'video' | 'gif';
  /** 영상·GIF 길이(초) */
  duration?: number;
}

const urls = import.meta.glob('../assets/soblue/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const SOBLUE: Asset[] = (manifest as { id: string; name: string; kind: string; w: number; h: number }[]).map((m) => ({
  key: `soblue:${m.id}`,
  name: m.name,
  category: '캐릭터',
  tags: [m.kind === 'face' ? '얼굴' : '포즈'],
  w: m.w,
  h: m.h,
  builtin: true,
}));
export const SOBLUE_POSES = SOBLUE.filter((a) => a.tags[0] === '포즈');
export const SOBLUE_FACES = SOBLUE.filter((a) => a.tags[0] === '얼굴');
export const LOGO_FACE = 'soblue:face-01';

const assetIndex = new Map<string, Asset>(SOBLUE.map((a) => [a.key, a]));
export function assetInfo(key: string) {
  return assetIndex.get(key);
}

function builtinUrl(key: string) {
  const id = key.slice('soblue:'.length);
  return urls[`../assets/soblue/${id}.png`];
}

// ---------- 업로드 (IndexedDB) ----------
const blobUrls = new Map<string, string>();

export async function saveUpload(
  blob: Blob,
  category: AssetCategory,
  name: string,
  meta?: { w: number; h: number; kind: 'video' | 'gif'; duration: number },
): Promise<Asset> {
  let size: { w: number; h: number };
  if (meta) size = meta;
  else {
    const img = await blobToImage(blob);
    size = { w: img.naturalWidth, h: img.naturalHeight };
  }
  const id = uid('up');
  const key = `up:${id}`;
  const asset: Asset = { key, name, category, tags: [], w: size.w, h: size.h, builtin: false, ...(meta ? { kind: meta.kind, duration: meta.duration } : {}) };
  await set(`blob:${key}`, blob);
  await set(`asset:${key}`, asset);
  assetIndex.set(key, asset);
  blobUrls.set(key, URL.createObjectURL(blob));
  if (category !== '사진') {
    const list = ((await get('library:index')) as string[] | undefined) ?? [];
    await set('library:index', [key, ...list]);
  }
  return asset;
}

export async function listLibrary(): Promise<Asset[]> {
  const list = ((await get('library:index')) as string[] | undefined) ?? [];
  const out: Asset[] = [];
  for (const k of list) {
    const a = (await get(`asset:${k}`)) as Asset | undefined;
    if (a) {
      assetIndex.set(k, a);
      out.push(a);
    }
  }
  return out;
}

export async function removeLibraryAsset(key: string) {
  const list = ((await get('library:index')) as string[] | undefined) ?? [];
  await set('library:index', list.filter((k) => k !== key));
  await del(`asset:${key}`);
  // blob 은 프로젝트에서 아직 쓰고 있을 수 있어 남겨 둠
}

export async function resolveUrl(key: string): Promise<string | undefined> {
  if (key.startsWith('soblue:')) return builtinUrl(key);
  if (key.startsWith('up:')) {
    const cached = blobUrls.get(key);
    if (cached) return cached;
    const blob = (await get(`blob:${key}`)) as Blob | undefined;
    if (!blob) return undefined;
    const u = URL.createObjectURL(blob);
    blobUrls.set(key, u);
    return u;
  }
  if (key.startsWith('data:') || key.startsWith('blob:') || key.startsWith('/')) return key;
  return undefined;
}

export function assetUrlSync(key: string): string | undefined {
  if (key.startsWith('soblue:')) return builtinUrl(key);
  return blobUrls.get(key);
}

/** 업로드 에셋 정보 (새로고침 뒤에도) — 없으면 불러오기 시작 후 undefined */
const metaLoading = new Set<string>();
export function getAssetMeta(key: string | undefined): Asset | undefined {
  if (!key) return undefined;
  const a = assetIndex.get(key);
  if (a || !key.startsWith('up:') || metaLoading.has(key)) return a;
  metaLoading.add(key);
  void get(`asset:${key}`).then((m) => {
    if (m) {
      assetIndex.set(key, m as Asset);
      bumpRevision();
    }
  });
  return undefined;
}

export async function getBlob(key: string): Promise<Blob | undefined> {
  return (await get(`blob:${key}`)) as Blob | undefined;
}

// ---------- 이미지 캐시 ----------
const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<HTMLImageElement | undefined>>();

export function loadImage(key: string): Promise<HTMLImageElement | undefined> {
  const done = images.get(key);
  if (done) return Promise.resolve(done);
  let p = loading.get(key);
  if (!p) {
    p = resolveUrl(key).then(
      (url) =>
        new Promise<HTMLImageElement | undefined>((res) => {
          if (!url) return res(undefined);
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            images.set(key, img);
            bumpRevision();
            res(img);
          };
          img.onerror = () => res(undefined);
          img.src = url;
        }),
    );
    loading.set(key, p);
  }
  return p;
}

/** 준비됐으면 이미지, 아니면 로드 시작 후 undefined */
export function getImage(key: string | undefined): HTMLImageElement | undefined {
  if (!key) return undefined;
  const img = images.get(key);
  if (!img) void loadImage(key);
  return img;
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(blob);
  });
}

/** 업로드 사진: 긴 변 2400px 이하로 줄이고 JPEG(투명이면 PNG)으로 저장 */
export async function importPhoto(file: File): Promise<Asset> {
  const img = await blobToImage(file);
  const max = 2400;
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  let blob: Blob = file;
  if (s < 1 || !/image\/(jpeg|png|webp)/.test(file.type)) {
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), type, 0.92));
  }
  return saveUpload(blob, '사진', file.name);
}

// ---------- 필터 / 가공 ----------
type Drawable = HTMLImageElement | HTMLCanvasElement;
const processed = new Map<string, HTMLCanvasElement>();

/** 흑백 / 블루 듀오톤 (픽셀 처리 — Safari 에서도 동일하게 보이도록 ctx.filter 미사용) */
export function getFiltered(key: string | undefined, filter: PhotoFilter): Drawable | undefined {
  const img = getImage(key);
  if (!img || filter === 'none') return img;
  const ck = `${key}|${filter}`;
  const hit = processed.get(ck);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  filterPixels(id.data, filter);
  ctx.putImageData(id, 0, 0);
  processed.set(ck, c);
  return c;
}

/** 흑백 / 블루 듀오톤 픽셀 처리 (사진·영상 프레임 공용) */
export function filterPixels(d: Uint8ClampedArray, filter: PhotoFilter) {
  if (filter === 'none') return;
  const contrast = 1.1;
  // 듀오톤: 어두운 쪽 남색(#0B1640) → 밝은 쪽 하늘(#CFE6FF)
  const lo = [11, 22, 64];
  const hi = [214, 232, 255];
  for (let i = 0; i < d.length; i += 4) {
    let l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    l = Math.max(0, Math.min(255, (l - 128) * contrast + 128));
    if (filter === 'gray') {
      d[i] = d[i + 1] = d[i + 2] = l;
    } else {
      const t = l / 255;
      d[i] = lo[0] + (hi[0] - lo[0]) * t;
      d[i + 1] = lo[1] + (hi[1] - lo[1]) * t;
      d[i + 2] = lo[2] + (hi[2] - lo[2]) * t;
    }
  }
}

/** 스티커 흰 테두리 (알파 팽창) */
export function getOutlined(key: string, radius: number): { canvas: Drawable; pad: number } | undefined {
  const img = getImage(key);
  if (!img) return undefined;
  if (radius <= 0) return { canvas: img, pad: 0 };
  // 원본 해상도 기준 반경 (스티커 표시 크기와 무관하게 일정한 비율)
  const r = Math.round(radius);
  const ck = `${key}|outline|${r}`;
  const hit = processed.get(ck);
  if (hit) return { canvas: hit, pad: r };
  const c = document.createElement('canvas');
  c.width = img.naturalWidth + r * 2;
  c.height = img.naturalHeight + r * 2;
  const ctx = c.getContext('2d')!;
  const steps = 24;
  for (let k = 0; k < steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    ctx.drawImage(img, r + Math.cos(a) * r, r + Math.sin(a) * r);
  }
  for (let rr = r - 2; rr > 0; rr -= 3) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.drawImage(img, r + Math.cos(a) * rr, r + Math.sin(a) * rr);
    }
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(img, r, r);
  processed.set(ck, c);
  return { canvas: c, pad: r };
}

/** 모든 키 이미지 로드 대기 */
export async function preloadAll(keys: Iterable<string>) {
  await Promise.all([...new Set(keys)].map((k) => loadImage(k)));
}
