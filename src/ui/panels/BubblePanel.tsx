import type { BubbleEl } from '../../core/types';
import { getBubble } from '../../bubbles';
import { SKINS, getSkin } from '../../skins';
import { makeBubble } from '../../canvas/factory';
import { randomSeed } from '../../core/random';
import { useProject } from '../../store/project';
import { BubbleGrid, Range, Swatches } from '../common';
import { FontSelect, MarkupText, Seg, centerOf, useEd, useEnv, useUp } from './shared';

function BubbleProps({ el }: { el: BubbleEl }) {
  const up = useUp(el);
  const def = getBubble(el.shape);
  const tailDir = (dx: number, dy: number) => up({ tail: { x: el.w / 2 + dx * el.w * 0.42, y: el.h / 2 + dy * el.h * 0.78 } });
  return (
    <>
      <MarkupText id="bubble-text" label="대사" value={el.text} onChange={(v) => up({ text: v }, 'text')} rows={2} small={false} />
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <FontSelect id="bubble-font" value={el.font} onChange={(f) => up({ font: f })} />
        {def.tail !== 'none' && (
          <div className="field">
            <span className="lbl">꼬리</span>
            <div className="seg blue">
              <button className={el.tail && el.tail.x < el.w / 2 && el.tail.y > el.h ? 'on' : ''} onClick={() => tailDir(-1, 1)} aria-label="꼬리 왼쪽 아래">↙</button>
              <button className={el.tail && el.tail.x >= el.w / 2 && el.tail.y > el.h ? 'on' : ''} onClick={() => tailDir(1, 1)} aria-label="꼬리 오른쪽 아래">↘</button>
              <button className={el.tail && el.tail.y < 0 ? 'on' : ''} onClick={() => tailDir(0.3, -1)} aria-label="꼬리 위">↑</button>
              <button className={!el.tail ? 'on' : ''} onClick={() => up({ tail: null })} aria-label="꼬리 없음">없음</button>
            </div>
          </div>
        )}
      </div>
      {def.tail !== 'none' && <span className="hint">미리보기의 파란 점을 끌면 꼬리 방향·길이가 바뀌어요.</span>}
      <Range label="글자 크기" value={el.fontSize} min={16} max={110} onChange={(v) => up({ fontSize: v }, 'fs')} fmt={(v) => `${Math.round(v)}`} />
      <div className="row wrap">
        <Seg value={el.fontWeight >= 700 ? 700 : 400} options={[[400, '보통'], [700, '굵게']]} onChange={(v) => up({ fontWeight: v === 700 ? (el.font === 'Noto Sans KR' && el.shape === 'shout' ? 900 : 700) : el.font === 'Noto Sans KR' ? 500 : 400 })} />
        <Seg value={el.align} options={[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]} onChange={(v) => up({ align: v })} />
        <label className="check">
          <input type="checkbox" checked={el.vertical} onChange={(e) => up({ vertical: e.target.checked })} /> 세로쓰기
        </label>
      </div>
      <Range label="기울기" value={el.skew} min={-20} max={20} onChange={(v) => up({ skew: v }, 'skew')} fmt={(v) => `${v}°`} />
      <div className="field">
        <span className="lbl">채움</span>
        <Swatches value={el.fill} onChange={(c) => up({ fill: c })} />
      </div>
      <div className="field">
        <span className="lbl">선색</span>
        <Swatches value={el.stroke} onChange={(c) => up({ stroke: c })} />
      </div>
      <div className="field">
        <span className="lbl">글자색</span>
        <Swatches value={el.textColor} onChange={(c) => up({ textColor: c })} />
      </div>
      <Range label="선두께" value={el.strokeWidth} min={0} max={14} step={0.5} onChange={(v) => up({ strokeWidth: v }, 'sw')} />
      <Range label="투명도" value={el.opacity ?? 1} min={0.1} max={1} step={0.01} onChange={(v) => up({ opacity: v }, 'op')} fmt={(v) => `${Math.round(v * 100)}%`} />
      <div className="row">
        <div className="grow">
          <Range label="손떨림" value={el.roughness} min={0} max={1} step={0.01} onChange={(v) => up({ roughness: v }, 'rough')} />
        </div>
        <button className="btn xs" onClick={() => up({ seed: randomSeed() })}>
          다시 그리기
        </button>
      </div>
      {(def.halo || !def.build(10, 10, { tail: null, rough: 0, seed: 1, sw: 1 }).length) && (
        <label className="check">
          <input type="checkbox" checked={!!el.halo} onChange={(e) => up({ halo: e.target.checked ? { color: el.textColor === '#FFFFFF' ? '#111111' : '#FFFFFF', width: 7 } : null })} />
          글자 테두리 (사진 위 가독성)
        </label>
      )}
    </>
  );
}

export default function BubblePanel() {
  const { sel } = useEd();
  const env = useEnv();
  const bubble = sel?.type === 'bubble' ? (sel as BubbleEl) : null;
  const st = useProject.getState();
  const skin = bubble?.skin ?? 'handdrawn';
  return (
    <>
      <div className="section-title">
        말풍선 <small>{bubble ? `선택됨 · ${getBubble(bubble.shape).name}` : '눌러서 추가'}</small>
      </div>
      <BubbleGrid
        value={bubble?.shape}
        onPick={(id) => {
          if (bubble) {
            const def = getBubble(id);
            st.update(bubble.id, {
              shape: id,
              font: def.font.family,
              fontWeight: def.font.weight,
              skew: def.font.skew ?? 0,
              tail: def.tail === 'none' ? null : bubble.tail ?? def.defaultTail(bubble.w, bubble.h),
              halo: def.halo ? { color: '#FFFFFF', width: 7 } : null,
            } as Partial<BubbleEl>);
          } else {
            const el = makeBubble({ shape: id });
            Object.assign(el, centerOf(el, env));
            st.add(el);
          }
        }}
      />
      <div className="row" style={{ gap: 6 }}>
        <span className="lbl" style={{ marginRight: 2 }}>스킨</span>
        <Seg
          value={skin}
          options={SKINS.map((s) => [s.id, s.name] as [string, string])}
          onChange={(v) => {
            if (!bubble) return;
            const d = getSkin(v).defaults;
            const back = v === 'handdrawn' || v === 'crayon' ? { font: getBubble(bubble.shape).font.family, fontWeight: getBubble(bubble.shape).font.weight } : {};
            st.update(bubble.id, { skin: v, ...back, ...d } as Partial<BubbleEl>);
          }}
        />
      </div>
      {!bubble && <span className="hint">말풍선을 고르면 미리보기 가운데에 추가돼요. 미리보기에서 말풍선을 탭하면 여기서 대사·폰트·꼬리를 바꿀 수 있어요.</span>}
      {bubble && <BubbleProps el={bubble} />}
    </>
  );
}
