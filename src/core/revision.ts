import { create } from 'zustand';

/** 이미지·폰트가 비동기로 준비되면 캔버스를 다시 그리기 위한 카운터 */
export const useRevision = create<{ rev: number }>(() => ({ rev: 0 }));

let scheduled = false;
export function bumpRevision() {
  if (scheduled) return;
  scheduled = true;
  const run = () => {
    scheduled = false;
    useRevision.setState((s) => ({ rev: s.rev + 1 }));
  };
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(run);
  else setTimeout(run, 0);
}
