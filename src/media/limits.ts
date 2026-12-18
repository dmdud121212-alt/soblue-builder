// 영상 길이 규칙 — 게시물에 쓰는 영상은 최대 3분
export const MAX_CLIP_SEC = 180;
/** 움직이는 GIF 만 있는 장은 최소 이만큼 반복해서 영상으로 만든다 */
export const MIN_GIF_SLIDE_SEC = 3;

/** 영상에서 실제로 쓰는 구간 (시작은 영상 안으로, 길이는 3분 이하) */
export function clipRange(duration: number, trimStart = 0) {
  const d = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const start = Math.max(0, Math.min(trimStart || 0, Math.max(0, d - 0.5)));
  const len = Math.max(0, Math.min(MAX_CLIP_SEC, d - start));
  return { start, len };
}

/** 한 장의 영상 길이: 영상 구간 중 가장 긴 것, 없으면 GIF 길이(최소 3초), 최대 3분 */
export function slideDuration(clips: { kind: 'video' | 'gif'; len: number }[]) {
  const videos = clips.filter((c) => c.kind === 'video').map((c) => c.len);
  if (videos.length) return Math.min(MAX_CLIP_SEC, Math.max(...videos));
  const gifs = clips.map((c) => c.len);
  if (!gifs.length) return 0;
  return Math.min(MAX_CLIP_SEC, Math.max(MIN_GIF_SLIDE_SEC, ...gifs));
}

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
