import { useProject } from '../../store/project';
import { EL_DEFS } from '../../canvas/render';
import type { El } from '../../core/types';

export default function SelectionBar({ el }: { el: El }) {
  const s = useProject.getState();
  const isBg = el.type === 'photo' && (el as { background?: boolean }).background;
  return (
    <div className="selbar" role="toolbar" aria-label="선택한 요소">
      <span className="name">
        {EL_DEFS[el.type].label}
        {isBg ? ' (배경)' : ''}
        {el.locked ? ' · 잠김' : ''}
      </span>
      <button onClick={() => s.layer(el.id, 'up')} aria-label="앞으로">앞으로</button>
      <button onClick={() => s.layer(el.id, 'down')} aria-label="뒤로">뒤로</button>
      <button onClick={() => s.duplicate(el.id)}>복제</button>
      <button onClick={() => s.toggleLock(el.id)}>{el.locked ? '잠금 해제' : '잠금'}</button>
      <button className="danger" onClick={() => s.remove(el.id)}>삭제</button>
      <button onClick={() => s.select(null)} aria-label="선택 해제">✕</button>
    </div>
  );
}
