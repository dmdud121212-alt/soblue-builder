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

export function makeSlide(kind: string): Slide {
  if (kind === 'blank') return blankSlide();
  const t = getSlideTemplate(kind);
  return {
    id: uid('s'),
    kind: t.kind,
    name: t.name,
    bg: JSON.parse(JSON.stringify(t.bg)),
    elements: t.elements.map((e) => hydrate(JSON.parse(JSON.stringify(e)) as never) as El),
  };
}

export function blankSlide(): Slide {
  return { id: uid('s'), kind: 'blank', name: '빈 장', bg: { color: '#FFFFFF', dots: null, gradient: null }, elements: [] };
}
