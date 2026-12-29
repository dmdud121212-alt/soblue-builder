import { useEffect, useMemo, useState } from 'react';
import type { ProjectMeta } from '../core/types';
import { TEMPLATE_SETS, makeSlide, FORMATS, type FormatId } from '../templates';
import { deleteProject, importProjectJson, listProjects, loadProject, saveProject } from '../store/persist';
import { newProject, useProject } from '../store/project';
import { LogoFace, SlideThumb, Toast, pickFile, toast } from './common';
import { uid } from '../core/random';
import type { Env } from '../canvas/render';
import { storageIsPersistent } from '../core/kv';

const env: Env = { fields: {}, page: 1, total: 5, account: 'SOBLU', editing: true };

export default function Home({ onOpen, onNav }: { onOpen: (id: string) => void; onNav: (r: string) => void }) {
  const [recent, setRecent] = useState<ProjectMeta[]>([]);
  const refresh = () => void listProjects().then(setRecent);
  useEffect(refresh, []);
  const [persist, setPersist] = useState(true);
  useEffect(() => void storageIsPersistent().then(setPersist), []);
  // 피드(4:5) / 릴스(9:16) — 마지막 고른 것 기억
  const [format, setFormat] = useState<FormatId>(() => (localStorage.getItem('soblu:format') === 'reels' ? 'reels' : 'feed'));
  const pick = (f: FormatId) => {
    setFormat(f);
    try {
      localStorage.setItem('soblu:format', f);
    } catch {
      /* 저장 안 돼도 괜찮음 */
    }
  };
  const H = FORMATS[format].height;
  const previews = useMemo(() => TEMPLATE_SETS.map((s) => s.slides.map((k) => makeSlide(k, H))), [H]);

  const drafts = recent.filter((m) => m.draftAt).sort((x, y) => y.draftAt! - x.draftAt!);
  const autos = recent.filter((m) => !m.draftAt);
  const open = async (id: string) => {
    const p = await loadProject(id);
    if (!p) return toast('작업을 찾을 수 없어요');
    useProject.getState().load(p);
    onOpen(p.id);
  };

  const start = async (setId: string) => {
    const p = newProject(setId, format);
    await saveProject(p);
    useProject.getState().load(p);
    onOpen(p.id);
  };

  return (
    <div className="home">
      <div className="home-head">
        <LogoFace size={44} />
        <div style={{ flex: 1 }}>
          <span className="name">SOBLU</span>
          <small>말풍선 리뷰 빌더 · 피드 · 릴스</small>
        </div>
        <button className="btn sm" onClick={() => onNav('#/assets')}>소블루 에셋</button>
      </div>

      <h2>템플릿으로 시작</h2>
      <div className="format-pick" role="radiogroup" aria-label="판형">
        {(Object.keys(FORMATS) as FormatId[]).map((f) => (
          <button key={f} role="radio" aria-checked={format === f} className={format === f ? 'on' : ''} onClick={() => pick(f)}>
            <i className={`shape ${f}`} aria-hidden="true" />
            <span>
              <b>{FORMATS[f].name} {FORMATS[f].ratio}</b>
              <small>{FORMATS[f].width}×{FORMATS[f].height}{f === 'reels' ? ' · 세로 영상' : ' · 게시물'}</small>
            </span>
          </button>
        ))}
      </div>
      {TEMPLATE_SETS.map((s, si) => (
        <div className="set-card" key={s.id}>
          <div className="hd">
            <b>{s.name}</b>
            <p>{s.desc}</p>
          </div>
          <div className="set-thumbs">
            {previews[si].map((sl, i) => (
              <div className="th" key={sl.id}>
                <SlideThumb slide={sl} env={{ ...env, page: i + 1, total: s.slides.length }} width={format === 'reels' ? 108 : 132} canvasH={H} />
                <span>{i + 1}. {sl.name}</span>
              </div>
            ))}
          </div>
          <div className="ft">
            <button className="btn primary big" onClick={() => start(s.id)}>
              {FORMATS[format].name} {s.slides.length}장으로 시작
            </button>
          </div>
        </div>
      ))}

      {!persist && (
        <p className="hint" style={{ margin: '0 16px 8px' }}>
          이 화면에서는 저장이 창을 닫으면 사라져요. 계속 쓰려면 GitHub 링크로 열거나, 창을 닫기 전에 [장] 탭의 ‘프로젝트 JSON 백업’으로 저장해 두세요.
        </p>
      )}
      <h2 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginRight: 16 }}>
        임시저장한 작업
        <button
          className="btn sm"
          onClick={async () => {
            const [f] = await pickFile('application/json,.json');
            if (!f) return;
            try {
              const p = await importProjectJson(f);
              p.id = uid('p');
              p.updatedAt = Date.now();
              await saveProject(p, undefined, Date.now());
              refresh();
              toast('프로젝트를 불러왔어요');
            } catch (e) {
              toast((e as Error).message);
            }
          }}
        >
          JSON 불러오기
        </button>
      </h2>
      {drafts.length ? (
        <div className="recent">
          {drafts.map((m) => (
            <WorkItem key={m.id} m={m} when={m.draftAt!} whenLabel="임시저장" onOpen={() => open(m.id)} onDeleted={refresh} />
          ))}
        </div>
      ) : (
        <div className="empty">아직 임시저장한 작업이 없어요. 편집 화면 위쪽 [임시저장] 버튼을 누르면 여기에 모여요.</div>
      )}
      {autos.length > 0 && (
        <details className="auto-list">
          <summary>자동 저장된 작업 {autos.length}개 보기</summary>
          <div className="recent">
            {autos.map((m) => (
              <WorkItem key={m.id} m={m} when={m.updatedAt} whenLabel="자동 저장" onOpen={() => open(m.id)} onDeleted={refresh} />
            ))}
          </div>
        </details>
      )}
      <Toast />
    </div>
  );
}

function fmt(t: number) {
  return new Date(t).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** 작업 한 줄: 미리보기 · 이름 · 시각 · 이어서 작업 / 삭제(두 번 눌러 확인) */
function WorkItem({ m, when, whenLabel, onOpen, onDeleted }: { m: ProjectMeta; when: number; whenLabel: string; onOpen: () => void; onDeleted: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <div className="recent-item">
      <button className="thumb-btn" onClick={onOpen} aria-label={`${m.title} 열기`}>
        {m.thumb ? <img src={m.thumb} alt="" /> : <div className="ph" />}
      </button>
      <div className="meta">
        <b>{m.title}</b>
        <small>
          {(m.height ?? 1350) > 1600 ? '릴스 · ' : ''}{m.slideCount}장 · {fmt(when)} {whenLabel}
        </small>
      </div>
      <button className="btn sm primary" onClick={onOpen}>
        이어서 작업
      </button>
      <button
        className={`btn sm${sure ? ' danger' : ''}`}
        aria-label={`${m.title} 삭제`}
        onClick={async () => {
          if (!sure) return setSure(true);
          await deleteProject(m.id);
          onDeleted();
          toast(`"${m.title}" 을(를) 삭제했어요`);
        }}
      >
        {sure ? '한 번 더' : '삭제'}
      </button>
    </div>
  );
}
