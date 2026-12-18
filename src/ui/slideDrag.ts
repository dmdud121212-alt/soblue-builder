// 장 목록 드래그로 순서 바꾸기 — 마우스는 바로, 손가락은 꾹 누른 뒤 끌기
import { useEffect, useRef, useState } from 'react';

const LONG_PRESS_MS = 280;
const MOVE_SLOP = 8;

export interface SlideDrag {
  /** 끌고 있는 장 번호 */
  from: number | null;
  /** 놓으면 들어갈 자리 (0..n-1) */
  to: number | null;
  /** 각 장 버튼에 붙일 속성 */
  itemProps: (i: number) => {
    'data-slide-idx': number;
    onPointerDown: (e: React.PointerEvent) => void;
    onClickCapture: (e: React.MouseEvent) => void;
  };
}

/**
 * @param axis 'x' = 가로 줄(폰), 'y' = 세로 목록(PC)
 * @param onDrop 놓았을 때 (from → to)
 */
export function useSlideDrag(container: React.RefObject<HTMLElement>, axis: 'x' | 'y', onDrop: (from: number, to: number) => void): SlideDrag {
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const st = useRef({ dragging: false, from: -1, to: -1, justDragged: false });
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;

  // 끄는 동안 화면이 스크롤되지 않게 (iOS 는 non-passive touchmove 로만 막힘)
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const block = (e: TouchEvent) => {
      if (st.current.dragging) e.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, [container]);

  const targetAt = (x: number, y: number) => {
    const el = container.current;
    if (!el) return -1;
    const items = [...el.querySelectorAll<HTMLElement>('[data-slide-idx]')];
    if (!items.length) return -1;
    const p = axis === 'x' ? x : y;
    let best = items.length - 1;
    for (let k = 0; k < items.length; k++) {
      const r = items[k].getBoundingClientRect();
      const mid = axis === 'x' ? r.left + r.width / 2 : r.top + r.height / 2;
      if (p < mid) {
        best = k;
        break;
      }
    }
    // best = "이 장 앞에 끼우기" → 빼고 난 뒤의 자리로 환산
    const f = st.current.from;
    const lastMid = (() => {
      const r = items[items.length - 1].getBoundingClientRect();
      return axis === 'x' ? r.left + r.width / 2 : r.top + r.height / 2;
    })();
    const insertBefore = p >= lastMid ? items.length : best;
    return insertBefore > f ? insertBefore - 1 : insertBefore;
  };

  // 가장자리 근처면 목록 자동 스크롤
  const edgeScroll = (x: number, y: number) => {
    const el = container.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const zone = 36;
    if (axis === 'x') {
      if (x < r.left + zone) el.scrollLeft -= 12;
      else if (x > r.right - zone) el.scrollLeft += 12;
    } else {
      if (y < r.top + zone) el.scrollTop -= 12;
      else if (y > r.bottom - zone) el.scrollTop += 12;
    }
  };

  const onPointerDown = (i: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const touch = e.pointerType !== 'mouse';
    const sx = e.clientX;
    const sy = e.clientY;
    let timer = 0;
    let lx = sx;
    let ly = sy;
    const s = st.current;
    s.from = i;
    s.to = i;

    const begin = () => {
      s.dragging = true;
      setFrom(i);
      setTo(i);
      if (touch && navigator.vibrate) navigator.vibrate(15);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      lx = ev.clientX;
      ly = ev.clientY;
      const dist = Math.hypot(lx - sx, ly - sy);
      if (!s.dragging) {
        if (touch) {
          // 꾹 누르기 전에 움직이면 → 그냥 스크롤
          if (dist > MOVE_SLOP) cleanup();
          return;
        }
        if (dist > MOVE_SLOP) begin();
        else return;
      }
      ev.preventDefault();
      edgeScroll(lx, ly);
      const t = targetAt(lx, ly);
      if (t >= 0 && t !== s.to) {
        s.to = t;
        setTo(t);
      }
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const was = s.dragging;
      cleanup();
      if (was) {
        s.justDragged = true;
        setTimeout(() => (s.justDragged = false), 50);
        if (s.to !== s.from && s.to >= 0) dropRef.current(s.from, s.to);
      }
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      cleanup();
    };
    const noMenu = (ev: Event) => ev.preventDefault();
    function cleanup() {
      clearTimeout(timer);
      s.dragging = false;
      setFrom(null);
      setTo(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('contextmenu', noMenu);
    }
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('contextmenu', noMenu);
    if (touch) timer = window.setTimeout(begin, LONG_PRESS_MS);
  };

  return {
    from,
    to,
    itemProps: (i) => ({
      'data-slide-idx': i,
      onPointerDown: onPointerDown(i),
      onClickCapture: (e) => {
        // 끌고 나서 손을 뗄 때 생기는 클릭은 무시
        if (st.current.justDragged) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
  };
}

/** 끄는 중 보여 줄 클래스: 끄는 장은 흐리게, 들어갈 자리는 파란 막대 */
export function dragClass(d: SlideDrag, i: number) {
  if (d.from === null || d.to === null) return '';
  if (i === d.from) return ' dragging';
  if (d.to === d.from) return '';
  // 뒤로 옮기면 그 장 뒤에, 앞으로 옮기면 그 장 앞에 막대
  if (d.to > d.from && i === d.to) return ' drop-after';
  if (d.to < d.from && i === d.to) return ' drop-before';
  return '';
}
