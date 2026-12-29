import { useMemo, useRef } from 'react';
import { useSettings } from '../../store/persist';
import { useProject } from '../../store/project';
import type { El } from '../../core/types';
import { EL_DEFS, type Env } from '../../canvas/render';
import { FONT_OPTIONS } from '../../core/tokens';

export function useEd() {
  const project = useProject((s) => s.project)!;
  const slideIndex = useProject((s) => s.slideIndex);
  const selectedId = useProject((s) => s.selectedId);
  const slide = project.slides[slideIndex];
  const sel = slide.elements.find((e) => e.id === selectedId) ?? null;
  const st = useProject.getState();
  return {
    project,
    slide,
    slideIndex,
    sel,
    update: (id: string, patch: Partial<El>, key?: string) => st.update(id, patch, key),
    add: st.add,
  };
}

export function useUp<E extends El>(el: E) {
  const update = useProject((s) => s.update);
  return (patch: Partial<E>, key?: string) => update(el.id, patch as Partial<El>, key);
}

/** 새 요소를 화면 가운데쯤에 */
export function centerOf(el: El, env: Env): { x: number; y: number } {
  const m = EL_DEFS[el.type].measure(el, env);
  const j = () => (Math.random() - 0.5) * 80;
  const p = useProject.getState().project;
  const W = p?.width ?? 1080, H = p?.height ?? 1350;
  return { x: Math.round((W - m.w) / 2 + j()), y: Math.round((H - m.h) / 2 + j()) };
}

export function FontSelect({ value, onChange, id }: { value: string; onChange: (f: string) => void; id: string }) {
  return (
    <div className="field grow">
      <label htmlFor={id}>폰트</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {FONT_OPTIONS.map((f) => (
          <option key={f.family} value={f.family} style={{ fontFamily: f.family }}>
            {f.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 텍스트 입력 + 강조(*) / 작은 줄(^) 버튼 */
export function MarkupText({ id, label, value, onChange, rows = 3, small = true }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number; small?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrap = () => {
    const t = ref.current;
    if (!t) return;
    const a = t.selectionStart, b = t.selectionEnd;
    if (a === b) return;
    const v = value.slice(0, a) + '*' + value.slice(a, b) + '*' + value.slice(b);
    onChange(v);
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(a, b + 2);
    });
  };
  const smallLine = () => {
    const t = ref.current;
    if (!t) return;
    const a = t.selectionStart;
    const ls = value.lastIndexOf('\n', a - 1) + 1;
    const v = value[ls] === '^' ? value.slice(0, ls) + value.slice(ls + 1) : value.slice(0, ls) + '^' + value.slice(ls);
    onChange(v);
  };
  return (
    <div className="field">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <label htmlFor={id} className="lbl">
          {label}
        </label>
        <div className="row" style={{ gap: 4 }}>
          <button className="btn xs" onClick={wrap} title="선택한 글자를 브랜드 블루로">
            <span style={{ color: '#1E3FD8' }}>●</span> 선택 강조
          </button>
          {small && (
            <button className="btn xs" onClick={smallLine} title="커서가 있는 줄을 작은 글씨로">
              작은 줄
            </button>
          )}
        </div>
      </div>
      <textarea id={id} ref={ref} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="hint">*별표* 안 글자 = 블루 강조{small ? ' · 줄 앞 ^ = 작은 글씨' : ''} · [대괄호] = 작품 정보 입력칸</span>
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, blue }: { value: T; options: [T, string][]; onChange: (v: T) => void; blue?: boolean }) {
  return (
    <div className={`seg ${blue ? 'blue' : ''}`}>
      {options.map(([v, l]) => (
        <button key={String(v)} className={v === value ? 'on' : ''} onClick={() => onChange(v)} aria-pressed={v === value}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function useEnv(editing = true): Env {
  const project = useProject((s) => s.project);
  const slideIndex = useProject((s) => s.slideIndex);
  const account = useSettings((s) => s.account);
  const fields = project?.fields;
  const total = project?.slides.length ?? 1;
  return useMemo(() => ({ fields: fields ?? {}, page: slideIndex + 1, total, account, editing }), [fields, slideIndex, total, account, editing]);
}
