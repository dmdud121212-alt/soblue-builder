// 템플릿 — slides/*.json 에 정의 파일을 추가하면 장 종류로 자동 등록, sets.json = 홈 화면 세트
import type { Slide, SlideBg, El } from '../core/types';
import { hydrate } from '../canvas/factory';
import { uid } from '../core/random';
import setsJson from './sets.json';

export interface SlideTemplate {
  kind: string;
  name: string;
  desc: string;
  bg: SlideBg;
  elements: Record<string, unknown>[];
}
export interface TemplateSet {
  id: string;
  name: string;
  desc: string;
  slides: string[];
}

const mods = import.meta.glob('./slides/*.json', { eager: true, import: 'default' }) as Record<string, SlideTemplate>;
const ORDER = ['cover', 'coverA', 'coverB', 'intro', 'split', 'scene', 'dialogue', 'rating', 'outro'];
export const SLIDE_TEMPLATES: SlideTemplate[] = Object.values(mods).sort(
  (a, b) => (ORDER.indexOf(a.kind) + 1 || 99) - (ORDER.indexOf(b.kind) + 1 || 99),
);
const byKind = new Map(SLIDE_TEMPLATES.map((t) => [t.kind, t]));
export const TEMPLATE_SETS = setsJson as TemplateSet[];

export function getSlideTemplate(kind: string) {
  return byKind.get(kind) ?? SLIDE_TEMPLATES[0];
}

/** 기본 틀 높이 (피드 4:5) */
export const BASE_H = 1350;
/** 판형 */
export const FORMATS = {
  feed: { id: 'feed', name: '피드', ratio: '4:5', width: 1080, height: 1350 },
  reels: { id: 'reels', name: '릴스', ratio: '9:16', width: 1080, height: 1920 },
} as const;
export type FormatId = keyof typeof FORMATS;
export const formatOf = (h: number): FormatId => (h > 1600 ? 'reels' : 'feed');
/** 내용이 안전하게 보이는 아래 끝 (릴스는 아래쪽을 인스타 설명·버튼이 덮음) */
export const safeBottom = (h: number) => (h > BASE_H ? BASE_H + Math.round((h - BASE_H) / 2) : h);

export function makeSlide(kind: string, height = BASE_H): Slide {
  if (kind === 'blank') return blankSlide();
  const t = getSlideTemplate(kind);
  const slide: Slide = {
    id: uid('s'),
    kind: t.kind,
    name: t.name,
    bg: JSON.parse(JSON.stringify(t.bg)),
    elements: t.elements.map((e) => hydrate(JSON.parse(JSON.stringify(e)) as never) as El),
  };
  return height === BASE_H ? slide : fitSlide(slide, height);
}

/**
 * 4:5 틀을 더 긴 판형(릴스)에 맞추기: 내용은 가운데로 내리고
 * (릴스 위·아래는 인스타 버튼·설명이 덮는 자리), 위·아래 끝에 붙은 사진은 끝까지 늘린다.
 */
export function fitSlide(slide: Slide, height: number): Slide {
  const off = Math.round((height - BASE_H) / 2);
  if (!off) return slide;
  const elements = slide.elements.map((e) => {
    const y0 = e.y;
    const moved = { ...e, y: y0 + off } as El;
    if (e.type === 'photo') {
      const p = moved as typeof e;
      const top = y0 <= 0;
      const bottom = y0 + e.h >= BASE_H - 1;
      if (top) {
        p.y = 0;
        p.h = e.h + off;
      }
      if (bottom) p.h = (top ? p.h : e.h) + off;
      return p;
    }
    return moved;
  });
  const bg = { ...slide.bg, gradient: slide.bg.gradient ? { ...slide.bg.gradient, height: slide.bg.gradient.height + off } : null };
  return { ...slide, bg, elements };
}

export function blankSlide(): Slide {
  return { id: uid('s'), kind: 'blank', name: '빈 장', bg: { color: '#FFFFFF', dots: null, gradient: null }, elements: [] };
}
