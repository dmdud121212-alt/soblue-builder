import { useMemo, useState } from 'react';
import { MAX_SLIDES, type El } from '../../core/types';
import { findFields } from '../../core/text';
import { useProject } from '../../store/project';
import { saveSettings, useSettings, exportProjectJson } from '../../store/persist';
import { download, projectTitle } from '../../export/export';
import { SLIDE_TEMPLATES, makeSlide } from '../../templates';
import { SlideThumb, toast } from '../common';
import { useEd, useEnv } from './shared';
import { useUi } from '../uiState';

function texts(el: El): string[] {
  const e = el as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const k of ['text', 'sub', 'under', 'placeholder']) if (typeof e[k] === 'string') out.push(e[k] as string);
  if (el.type === 'dialogue') {
    out.push(...el.speakers.map((s) => s.name), ...el.lines.map((l) => l.text));
  }
  if (el.type === 'rating') out.push(...el.rows.map((r) => r.label));
  return out;
}

export function AddSlideModal({ onClose, at }: { onClose: () => void; at?: number }) {
  const env = useEnv();
  // 맨 앞에 아무것도 없는 빈 장
  const kinds = useMemo(() => [{ kind: 'blank', name: '빈 장', desc: '아무것도 없는 흰 화면에서 직접 꾸미기' }, ...SLIDE_TEMPLATES], []);
  const H = useProject((s) => s.project?.height ?? 1350);
  const previews = useMemo(() => kinds.map((t) => makeSlide(t.kind, H)), [kinds, H]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="장 추가">
        <div className="section-title">장 추가 <small>최대 {MAX_SLIDES}장</small></div>
        <div className="kind-list">
          {kinds.map((t, i) => (
            <button
              key={t.kind}
              className={t.kind === 'blank' ? 'blank' : undefined}
              onClick={() => {
                if (!useProject.getState().addSlide(t.kind, at)) toast(`최대 ${MAX_SLIDES}장까지 만들 수 있어요`);
                onClose();
              }}
            >
              <SlideThumb slide={previews[i]} env={env} width={H > 1350 ? 88 : 110} canvasH={H} />
              <b>{t.name}</b>
              <span className="hint">{t.desc}</span>
            </button>
          ))}
        </div>
        <button className="btn" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}

export default function SlidesPanel() {
  const { project, slideIndex, slide } = useEd();
  const st = useProject.getState();
  const account = useSettings((s) => s.account);
  const ratio = useUi((s) => s.ratio);
  const [adding, setAdding] = useState(false);
  const fields = useMemo(() => {
    const set = new Set<string>(['작품명']);
    for (const s of project.slides) for (const el of s.elements) for (const t of texts(el)) for (const f of findFields(t)) set.add(f);
    return [...set];
  }, [project.slides]);
  const full = project.slides.length >= MAX_SLIDES;
  return (
    <>
      <div className="section-title">
        작품 정보 <small>[대괄호] 칸이 모든 장에 자동 반영</small>
      </div>
      {fields.map((f) => (
        <div className="field" key={f}>
          <label htmlFor={`f-${f}`}>{f}</label>
          <input id={`f-${f}`} type="text" value={project.fields[f] ?? ''} placeholder={`[${f}]`} onChange={(e) => st.setField(f, e.target.value)} />
        </div>
      ))}
      <div className="field">
        <label htmlFor="f-account">로고 계정명</label>
        <input id="f-account" type="text" value={account} onChange={(e) => void saveSettings({ account: e.target.value })} />
      </div>
      <div className="divider" />
      <div className="section-title">
        장 구성 <small>{project.slides.length} / {MAX_SLIDES}장</small>
      </div>
      <div className="row wrap">
        <span className="lbl">현재: {slideIndex + 1}장 · {slide.name}</span>
      </div>
      <div className="row wrap">
        <button className="btn primary sm" disabled={full} onClick={() => setAdding(true)}>+ 장 추가</button>
        <button className="btn sm" disabled={full} onClick={() => st.duplicateSlide(slideIndex)}>이 장 복제</button>
        <button className="btn sm" disabled={slideIndex === 0} onClick={() => st.moveSlide(slideIndex, -1)}>← 앞으로</button>
        <button className="btn sm" disabled={slideIndex === project.slides.length - 1} onClick={() => st.moveSlide(slideIndex, 1)}>뒤로 →</button>
        <button
          className="btn sm"
          style={{ color: '#c62828', borderColor: '#c62828' }}
          disabled={project.slides.length <= 1}
          onClick={() => {
            st.deleteSlide(slideIndex);
            toast(`${slideIndex + 1}장을 삭제했어요 · 되돌리기(↶)로 살릴 수 있어요`);
          }}
        >
          이 장 삭제
        </button>
      </div>
      {full && <span className="hint">최대 {MAX_SLIDES}장이에요. 장을 지우면 다시 추가할 수 있어요.</span>}
      <div className="divider" />
      <div className="section-title">추출 · 백업</div>
      <label className="check">
        <input type="checkbox" checked={ratio === 2} onChange={(e) => useUi.setState({ ratio: e.target.checked ? 2 : 1 })} />
        2배 해상도로 추출 (2160×2700)
      </label>
      <div className="row wrap">
        <button className="btn sm" onClick={() => void download(exportProjectJson(project), `${projectTitle(project)}.soblu.json`)}>프로젝트 JSON 백업</button>
      </div>
      <span className="hint">작업은 이 기기(브라우저)에 자동 저장돼요. 다른 기기로 옮길 땐 JSON 백업 → 홈에서 불러오기.</span>
      {adding && <AddSlideModal onClose={() => setAdding(false)} />}
    </>
  );
}
