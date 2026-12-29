import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import type { Slide, TextFxEl } from '../core/types';
import { renderSlide, drawElement, EL_DEFS, slideImageKeys, type Env } from '../canvas/render';
import { useRevision } from '../core/revision';
import { BUBBLES, buildBubble, type BubbleDef } from '../bubbles';
import { assetUrlSync, LOGO_FACE, preloadAll } from '../core/assets';
import { PALETTE } from '../core/tokens';
import { makeTextFx } from '../canvas/factory';

// ---------- toast ----------
export const useToast = create<{ msg: string | null; at: number }>(() => ({ msg: null, at: 0 }));
export function toast(msg: string) {
  useToast.setState({ msg, at: Date.now() });
  setTimeout(() => {
    if (Date.now() - useToast.getState().at >= 2400) useToast.setState({ msg: null });
  }, 2500);
}
export function Toast() {
  const msg = useToast((s) => s.msg);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

// ---------- 슬라이드 썸네일 (캔버스) ----------
export function SlideThumb({ slide, env, width, canvasH = 1350 }: { slide: Slide; env: Env; width: number; canvasH?: number }) {
  const height = (width * canvasH) / 1080;
  const ref = useRef<HTMLCanvasElement>(null);
  const rev = useRevision((s) => s.rev);
  useEffect(() => {
    void preloadAll(slideImageKeys(slide));
  }, [slide]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d')!;
    const s = (width / 1080) * dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    renderSlide(ctx, slide, { ...env, still: true }, 1080, canvasH);
  }, [slide, env, width, height, canvasH, rev]);
  return <canvas ref={ref} style={{ width, height }} aria-label={`${slide.name} 미리보기`} />;
}

// ---------- 말풍선 아이콘 (실제 path 생성 함수 사용) ----------
export function BubbleIcon({ def, w = 52, h = 36 }: { def: BubbleDef; w?: number; h?: number }) {
  const parts = useMemo(() => {
    const W = 100, H = 70;
    const iw = def.id === 'speech' || def.id === 'box' ? 88 : 96;
    const ih = def.id === 'speech' || def.id === 'box' ? 54 : 66;
    const tail = def.id === 'speech' ? { x: 20, y: 66 } : def.id === 'flashback' ? { x: 4, y: 68 } : null;
    return { parts: buildBubble(def.id, iw, ih, { tail, rough: 0.2, seed: 7, sw: 3 }), W, H, dx: (W - iw) / 2, dy: (H - ih) / 2 - (tail ? 4 : 0) };
  }, [def]);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${parts.W} ${parts.H}`} aria-hidden="true" style={{ overflow: 'visible' }}>
      <g transform={`translate(${parts.dx} ${parts.dy})`}>
        {parts.parts.map((p, i) => (
          <path
            key={i}
            d={p.d}
            fill={p.fill === 'paper' ? '#fff' : p.fill === 'ink' ? '#111' : 'none'}
            stroke={p.stroke || p.glow ? '#111' : 'none'}
            strokeWidth={p.glow ? 6 : 3 * (p.width ?? 1)}
            strokeDasharray={p.dash ? p.dash.map((v) => Math.max(0.1, v * 3)).join(' ') : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {def.id === 'murmur' && (
          <text x="48" y="40" textAnchor="middle" fontFamily="Nanum Pen Script" fontSize="30" fill="#111">
            어쩌구
          </text>
        )}
      </g>
    </svg>
  );
}

export function BubbleGrid({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  return (
    <div className="bubble-grid">
      {BUBBLES.map((b) => (
        <button key={b.id} className={value === b.id ? 'on' : ''} onClick={() => onPick(b.id)} aria-pressed={value === b.id}>
          <BubbleIcon def={b} />
          <span>{b.name}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- 글자 스티커 미리보기 ----------
const previewEnv: Env = { fields: {}, page: 1, total: 1, account: 'SOBLU', editing: false };
export function FxPreview({ preset, text, palette, sub = '', under = '', subColor, w = 180, h = 64 }: { preset: string; text: string; palette?: string; sub?: string; under?: string; subColor?: string; w?: number; h?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rev = useRevision((s) => s.rev);
  const el = useMemo(() => {
    const e = makeTextFx({ preset, text: text || ' ', sub, under, fontSize: 120, x: 0, y: 0 }) as TextFxEl;
    if (palette) e.palette = palette;
    if (subColor) e.subColor = subColor;
    e.rotation = 0;
    return e;
  }, [preset, text, palette, sub, under, subColor]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    const m = EL_DEFS.textfx.measure(el, previewEnv);
    const s = Math.min((w - 8) / m.w, (h - 8) / m.h);
    ctx.setTransform(s * dpr, 0, 0, s * dpr, ((w - m.w * s) / 2) * dpr, ((h - m.h * s) / 2) * dpr);
    drawElement(ctx, el, previewEnv);
  }, [el, w, h, rev]);
  return <canvas ref={ref} style={{ width: w, height: h }} aria-hidden="true" />;
}

// ---------- 입력 도구 ----------
export function Range({ label, value, min, max, step = 1, onChange, fmt }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="range">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{fmt ? fmt(value) : Math.round(value * 100) / 100}</output>
    </label>
  );
}

export function Swatches({ value, onChange, colors = PALETTE }: { value: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button key={c} className={`swatch ${value.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ background: c }} onClick={() => onChange(c)} aria-label={`색 ${c}`} />
      ))}
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} aria-label="직접 고르기" style={{ width: 32, height: 28, padding: 0, border: '2px solid #e2e2e2' }} />
    </div>
  );
}

export function LogoFace({ size = 30 }: { size?: number }) {
  // 캔버스 로고와 같은 자리(눈·코·입 가운데)로 잘라 보여 주기
  return <span className="logo-face" aria-hidden="true" style={{ width: size, height: size, backgroundImage: `url(${assetUrlSync(LOGO_FACE)})` }} />;
}

export function useViewport() {
  const [v, setV] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setV({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return v;
}

export function pickFile(accept: string, multiple = false): Promise<File[]> {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.multiple = multiple;
    i.onchange = () => res(i.files ? [...i.files] : []);
    i.click();
  });
}
