import { useEffect, useState } from 'react';
import Home from './Home';
import Editor from './Editor';
import AssetsPage from './AssetsPage';
import { useProject } from '../store/project';
import { loadProject } from '../store/persist';

function useHash() {
  const [h, setH] = useState(location.hash || '#/');
  useEffect(() => {
    const on = () => setH(location.hash || '#/');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return h;
}

export default function App() {
  const hash = useHash();
  const project = useProject((s) => s.project);
  const nav = (r: string) => {
    location.hash = r;
  };
  const m = hash.match(/^#\/edit\/(.+)$/);
  const editId = m?.[1];

  useEffect(() => {
    if (editId && project?.id !== editId) {
      void loadProject(editId).then((p) => {
        if (p) useProject.getState().load(p);
        else nav('#/');
      });
    }
    if (!editId && project) useProject.getState().close();
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hash.startsWith('#/assets')) return <AssetsPage onBack={() => nav('#/')} />;
  if (editId) return project?.id === editId ? <Editor onBack={() => nav('#/')} onNav={nav} /> : null;
  return <Home onOpen={(id) => nav(`#/edit/${id}`)} onNav={nav} />;
}
