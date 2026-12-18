import React from 'react';
import ReactDOM from 'react-dom/client';
import './core/fonts';
import './ui/styles.css';
import App from './ui/App';
import { loadSettings, setThumbMaker, startAutosave } from './store/persist';
import { thumbnail, slidePng, zipAll, slideFile } from './export/export';
import { useProject } from './store/project';
import { pngSize } from './export/png';
import { EL_DEFS, drawElement, type Env } from './canvas/render';
import * as F from './canvas/factory';
import { fontsSettled } from './core/fonts';
import { loadImage } from './core/assets';
import type { El } from './core/types';

void loadSettings();
setThumbMaker(thumbnail);
startAutosave();

// e2e 테스트용 훅 (추출 해상도 확인)
(window as unknown as Record<string, unknown>).__soblue = {
  async exportSlide(i: number, ratio = 1) {
    const p = useProject.getState().project!;
    const b = await slidePng(p, i, ratio);
    return pngSize(new Uint8Array(await b.arrayBuffer()));
  },
  async slideDataUrl(i: number, ratio = 1) {
    const p = useProject.getState().project!;
    const b = await slidePng(p, i, ratio);
    return await new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.readAsDataURL(b);
    });
  },
  /** 예시 이미지용: 요소 하나를 그려 data URL 로 */
  async elementDataUrl(kind: string, props: Record<string, unknown>, pad = 30) {
    const mk = (F as unknown as Record<string, (p: unknown) => El>)[kind];
    const el = mk(props);
    const env: Env = { fields: { 작품명: '작품명' }, page: 1, total: 5, account: 'SOBLUE', editing: false };
    const draw = () => {
      const m = EL_DEFS[el.type].measure(el, env);
      el.x = pad; el.y = pad; el.rotation = 0;
      const c = document.createElement('canvas');
      c.width = Math.ceil(m.w + pad * 2); c.height = Math.ceil(m.h + pad * 2);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#F5F4EF'; ctx.fillRect(0, 0, c.width, c.height);
      drawElement(ctx, el, env);
      return c;
    };
    draw();
    if ('src' in el && typeof el.src === 'string') await loadImage(el.src);
    await fontsSettled();
    await new Promise((r) => setTimeout(r, 300));
    await fontsSettled();
    return draw().toDataURL('image/png');
  },
  /** 장 하나를 실제 저장 파일로 (영상 장은 MP4) */
  async slideFileUrl(i: number) {
    const p = useProject.getState().project!;
    const f = await slideFile(p, i, 1);
    const url = await new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.readAsDataURL(f);
    });
    return { name: f.name, type: f.type, size: f.size, url };
  },
  async zipCount(ratio = 1) {
    const JSZip = (await import('jszip')).default;
    const p = useProject.getState().project!;
    const z = await JSZip.loadAsync(await zipAll(p, ratio));
    const names = Object.keys(z.files);
    const sizes = [];
    for (const n of names) sizes.push(pngSize(await z.files[n].async('uint8array')));
    return { names, sizes };
  },
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
