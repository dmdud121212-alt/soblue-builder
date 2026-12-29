import { create } from 'zustand';
import type { El, Project, Slide, SlideBg } from '../core/types';
import { MAX_SLIDES } from '../core/types';
import { makeSlide, TEMPLATE_SETS, FORMATS, type FormatId } from '../templates';
import { cloneEl } from '../canvas/factory';
import { uid } from '../core/random';

interface State {
  project: Project | null;
  slideIndex: number;
  selectedId: string | null;
  past: Project[];
  future: Project[];
  /** 마지막 기록 묶음 키 (연속 입력은 한 번의 되돌리기로) */
  lastKey: string | null;
  lastAt: number;
}

interface Actions {
  load: (p: Project) => void;
  close: () => void;
  setSlideIndex: (i: number) => void;
  select: (id: string | null) => void;
  update: (id: string, patch: Partial<El>, key?: string) => void;
  add: (el: El) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
  layer: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void;
  toggleLock: (id: string) => void;
  setBg: (patch: Partial<SlideBg>) => void;
  setField: (k: string, v: string) => void;
  setTitle: (t: string) => void;
  addSlide: (kind: string, at?: number) => boolean;
  duplicateSlide: (i: number) => boolean;
  deleteSlide: (i: number) => void;
  moveSlide: (i: number, dir: -1 | 1) => void;
  /** from 번째 장을 빼서 to 자리에 끼운다 (드래그 순서 바꾸기) */
  reorderSlide: (from: number, to: number) => void;
  undo: () => void;
  redo: () => void;
}

export function newProject(setId: string, format: FormatId = 'feed'): Project {
  const set = TEMPLATE_SETS.find((s) => s.id === setId) ?? TEMPLATE_SETS[0];
  const f = FORMATS[format];
  const now = Date.now();
  return {
    id: uid('p'),
    title: '새 리뷰',
    setId: set.id,
    width: f.width,
    height: f.height,
    fields: {},
    slides: set.slides.map((k) => makeSlide(k, f.height)),
    createdAt: now,
    updatedAt: now,
  };
}

export const useProject = create<State & Actions>((set, get) => {
  /** 변경 + 되돌리기 기록 */
  const mutate = (fn: (p: Project) => Project, key?: string) => {
    const s = get();
    if (!s.project) return;
    const now = Date.now();
    const coalesce = key && key === s.lastKey && now - s.lastAt < 900;
    const next = { ...fn(s.project), updatedAt: now };
    set({
      project: next,
      past: coalesce ? s.past : [...s.past.slice(-59), s.project],
      future: [],
      lastKey: key ?? null,
      lastAt: now,
    });
  };
  const mapSlide = (p: Project, i: number, fn: (s: Slide) => Slide): Project => ({
    ...p,
    slides: p.slides.map((s, k) => (k === i ? fn(s) : s)),
  });
  const cur = () => get().slideIndex;

  return {
    project: null,
    slideIndex: 0,
    selectedId: null,
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,

    load: (p) => set({ project: p, slideIndex: 0, selectedId: null, past: [], future: [] }),
    close: () => set({ project: null, selectedId: null, past: [], future: [] }),
    setSlideIndex: (i) => set({ slideIndex: i, selectedId: null }),
    select: (id) => set({ selectedId: id }),

    update: (id, patch, key) =>
      mutate((p) => mapSlide(p, cur(), (s) => ({ ...s, elements: s.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as El) : e)) })), key ? `${id}:${key}` : undefined),

    add: (el) => {
      mutate((p) => mapSlide(p, cur(), (s) => ({ ...s, elements: [...s.elements, el] })));
      set({ selectedId: el.id });
    },
    remove: (id) => {
      mutate((p) => mapSlide(p, cur(), (s) => ({ ...s, elements: s.elements.filter((e) => e.id !== id) })));
      set({ selectedId: null });
    },
    duplicate: (id) => {
      const s = get().project?.slides[cur()];
      const el = s?.elements.find((e) => e.id === id);
      if (!el) return;
      const c = cloneEl(el);
      c.locked = false;
      mutate((p) => mapSlide(p, cur(), (sl) => {
        const i = sl.elements.findIndex((e) => e.id === id);
        const els = [...sl.elements];
        els.splice(i + 1, 0, c);
        return { ...sl, elements: els };
      }));
      set({ selectedId: c.id });
    },
    layer: (id, dir) =>
      mutate((p) => mapSlide(p, cur(), (s) => {
        const els = [...s.elements];
        const i = els.findIndex((e) => e.id === id);
        if (i < 0) return s;
        const [el] = els.splice(i, 1);
        const j = dir === 'top' ? els.length : dir === 'bottom' ? 0 : dir === 'up' ? Math.min(els.length, i + 1) : Math.max(0, i - 1);
        els.splice(j, 0, el);
        return { ...s, elements: els };
      })),
    toggleLock: (id) =>
      mutate((p) => mapSlide(p, cur(), (s) => ({ ...s, elements: s.elements.map((e) => (e.id === id ? ({ ...e, locked: !e.locked } as El) : e)) }))),
    setBg: (patch) => mutate((p) => mapSlide(p, cur(), (s) => ({ ...s, bg: { ...s.bg, ...patch } })), 'bg'),
    setField: (k, v) => mutate((p) => ({ ...p, fields: { ...p.fields, [k]: v }, title: k === '작품명' && v.trim() ? v.trim() : p.title }), `field:${k}`),
    setTitle: (t) => mutate((p) => ({ ...p, title: t }), 'title'),

    addSlide: (kind, at) => {
      const p = get().project;
      if (!p || p.slides.length >= MAX_SLIDES) return false;
      const idx = at ?? p.slides.length;
      mutate((pp) => {
        const slides = [...pp.slides];
        slides.splice(idx, 0, makeSlide(kind, pp.height));
        return { ...pp, slides };
      });
      set({ slideIndex: idx, selectedId: null });
      return true;
    },
    duplicateSlide: (i) => {
      const p = get().project;
      if (!p || p.slides.length >= MAX_SLIDES) return false;
      mutate((pp) => {
        const src = pp.slides[i];
        const copy: Slide = JSON.parse(JSON.stringify(src));
        copy.id = uid('s');
        copy.elements = copy.elements.map((e) => ({ ...e, id: uid() }));
        const slides = [...pp.slides];
        slides.splice(i + 1, 0, copy);
        return { ...pp, slides };
      });
      set({ slideIndex: i + 1, selectedId: null });
      return true;
    },
    deleteSlide: (i) => {
      const p = get().project;
      if (!p || p.slides.length <= 1) return;
      mutate((pp) => ({ ...pp, slides: pp.slides.filter((_, k) => k !== i) }));
      set({ slideIndex: Math.max(0, Math.min(i, p.slides.length - 2)), selectedId: null });
    },
    moveSlide: (i, dir) => {
      const p = get().project;
      if (!p) return;
      const j = i + dir;
      if (j < 0 || j >= p.slides.length) return;
      mutate((pp) => {
        const slides = [...pp.slides];
        [slides[i], slides[j]] = [slides[j], slides[i]];
        return { ...pp, slides };
      });
      set({ slideIndex: j });
    },
    reorderSlide: (from, to) => {
      const p = get().project;
      if (!p) return;
      const n = p.slides.length;
      if (from < 0 || from >= n) return;
      const t = Math.max(0, Math.min(n - 1, to));
      if (t === from) return;
      const curId = p.slides[get().slideIndex]?.id;
      const slides = [...p.slides];
      const [moved] = slides.splice(from, 1);
      slides.splice(t, 0, moved);
      mutate((pp) => ({ ...pp, slides }));
      set({ slideIndex: Math.max(0, slides.findIndex((s) => s.id === curId)) });
    },

    undo: () => {
      const s = get();
      if (!s.project || !s.past.length) return;
      const prev = s.past[s.past.length - 1];
      set({ project: prev, past: s.past.slice(0, -1), future: [s.project, ...s.future], lastKey: null, slideIndex: Math.min(s.slideIndex, prev.slides.length - 1) });
    },
    redo: () => {
      const s = get();
      if (!s.project || !s.future.length) return;
      const next = s.future[0];
      set({ project: next, future: s.future.slice(1), past: [...s.past, s.project], lastKey: null, slideIndex: Math.min(s.slideIndex, next.slides.length - 1) });
    },
  };
});

export const currentSlide = (s: State) => s.project?.slides[s.slideIndex];
export const selectedEl = (s: State) => currentSlide(s)?.elements.find((e) => e.id === s.selectedId);
