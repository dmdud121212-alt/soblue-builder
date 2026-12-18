// 로컬 저장 (IndexedDB) — 프로젝트 자동 저장 · 최근 작업 목록 · JSON 백업
import { get, set, del } from '../core/kv';
import type { Project, ProjectMeta } from '../core/types';
import { useProject } from './project';
import { create } from 'zustand';

export const useSaveState = create<{ savedAt: number | null; saving: boolean }>(() => ({ savedAt: null, saving: false }));

export async function listProjects(): Promise<ProjectMeta[]> {
  return ((await get('projects:index')) as ProjectMeta[] | undefined) ?? [];
}

export async function loadProject(id: string): Promise<Project | undefined> {
  return (await get(`project:${id}`)) as Project | undefined;
}

export async function saveProject(p: Project, thumb?: string) {
  await set(`project:${p.id}`, p);
  const list = await listProjects();
  const old = list.find((m) => m.id === p.id);
  const meta: ProjectMeta = { id: p.id, title: p.title, updatedAt: p.updatedAt, slideCount: p.slides.length, thumb: thumb ?? old?.thumb };
  await set('projects:index', [meta, ...list.filter((m) => m.id !== p.id)].slice(0, 50));
}

export async function deleteProject(id: string) {
  await del(`project:${id}`);
  const list = await listProjects();
  await set('projects:index', list.filter((m) => m.id !== id));
}

let timer: ReturnType<typeof setTimeout> | null = null;
let thumbMaker: ((p: Project) => Promise<string | undefined>) | null = null;
export function setThumbMaker(fn: (p: Project) => Promise<string | undefined>) {
  thumbMaker = fn;
}

/** 프로젝트가 바뀌면 0.8초 뒤 자동 저장 */
export function startAutosave() {
  return useProject.subscribe((s, prev) => {
    if (!s.project || s.project === prev.project) return;
    if (timer) clearTimeout(timer);
    const p = s.project;
    useSaveState.setState({ saving: true });
    timer = setTimeout(async () => {
      let thumb: string | undefined;
      try {
        thumb = thumbMaker ? await thumbMaker(p) : undefined;
      } catch {
        thumb = undefined;
      }
      await saveProject(p, thumb);
      useSaveState.setState({ saving: false, savedAt: Date.now() });
    }, 800);
  });
}

export function exportProjectJson(p: Project) {
  return new Blob([JSON.stringify({ format: 'soblu-project', version: 1, project: p }, null, 1)], { type: 'application/json' });
}

export async function importProjectJson(file: File): Promise<Project> {
  const data = JSON.parse(await file.text());
  const p = (data.project ?? data) as Project;
  if (!p.slides) throw new Error('프로젝트 파일이 아닙니다');
  return p;
}

// ---- 설정 ----
export interface Settings {
  account: string;
}
export const useSettings = create<Settings & { loaded: boolean }>(() => ({ account: 'SOBLU', loaded: false }));
export async function loadSettings() {
  const s = (await get('settings')) as Settings | undefined;
  // 예전 기본값(영문 표기 변경 전)이 저장돼 있으면 새 표기로
  if (s && /^soblue$/i.test(s.account?.trim() ?? '')) {
    s.account = 'SOBLU';
    void set('settings', { account: s.account });
  }
  useSettings.setState({ ...(s ?? {}), loaded: true });
}
export async function saveSettings(patch: Partial<Settings>) {
  useSettings.setState(patch);
  const { account } = useSettings.getState();
  await set('settings', { account });
}
