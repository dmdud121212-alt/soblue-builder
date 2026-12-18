// 영상이 있는 장 → MP4 (H.264 + 원본 소리). 모두 브라우저 안에서 처리
// 1순위: WebCodecs VideoEncoder + mp4-muxer, 소리는 원본 AAC 를 그대로 옮김(재인코딩 없음) → 안 되면 AudioEncoder
// 2순위: MediaRecorder (실시간 녹화, 소리는 Web Audio 로 같이 녹음)
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { PhotoEl, Project } from '../core/types';
import { renderSlide, slideImageKeys, type Env } from '../canvas/render';
import { preloadAll, getBlob, resolveUrl } from '../core/assets';
import { fontsSettled } from '../core/fonts';
import { clearMeasureCache } from '../core/text';
import { useSettings } from '../store/persist';
import { clipOf, makeVideo, motionEls, slideMotionLength, type FrameSource } from '../media/clips';

const FPS = 30;

export interface VideoResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
  audio: boolean;
  /** 사용자에게 알릴 점 (소리 빠짐 등) */
  note?: string;
}

// ---------- 공용 ----------
function waitData(v: HTMLVideoElement) {
  if (v.readyState >= 2) return Promise.resolve();
  return new Promise<void>((res) => {
    const t = setTimeout(res, 15000);
    v.addEventListener('loadeddata', () => (clearTimeout(t), res()), { once: true });
    v.load();
  });
}

function seek(v: HTMLVideoElement, t: number) {
  return new Promise<void>((res) => {
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) return res();
    const to = setTimeout(res, 4000);
    v.addEventListener('seeked', () => (clearTimeout(to), res()), { once: true });
    v.currentTime = t;
  });
}

interface Prepared {
  videos: Map<string, HTMLVideoElement>;
  clips: Map<string, { start: number; len: number }>;
  dispose: () => void;
}

/** 내보내기 전용 영상 요소 (편집 화면 재생과 별개) */
async function prepareVideos(els: PhotoEl[]): Promise<Prepared> {
  const videos = new Map<string, HTMLVideoElement>();
  const clips = new Map<string, { start: number; len: number }>();
  for (const el of els) {
    const c = clipOf(el);
    if (!c || c.kind !== 'video' || !el.src) continue;
    const url = await resolveUrl(el.src);
    if (!url) continue;
    const v = makeVideo(url);
    await waitData(v);
    await seek(v, c.start);
    videos.set(el.id, v);
    clips.set(el.id, { start: c.start, len: c.len });
  }
  return {
    videos,
    clips,
    dispose: () => {
      for (const v of videos.values()) {
        v.pause();
        v.removeAttribute('src');
        v.load();
        v.remove();
      }
    },
  };
}

/** PNG 로 저장할 때: 영상 칸은 구간 첫 프레임으로 */
export async function stillFrames(p: Project, index: number): Promise<{ frames?: FrameSource; dispose: () => void }> {
  const els = motionEls(p.slides[index]);
  if (!els.length) return { dispose: () => {} };
  const prep = await prepareVideos(els);
  return { frames: { time: 0, videos: prep.videos }, dispose: prep.dispose };
}

// ---------- 소리 ----------
interface AudioTrack {
  sampleRate: number;
  numberOfChannels: number;
  /** 원본 AAC 를 그대로 옮길 때 */
  raw?: { codec: string; description: Uint8Array; chunks: { data: Uint8Array; ts: number; dur: number }[] };
  /** AudioEncoder 로 새로 만든 것 */
  encoded?: { chunk: EncodedAudioChunk; meta?: EncodedAudioChunkMetadata }[];
}

/** MP4/MOV 의 AAC 소리를 구간만 잘라 그대로 꺼낸다 (메모리 아끼려고 필요한 부분만 읽음) */
/** AAC 설정값(AudioSpecificConfig)에서 샘플레이트·채널 수 읽기 — MOV 머리값은 틀릴 때가 있음 */
export function parseAsc(d: Uint8Array): { sampleRate: number; channels: number } | null {
  const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  let bit = 0;
  const read = (n: number) => {
    let v = 0;
    for (let k = 0; k < n; k++, bit++) v = (v << 1) | ((d[bit >> 3] >> (7 - (bit & 7))) & 1);
    return v >>> 0;
  };
  if (d.length < 2) return null;
  let ot = read(5);
  if (ot === 31) ot = 32 + read(6);
  const fi = read(4);
  const sampleRate = fi === 15 ? read(24) : RATES[fi];
  const ch = read(4);
  if (!sampleRate || !ch) return null;
  return { sampleRate, channels: ch >= 2 ? 2 : 1 };
}

async function extractAac(blob: Blob, start: number, len: number): Promise<AudioTrack | null> {
  // MP4·MOV 만 (첫 상자가 ftyp)
  const head = new Uint8Array(await blob.slice(4, 8).arrayBuffer());
  if (String.fromCharCode(...head) !== 'ftyp') return null;
  const { createFile } = await import('mp4box');
  const file = createFile();
  let info: { audioTracks: { id: number; codec: string; timescale: number; audio?: { sample_rate: number; channel_count: number } }[] } | null = null;
  let failed = false;
  file.onReady = (i) => {
    info = i as unknown as typeof info;
  };
  file.onError = () => {
    failed = true;
  };
  const STEP = 1 << 20;
  let pos = 0;
  while (!info && !failed && pos < blob.size) {
    const ab = (await blob.slice(pos, pos + STEP).arrayBuffer()) as ArrayBuffer & { fileStart: number };
    ab.fileStart = pos;
    const next = file.appendBuffer(ab as never);
    pos = typeof next === 'number' && next > pos ? next : pos + ab.byteLength;
  }
  if (!info) return null;
  const tr = (info as NonNullable<typeof info>).audioTracks?.[0];
  if (!tr || !tr.codec.startsWith('mp4a') || !tr.audio) return null;
  type Esds = { esd: { findDescriptor(t: number): { findDescriptor(t: number): { data: Uint8Array } | undefined } | undefined } };
  type Entry = { esds?: Esds; wave?: { esds?: Esds; boxes?: { type: string }[] }; boxes?: { type: string }[] };
  const trak = file.getTrackById(tr.id) as unknown as {
    mdia: { minf: { stbl: { stsd: { entries: Entry[] } } } };
    samples: { cts: number; duration: number; offset: number; size: number }[];
  };
  // 아이폰 MOV 는 esds 가 'wave' 상자 안에 들어 있음
  const entry = trak.mdia.minf.stbl.stsd.entries[0];
  const esds =
    entry?.esds ??
    entry?.wave?.esds ??
    (entry?.wave?.boxes?.find((b) => b.type === 'esds') as Esds | undefined) ??
    (entry?.boxes?.find((b) => b.type === 'esds') as Esds | undefined);
  const dsi = esds?.esd.findDescriptor(4)?.findDescriptor(5)?.data;
  if (!dsi || !trak.samples?.length) return null;
  const asc = parseAsc(dsi);
  const ts = tr.timescale;
  const want = trak.samples.filter((s) => s.cts / ts >= start - 0.001 && s.cts / ts < start + len);
  if (!want.length) return null;
  // 붙어 있는 샘플끼리 묶어서 한 번에 읽기
  const chunks: { data: Uint8Array; ts: number; dur: number }[] = [];
  let i = 0;
  while (i < want.length) {
    let j = i;
    while (j + 1 < want.length && want[j + 1].offset === want[j].offset + want[j].size && want[j + 1].offset - want[i].offset < 8 << 20) j++;
    const from = want[i].offset;
    const buf = new Uint8Array(await blob.slice(from, want[j].offset + want[j].size).arrayBuffer());
    for (let k = i; k <= j; k++) {
      const s = want[k];
      chunks.push({ data: buf.subarray(s.offset - from, s.offset - from + s.size), ts: (s.cts / ts - start) * 1e6, dur: (s.duration / ts) * 1e6 });
    }
    i = j + 1;
  }
  return {
    sampleRate: asc?.sampleRate ?? tr.audio.sample_rate,
    numberOfChannels: asc?.channels ?? Math.min(2, tr.audio.channel_count),
    raw: { codec: tr.codec, description: dsi, chunks },
  };
}

/** 원본이 AAC 가 아닐 때: 소리를 풀어서 AudioEncoder 로 AAC 재인코딩 */
async function encodeAac(blob: Blob, start: number, len: number): Promise<AudioTrack | null> {
  if (typeof AudioEncoder === 'undefined' || blob.size > 250 * 1024 * 1024) return null;
  const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
  const sr = buf.sampleRate;
  const ch = Math.min(2, buf.numberOfChannels);
  const config: AudioEncoderConfig = { codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: ch, bitrate: 160000 };
  if (!(await AudioEncoder.isConfigSupported(config)).supported) return null;
  const out: { chunk: EncodedAudioChunk; meta?: EncodedAudioChunkMetadata }[] = [];
  const enc = new AudioEncoder({ output: (chunk, meta) => out.push({ chunk, meta }), error: () => {} });
  enc.configure(config);
  const from = Math.floor(start * sr), to = Math.min(buf.length, Math.floor((start + len) * sr));
  const N = 4096;
  for (let f = from; f < to; f += N) {
    const n = Math.min(N, to - f);
    const data = new Float32Array(n * ch);
    for (let c = 0; c < ch; c++) data.set(buf.getChannelData(c).subarray(f, f + n), c * n);
    const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: ch, timestamp: ((f - from) / sr) * 1e6, data });
    enc.encode(ad);
    ad.close();
  }
  await enc.flush();
  enc.close();
  return out.length ? { sampleRate: sr, numberOfChannels: ch, encoded: out } : null;
}

async function slideAudio(els: PhotoEl[], prep: Prepared, D: number): Promise<{ track: AudioTrack | null; wanted: boolean }> {
  // 소리를 켠 영상 중 가장 긴 구간의 소리
  const cands = els.filter((e) => !e.muted && prep.clips.has(e.id)).sort((a, b) => prep.clips.get(b.id)!.len - prep.clips.get(a.id)!.len);
  const el = cands[0];
  if (!el?.src) return { track: null, wanted: false };
  const blob = await getBlob(el.src);
  if (!blob) return { track: null, wanted: true };
  const c = prep.clips.get(el.id)!;
  const len = Math.min(c.len, D);
  try {
    const t = await extractAac(blob, c.start, len);
    if (t) return { track: t, wanted: true };
  } catch {
    /* 다음 방법 */
  }
  try {
    return { track: await encodeAac(blob, c.start, len), wanted: true };
  } catch {
    return { track: null, wanted: true };
  }
}

// ---------- 영상 인코더 고르기 ----------
async function pickAvc(width: number, height: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640032']) {
    const cfg: VideoEncoderConfig = { codec, width, height, bitrate: 8_000_000, framerate: FPS, avc: { format: 'avc' } };
    try {
      if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg;
    } catch {
      /* 다음 */
    }
  }
  return null;
}

/** 소리까지 녹화할 때 고를 형식 — 인스타가 받는 H.264+AAC 우선 */
function withAudioType(type: string) {
  if (type.startsWith('video/mp4'))
    for (const t of ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs=avc1,mp4a.40.2'])
      if (MediaRecorder.isTypeSupported(t)) return t;
  if (type.startsWith('video/webm')) return 'video/webm';
  return type.replace(/;codecs=.*/, '');
}

function recorderType() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}

// ---------- 시간 진행 ----------
/**
 * 영상이 있으면 실제로 재생하면서(프레임 콜백) 한 프레임씩 그린다. 화면을 켜 둔 채로 기다려야 함.
 * GIF 만 있으면 재생 없이 바로 계산.
 */
async function drive(
  prep: Prepared,
  D: number,
  realtimeForGif: boolean,
  frame: (t: number) => Promise<void> | void,
  onProgress?: (f: number) => void,
) {
  const ids = [...prep.clips.keys()];
  if (!ids.length) {
    if (!realtimeForGif) {
      const n = Math.max(1, Math.round(D * FPS));
      for (let k = 0; k < n; k++) {
        await frame(k / FPS);
        if (k % 15 === 0) onProgress?.(k / n);
      }
      return;
    }
    const t0 = performance.now();
    await new Promise<void>((res) => {
      const step = async () => {
        const t = (performance.now() - t0) / 1000;
        if (t >= D) return res();
        await frame(t);
        onProgress?.(t / D);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    return;
  }
  // 가장 긴 영상이 시계 역할
  const primaryId = ids.sort((a, b) => prep.clips.get(b)!.len - prep.clips.get(a)!.len)[0];
  const pv = prep.videos.get(primaryId)!;
  const pc = prep.clips.get(primaryId)!;
  for (const id of ids) await seek(prep.videos.get(id)!, prep.clips.get(id)!.start);
  let last = -1;
  let busy = false;
  await new Promise<void>((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      for (const v of prep.videos.values()) v.pause();
      resolve();
    };
    const onTime = async (mediaTime: number) => {
      if (finished || busy) return;
      const t = mediaTime - pc.start;
      if (t >= D - 0.5 / FPS || pv.ended) return finish();
      if (t <= last) return;
      // 짧은 영상은 구간 반복
      for (const id of ids) {
        if (id === primaryId) continue;
        const v = prep.videos.get(id)!, c = prep.clips.get(id)!;
        if (v.currentTime >= c.start + c.len || v.ended) {
          v.currentTime = c.start;
          void v.play().catch(() => {});
        }
      }
      busy = true;
      last = t;
      await frame(t);
      busy = false;
      onProgress?.(t / D);
    };
    const rvfc = (pv as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { mediaTime: number }) => void) => number }).requestVideoFrameCallback;
    if (rvfc) {
      const loop = (_n: number, m: { mediaTime: number }) => {
        void onTime(m.mediaTime);
        if (!finished) rvfc.call(pv, loop);
      };
      rvfc.call(pv, loop);
    } else {
      const loop = () => {
        void onTime(pv.currentTime);
        if (!finished) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    pv.addEventListener('ended', finish, { once: true });
    // 화면을 잠깐 껐다 켜면 다시 재생
    const keep = setInterval(() => {
      if (finished) return clearInterval(keep);
      for (const v of prep.videos.values()) if (v.paused && !v.ended) void v.play().catch(() => {});
    }, 500);
    for (const v of prep.videos.values()) void v.play().catch(() => {});
  });
}

// ---------- 본체 ----------
export async function slideVideo(p: Project, index: number, onProgress?: (f: number) => void): Promise<VideoResult> {
  const slide = p.slides[index];
  const D = slideMotionLength(slide);
  if (!D) throw new Error('이 장에는 영상이나 움직이는 GIF 가 없어요');
  const W = p.width, H = p.height;
  const els = motionEls(slide);
  await preloadAll(slideImageKeys(slide));
  const prep = await prepareVideos(els);
  const frames: FrameSource = { time: 0, videos: prep.videos };
  const env: Env = { fields: p.fields, page: index + 1, total: p.slides.length, account: useSettings.getState().account, editing: false, frames };
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const draw = (t: number) => {
    frames.time = t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    renderSlide(ctx, slide, env, W, H);
  };
  // 폰트 조각을 먼저 받아 두기
  draw(0);
  await fontsSettled();
  clearMeasureCache();
  draw(0);

  try {
    const avc = await pickAvc(W, H);
    if (avc) return await viaWebCodecs(avc, els, prep, D, draw, canvas, onProgress);
    const type = recorderType();
    if (type) return (await viaRecorder(type, els, prep, D, draw, canvas, onProgress))!;
    throw new Error('이 브라우저는 영상 저장을 지원하지 않아요. 크롬이나 사파리 최신 버전에서 해 주세요');
  } finally {
    prep.dispose();
  }
}

async function viaWebCodecs(
  cfg: VideoEncoderConfig,
  els: PhotoEl[],
  prep: Prepared,
  D: number,
  draw: (t: number) => void,
  canvas: HTMLCanvasElement,
  onProgress?: (f: number) => void,
): Promise<VideoResult> {
  const { track, wanted } = await slideAudio(els, prep, D);
  if (wanted && !track) {
    // 원본 소리를 못 꺼냈으면, 소리까지 같이 녹화되는 방식으로 (아이폰 사파리 등)
    const rt = recorderType();
    if (rt?.startsWith('video/mp4')) {
      const r = await viaRecorder(rt, els, prep, D, draw, canvas, onProgress, true);
      if (r) return r;
    }
  }
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: canvas.width, height: canvas.height, frameRate: FPS },
    ...(track ? { audio: { codec: 'aac' as const, sampleRate: track.sampleRate, numberOfChannels: track.numberOfChannels } } : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  if (track?.raw) {
    const { codec, description, chunks } = track.raw;
    chunks.forEach((c, i) =>
      muxer.addAudioChunkRaw(c.data, 'key', c.ts, c.dur, i === 0 ? { decoderConfig: { codec, sampleRate: track.sampleRate, numberOfChannels: track.numberOfChannels, description } } : undefined),
    );
  } else if (track?.encoded) {
    for (const e of track.encoded) muxer.addAudioChunk(e.chunk, e.meta);
  }

  let error: Error | null = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (error = e as Error),
  });
  enc.configure(cfg);
  let n = 0;
  let lastKey = -Infinity;
  await drive(prep, D, false, async (t) => {
    if (error) throw error;
    draw(t);
    const vf = new VideoFrame(canvas, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / FPS) });
    const key = t - lastKey >= 2;
    if (key) lastKey = t;
    enc.encode(vf, { keyFrame: key });
    vf.close();
    n++;
    // 밀리면 잠깐 기다리기 (GIF 처럼 실시간이 아닐 때)
    while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
  }, onProgress);
  await enc.flush();
  enc.close();
  if (error) throw error;
  if (!n) throw new Error('영상 프레임을 만들지 못했어요');
  muxer.finalize();
  return {
    blob: new Blob([target.buffer], { type: 'video/mp4' }),
    ext: 'mp4',
    audio: !!track,
    note: wanted && !track ? '이 영상의 소리는 넣지 못했어요 (소리 없이 저장)' : undefined,
  };
}

// ---------- 녹화 방식일 때 소리 ----------
let sharedCtx: AudioContext | null = null;
/** 아이폰은 손으로 누를 때 깨운 AudioContext 만 소리를 낸다 → 첫 터치 때 미리 깨워 둔다 */
export function audioCtx(): AudioContext | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') sharedCtx = new AC();
  if (sharedCtx.state !== 'running') void sharedCtx.resume().catch(() => {});
  return sharedCtx;
}
if (typeof window !== 'undefined') {
  const wake = () => {
    const c = audioCtx();
    if (c) {
      // 아주 짧은 무음을 한 번 틀어야 iOS 에서 완전히 풀림
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, 22050);
      src.connect(c.destination);
      src.start();
    }
  };
  window.addEventListener('pointerdown', wake, { capture: true, passive: true });
  window.addEventListener('touchend', wake, { capture: true, passive: true });
}

async function recorderAudio(els: PhotoEl[], prep: Prepared, D: number) {
  const el = els.filter((e) => !e.muted && prep.clips.has(e.id)).sort((a, b) => prep.clips.get(b.id)!.len - prep.clips.get(a.id)!.len)[0];
  if (!el?.src) return { wanted: false as const };
  try {
    const ctx = audioCtx();
    const blob = await getBlob(el.src);
    if (!ctx || !blob || blob.size > 300 * 1024 * 1024 || typeof ctx.createMediaStreamDestination !== 'function') return { wanted: true as const };
    const buf = await new Promise<AudioBuffer>((res, rej) => {
      void blob.arrayBuffer().then((ab) => ctx.decodeAudioData(ab, res, rej));
    });
    const dest = ctx.createMediaStreamDestination();
    const c = prep.clips.get(el.id)!;
    let node: AudioBufferSourceNode | null = null;
    return {
      wanted: true as const,
      track: dest.stream.getAudioTracks()[0],
      start: () => {
        node = ctx.createBufferSource();
        node.buffer = buf;
        node.connect(dest);
        node.start(0, c.start, Math.min(c.len, D));
      },
      stop: () => {
        try {
          node?.stop();
        } catch {
          /* 이미 멈춤 */
        }
        node?.disconnect();
      },
    };
  } catch {
    return { wanted: true as const };
  }
}

async function viaRecorder(
  type: string,
  els: PhotoEl[],
  prep: Prepared,
  D: number,
  draw: (t: number) => void,
  canvas: HTMLCanvasElement,
  onProgress?: (f: number) => void,
  needAudio = false,
): Promise<VideoResult | null> {
  const au = await recorderAudio(els, prep, D);
  if (needAudio && !('track' in au && au.track)) return null;
  const stream = canvas.captureStream(FPS);
  if ('track' in au && au.track) stream.addTrack(au.track);
  const hasAudio = 'track' in au && !!au.track;
  const mime = hasAudio ? withAudioType(type) : type;
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start(1000);
  let begun = false;
  await drive(
    prep,
    D,
    true,
    (t) => {
      if (!begun && 'start' in au && au.start) {
        begun = true;
        au.start();
      }
      draw(t);
    },
    onProgress,
  );
  if ('stop' in au && au.stop) au.stop();
  rec.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  const mp4 = type.startsWith('video/mp4');
  return {
    blob: new Blob(parts, { type: mp4 ? 'video/mp4' : 'video/webm' }),
    ext: mp4 ? 'mp4' : 'webm',
    audio: hasAudio,
    note: !mp4
      ? '이 브라우저는 MP4 를 못 만들어서 WebM 으로 저장했어요. 인스타에 올리려면 크롬·사파리 최신 버전을 써 주세요'
      : au.wanted && !hasAudio
        ? '이 브라우저에서는 소리 없이 저장돼요'
        : undefined,
  };
}
