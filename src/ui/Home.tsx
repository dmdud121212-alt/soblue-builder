import { useEffect, useMemo, useState } from 'react';
import type { ProjectMeta } from '../core/types';
import { TEMPLATE_SETS, makeSlide } from '../templates';
import { deleteProject, importProjectJson, listProjects, loadProject, saveProject } from '../store/persist';
import { newProject, useProject } from '../store/project';
import { LogoFace, SlideThumb, Toast, pickFile, toast } from './common';
import { uid } from '../core/random';
import type { Env } from '../canvas/render';
import { storageIsPersistent } from '../core/kv';

const env: Env = { fields: {}, page: 1, total: 5, account: 'SOBLUE', editing: true };

export default function Home({ onOpen, onNav }: { onOpen: (id: string) => void; onNav: (r: string) => void }) {
  const [recent, setRecent] = useState<ProjectMeta[]>([]);
  const refresh = () => void listProjects().then(setRecent);
  useEffect(refresh, []);
  const [persist, setPersist] = useState(true);
  useEffect(() => void storageIsPersistent().then(setPersist), []);
  const previews = useMemo(() => TEMPLATE_SETS.map((s) => s.slides.map((k) => makeSlide(k))), []);

  const start = async (setId: string) => {
    const p = newProject(setId);
    await saveProject(p);
    useProject.getState().load(p);
    onOpen(p.id);
  };

  return (
    <div className="home">
      <div className="home-head">
        <LogoFace size={44} />
        <div style={{ flex: 1 }}>
          <span className="name">SOBLUE</span>
          <small>말풍선 리뷰 빌더 · 1080×1350 피드</small>
        </div>
        <button className="btn sm" onClick={() => onNav('#/assets')}>소블루 에셋</button>
      </div>

      <h2>템플릿으로 시작</h2>
      {TEMPLATE_SETS.map((s, si) => (
        <div className="set-card" key={s.id}>
          <div className="hd">
            <b>{s.name}</b>
            <p>{s.desc}</p>
          </div>
          <div className="set-thumbs">
            {previews[si].map((sl, i) => (
              <div className="th" key={sl.id}>
                <SlideThumb slide={sl} env={{ ...env, page: i + 1, total: s.slides.length }} width={132} />
                <span>{i + 1}. {sl.name}</span>
              </div>
            ))}
          </div>
          <div className="ft">
            <button className="btn primary big" onClick={() => start(s.id)}>
              {s.slides.length}장으로 시작
            </button>
          </div>
        </div>
      ))}

      {!persist && (
        <p className="hint" style={{ margin: '0 16px 8px' }}>
          이 브라우저에서는 자동 저장이 막혀 있어요. 창을 닫기 전에 [장] 탭의 ‘프로젝트 JSON 백업’으로 저장해 두세요.
        </p>
      )}
      <h2 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginRight: 16 }}>
        최근 작업
        <button
          className="btn sm"
          onClick={async () => {
            const [f] = await pickFile('application/json,.json');
            if (!f) return;
            try {
              const p = await importProjectJson(f);
              p.id = uid('p');
              p.updatedAt = Date.now();
              await saveProject(p);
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
      {recent.length ? (
        <div className="recent">
          {recent.map((m) => (
            <div className="recent-item" key={m.id}>
              {m.thumb ? <img src={m.thumb} alt="" /> : <div className="ph" />}
              <div className="meta">
                <b>{m.title}</b>
                <small>
                  {m.slideCount}장 · {new Date(m.updatedAt).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
              <button
                className="btn sm primary"
                onClick={async () => {
                  const p = await loadProject(m.id);
                  if (!p) return toast('프로젝트를 찾을 수 없어요');
                  useProject.getState().load(p);
                  onOpen(p.id);
                }}
              >
                열기
              </button>
              <button
                className="btn sm"
                aria-label={`${m.title} 삭제`}
                onClick={async () => {
                  if (!confirm(`"${m.title}" 을(를) 삭제할까요?`)) return;
                  await deleteProject(m.id);
                  refresh();
                }}
              >
                삭제
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">아직 만든 리뷰가 없어요. 위에서 템플릿을 골라 시작해 보세요.</div>
      )}
      <Toast />
    </div>
  );
}
