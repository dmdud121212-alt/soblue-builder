import JSZip from 'jszip';
import type { Project } from '../core/types';
import { renderSlide, slideImageKeys, type Env } from '../canvas/render';
import { preloadAll } from '../core/assets';
import { fontsSettled } from '../core/fonts';
import { clearMeasureCache } from '../core/text';
import { slideFileName } from './png';
import { useSettings } from '../store/persist';

export function projectTitle(p: Project) {
  return (p.fields['작품명'] || '').trim() || p.title;
}

export async function renderSlideCanvas(p: Project, index: number, ratio = 1): Promise<HTMLCanvasElement> {
  const slide = p.slides[index];
  await preloadAll(slideImageKeys(slide));
  const env: Env = { fields: p.fields, page: index + 1, total: p.slides.length, account: useSettings.getState().account, editing: false };
  const c = document.createElement('canvas');
  c.width = Math.round(p.width * ratio);
  c.height = Math.round(p.height * ratio);
  const ctx = c.getContext('2d')!;
  const draw = () => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, p.width, p.height);
    renderSlide(ctx, slide, env, p.width, p.height);
  };
  draw(); // 1차: 필요한 폰트 조각 요청
  await fontsSettled();
  clearMeasureCache();
  draw();
  return c;
}

const toBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('이미지 생성 실패'))), type, q));

export async function slidePng(p: Project, index: number, ratio = 1) {
  return toBlob(await renderSlideCanvas(p, index, ratio));
}

export async function allPngFiles(p: Project, ratio = 1, onProgress?: (n: number) => void): Promise<File[]> {
  const out: File[] = [];
  for (let i = 0; i < p.slides.length; i++) {
    const b = await slidePng(p, i, ratio);
    out.push(new File([b], slideFileName(projectTitle(p), i), { type: 'image/png' }));
    onProgress?.(i + 1);
  }
  return out;
}

export async function zipAll(p: Project, ratio = 1, onProgress?: (n: number) => void) {
  const zip = new JSZip();
  for (const f of await allPngFiles(p, ratio, onProgress)) zip.file(f.name, f);
  return zip.generateAsync({ type: 'blob' });
}

type Downloads = { save: (o: { filename: string; data: Blob }) => Promise<unknown> };
let dl: Promise<Downloads | null> | null = null;
function claudeDownloads(): Promise<Downloads | null> {
  const c = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  if (!dl) dl = Promise.race([c.use('downloads') as Promise<Downloads | null>, new Promise<null>((r) => setTimeout(() => r(null), 8000))]).catch(() => null);
  return dl;
}
if (typeof window !== 'undefined') setTimeout(() => void claudeDownloads(), 0);

/** 파일 저장 — Claude 페이지에서는 downloads 기능, 그 외에는 브라우저 다운로드 */
export async function download(blob: Blob, name: string) {
  const d = await claudeDownloads();
  if (d) {
    await d.save({ filename: name, data: blob });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** 폰: 공유 시트(사진 저장·인스타) / 미지원: ZIP 다운로드 */
export async function shareOrZip(p: Project, ratio = 1, onProgress?: (n: number) => void): Promise<'shared' | 'zip' | 'cancel'> {
  const files = await allPngFiles(p, ratio, onProgress);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare && nav.share && nav.canShare({ files }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await nav.share({ files, title: projectTitle(p) });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancel';
    }
  }
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f);
  await download(await zip.generateAsync({ type: 'blob' }), `${projectTitle(p).replace(/[\\/:*?"<>|\s]+/g, '_')}.zip`);
  return 'zip';
}

export async function thumbnail(p: Project) {
  const c = await renderSlideCanvas(p, 0, 0.22);
  return c.toDataURL('image/jpeg', 0.72);
}
