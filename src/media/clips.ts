// 영상 · 움직이는 GIF: 불러오기, 편집 화면 재생, 프레임 꺼내기 (모두 브라우저 안에서 처리)
import { parseGIF, decompressFrames } from 'gifuct-js';
import { getAssetMeta, resolveUrl, saveUpload, filterPixels, type Asset } from '../core/assets';
import { bumpRevision } from '../core/revision';
import type { PhotoEl, PhotoFilter, Slide } from '../core/types';
import { MAX_CLIP_SEC, clipRange, slideDuration } from './limits';

export type Frame = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement;

export const isVideoFile = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
export const isGifFile = (f: File) => f.type === 'image/gif' || /\.gif$/i.test(f.name);

export function frameSize(f: Frame) {
  if (f instanceof HTMLVideoElement) return { w: f.videoWidth, h: f.videoHeight };
  if (f instanceof HTMLImageElement) return { w: f.naturalWidth, h: f.naturalHeight };
  return { w: f.width, h: f.height };
}

// ---------- 불러오기 ----------
function videoMeta(url: string): Promise<{ w: number; h: number; d: number }> {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    const done = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) res({ w: v.videoWidth, h: v.videoHeight, d: v.duration });
      else {
        // 길이 정보가 없는 영상(일부 webm): 끝으로 이동해 길이 확인
        v.currentTime = 1e7;
        v.ontimeupdate = () => {
          v.ontimeupdate = null;
          res({ w: v.videoWidth, h: v.videoHeight, d: v.duration || v.currentTime });
        };
      }
    };
    v.onloadedmetadata = done;
    v.onerror = () => rej(new Error('이 영상은 열 수 없어요'));
    setTimeout(() => rej(new Error('영상 정보를 읽지 못했어요')), 20000);
    v.src = url;
  });
}

export interface Imported {
  asset: Asset;
  /** 3분보다 길어서 앞 3분만 쓰게 됐는지 */
  trimmed: boolean;
}

export async function importVideo(file: File): Promise<Imported> {
  const url = URL.createObjectURL(file);
  try {
    const m = await videoMeta(url);
    if (!m.w || !m.h) throw new Error('이 영상은 열 수 없어요 (MP4·MOV 로 올려 주세요)');
    const asset = await saveUpload(file, '사진', file.name, { w: m.w, h: m.h, kind: 'video', duration: m.d });
    return { asset, trimmed: m.d > MAX_CLIP_SEC + 0.05 };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function importGif(file: File): Promise<Imported> {
  const g = await decodeGif(file);
  if (g.frames.length < 2) {
    // 움직이지 않는 GIF 는 그냥 사진
    return { asset: await saveUpload(file, '사진', file.name), trimmed: false };
  }
  const asset = await saveUpload(file, '사진', file.name, { w: g.w, h: g.h, kind: 'gif', duration: g.total });
  gifs.set(asset.key, g);
  return { asset, trimmed: g.total > MAX_CLIP_SEC };
}

// ---------- GIF ----------
interface Gif {
  w: number;
  h: number;
  frames: HTMLCanvasElement[];
  /** 각 프레임 끝 시각(초, 누적) */
  ends: number[];
  total: number;
}
const gifs = new Map<string, Gif>();
const gifLoading = new Set<string>();
const MAX_GIF_SIDE = 900;
const MAX_GIF_FRAMES = 900;

async function decodeGif(blob: Blob): Promise<Gif> {
  const gif = parseGIF(await blob.arrayBuffer());
  const raw = decompressFrames(gif, true).slice(0, MAX_GIF_FRAMES);
  const W = gif.lsd.width, H = gif.lsd.height;
  const s = Math.min(1, MAX_GIF_SIDE / Math.max(W, H));
  const comp = document.createElement('canvas');
  comp.width = W;
  comp.height = H;
  const cx = comp.getContext('2d')!;
  const patch = document.createElement('canvas');
  const px = patch.getContext('2d')!;
  const frames: HTMLCanvasElement[] = [];
  const ends: number[] = [];
  let t = 0;
  let prev: ImageData | null = null;
  for (const f of raw) {
    const { width, height, top, left } = f.dims;
    if (f.disposalType === 3) prev = cx.getImageData(0, 0, W, H);
    patch.width = width;
    patch.height = height;
    px.putImageData(new ImageData(new Uint8ClampedArray(f.patch), width, height), 0, 0);
    cx.drawImage(patch, left, top);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(W * s));
    out.height = Math.max(1, Math.round(H * s));
    out.getContext('2d')!.drawImage(comp, 0, 0, out.width, out.height);
    frames.push(out);
    t += (f.delay && f.delay >= 20 ? f.delay : 100) / 1000;
    ends.push(t);
    if (f.disposalType === 2) cx.clearRect(left, top, width, height);
    else if (f.disposalType === 3 && prev) cx.putImageData(prev, 0, 0);
  }
  return { w: W, h: H, frames, ends, total: t || 0.1 };
}

function getGif(key: string): Gif | undefined {
  const g = gifs.get(key);
  if (g || gifLoading.has(key)) return g;
  gifLoading.add(key);
  void resolveUrl(key)
    .then((u) => (u ? fetch(u).then((r) => r.blob()) : undefined))
    .then((b) => (b ? decodeGif(b) : undefined))
    .then((d) => {
      if (d) {
        gifs.set(key, d);
        bumpRevision();
      }
    });
  return undefined;
}

function gifIndexAt(g: Gif, t: number) {
  const tt = ((t % g.total) + g.total) % g.total;
  let lo = 0, hi = g.ends.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (g.ends[mid] > tt) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// ---------- 편집 화면용 영상 (소리 끔, 구간 반복 재생) ----------
const live = new Map<string, HTMLVideoElement>();
let shelf: HTMLDivElement | null = null;

/** iOS 사파리는 문서에 붙어 있는 영상이라야 캔버스에 안정적으로 그려져서, 보이지 않는 선반에 둔다 */
function videoShelf() {
  if (!shelf) {
    shelf = document.createElement('div');
    shelf.setAttribute('aria-hidden', 'true');
    shelf.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1';
    document.body.appendChild(shelf);
  }
  return shelf;
}

export function makeVideo(url: string) {
  const v = document.createElement('video');
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  v.src = url;
  v.style.cssText = 'width:2px;height:2px';
  videoShelf().appendChild(v);
  return v;
}

function liveVideo(key: string): HTMLVideoElement | undefined {
  let v = live.get(key);
  if (!v) {
    v = document.createElement('video'); // 자리 표시 (URL 준비 전 중복 생성 방지)
    live.set(key, v);
    void resolveUrl(key).then((u) => {
      if (!u) return;
      const el = makeVideo(u);
      el.addEventListener('loadeddata', () => bumpRevision());
      live.set(key, el);
      bumpRevision();
    });
    return undefined;
  }
  return v.src ? v : undefined;
}

/** 편집 화면: 영상 구간 안에서 반복 재생 (매 프레임 호출) */
function keepPlaying(v: HTMLVideoElement, start: number, len: number) {
  if (v.readyState < 1) return;
  if (len > 0 && (v.currentTime < start - 0.25 || v.currentTime >= start + len || v.ended)) {
    v.currentTime = start;
  }
  if (v.paused) void v.play().catch(() => {});
}

/** 다른 장으로 가면 재생 멈춤 */
export function pauseAllExcept(keys: Set<string>) {
  for (const [k, v] of live) if (!keys.has(k) && v.src && !v.paused) v.pause();
}

// ---------- 공용 ----------
export type MediaKind = 'image' | 'video' | 'gif';
export function mediaKind(key: string | undefined): MediaKind {
  return (getAssetMeta(key)?.kind as MediaKind | undefined) ?? 'image';
}

export function clipOf(el: PhotoEl) {
  const m = getAssetMeta(el.src);
  if (!m || (m.kind !== 'video' && m.kind !== 'gif')) return null;
  if (m.kind === 'gif') return { kind: 'gif' as const, start: 0, len: Math.min(MAX_CLIP_SEC, m.duration ?? 0), duration: m.duration ?? 0 };
  return { kind: 'video' as const, ...clipRange(m.duration ?? 0, el.trimStart), duration: m.duration ?? 0 };
}

export function motionEls(slide: Slide) {
  return slide.elements.filter((e) => e.type === 'photo' && (e as PhotoEl).src && clipOf(e as PhotoEl)) as PhotoEl[];
}

/** 영상·GIF 가 있으면 그 장의 영상 길이(초), 없으면 0 */
export function slideMotionLength(slide: Slide) {
  const clips = motionEls(slide).map((e) => clipOf(e)!);
  return slideDuration(clips.map((c) => ({ kind: c.kind, len: c.len })));
}

export function slideHasMotion(slide: Slide) {
  return motionEls(slide).length > 0;
}

/** 내보내기에서 쓰는 영상 프레임 공급자 (요소 id → 그 시각에 맞춰 둔 video) */
export interface FrameSource {
  time: number;
  videos: Map<string, HTMLVideoElement>;
}

/**
 * 사진 칸에 그릴 프레임. 영상은 편집 화면에서 재생 중인 것, 내보내기 땐 맞춰 둔 것.
 * GIF 는 시각에 맞는 프레임.
 */
export function mediaFrame(el: PhotoEl, src?: FrameSource, play = true): Frame | undefined {
  const c = clipOf(el);
  if (!c || !el.src) return undefined;
  if (c.kind === 'gif') {
    const g = getGif(el.src);
    if (!g) return undefined;
    const t = src ? src.time : performance.now() / 1000;
    return g.frames[gifIndexAt(g, Math.min(t, c.len || g.total))];
  }
  if (src) {
    const v = src.videos.get(el.id);
    return v && v.readyState >= 2 ? v : undefined;
  }
  const v = liveVideo(el.src);
  if (!v) return undefined;
  if (play) keepPlaying(v, c.start, c.len);
  else if (v.readyState >= 1 && v.readyState < 2 && v.paused) v.currentTime = c.start;
  return v.readyState >= 2 ? v : undefined;
}

// ---------- 프레임 필터 (흑백·듀오톤) ----------
const filterCanvases = new Map<string, HTMLCanvasElement>();
const gifFiltered = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/** 움직이는 프레임에 필터 적용. maxSide 로 줄여서 처리 (편집 화면은 작게, 내보내기는 크게) */
export function filteredFrame(id: string, f: Frame, filter: PhotoFilter, maxSide: number): Frame {
  if (filter === 'none') return f;
  if (f instanceof HTMLCanvasElement && !(f.dataset.filtered)) {
    // GIF 프레임: 프레임마다 한 번만 처리해서 보관
    let m = gifFiltered.get(f);
    if (!m) gifFiltered.set(f, (m = new Map()));
    const hit = m.get(filter);
    if (hit) return hit;
    const c = applyFilter(document.createElement('canvas'), f, filter, f.width, f.height);
    c.dataset.filtered = '1';
    m.set(filter, c);
    return c;
  }
  const { w, h } = frameSize(f);
  const s = Math.min(1, maxSide / Math.max(w, h));
  let c = filterCanvases.get(id);
  if (!c) filterCanvases.set(id, (c = document.createElement('canvas')));
  return applyFilter(c, f, filter, Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
}

function applyFilter(c: HTMLCanvasElement, f: Frame, filter: PhotoFilter, w: number, h: number) {
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(f, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h);
  filterPixels(id.data, filter);
  ctx.putImageData(id, 0, 0);
  return c;
}
