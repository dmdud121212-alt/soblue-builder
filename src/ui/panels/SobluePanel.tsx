import type { StickerEl } from '../../core/types';
import { SOBLUE_FACES, SOBLUE_POSES, assetUrlSync, type Asset } from '../../core/assets';
import { makeSticker } from '../../canvas/factory';
import { useProject } from '../../store/project';
import { Range } from '../common';
import { centerOf, useEd, useEnv, useUp } from './shared';

export function StickerProps({ el }: { el: StickerEl }) {
  const up = useUp(el);
  return (
    <>
      <Range label="흰 테두리" value={el.outline} min={0} max={16} onChange={(v) => up({ outline: v }, 'ol')} />
      <Range label="투명도" value={el.opacity ?? 1} min={0.1} max={1} step={0.01} onChange={(v) => up({ opacity: v }, 'op')} fmt={(v) => `${Math.round(v * 100)}%`} />
      <div className="row wrap">
        <button className="btn sm" onClick={() => up({ flipX: !el.flipX })}>좌우 뒤집기</button>
        <button className="btn sm" onClick={() => up({ rotation: 0 })}>회전 초기화</button>
      </div>
    </>
  );
}

export function StickerGrid({ assets, selectedSrc, onPick }: { assets: Asset[]; selectedSrc?: string; onPick: (a: Asset) => void }) {
  return (
    <div className="sticker-grid">
      {assets.map((a) => (
        <button key={a.key} className={selectedSrc === a.key ? 'on' : ''} onClick={() => onPick(a)} title={a.name} aria-label={`${a.name} 스티커`}>
          <img src={assetUrlSync(a.key)} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  );
}

export default function SobluePanel() {
  const { sel } = useEd();
  const env = useEnv();
  const st = useProject.getState();
  const sticker = sel?.type === 'sticker' ? (sel as StickerEl) : null;
  const pick = (a: Asset) => {
    if (sticker && sticker.src.startsWith('soblue:')) {
      // 선택한 스티커의 포즈만 바꾸기 (크기 유지)
      st.update(sticker.id, { src: a.key, h: (sticker.w * a.h) / a.w } as Partial<StickerEl>);
      return;
    }
    const el = makeSticker({ src: a.key, w: a.tags[0] === '얼굴' ? 240 : 340 });
    Object.assign(el, centerOf(el, env));
    st.add(el);
  };
  return (
    <>
      {sticker && <StickerProps el={sticker} />}
      <div className="section-title">
        포즈 <small>{sticker ? '누르면 선택한 스티커가 바뀌어요' : '누르면 추가'}</small>
      </div>
      <StickerGrid assets={SOBLUE_POSES} selectedSrc={sticker?.src} onPick={pick} />
      <div className="section-title">표정</div>
      <StickerGrid assets={SOBLUE_FACES} selectedSrc={sticker?.src} onPick={pick} />
      <span className="hint">소블루 스티커에는 글자가 없어요. 대사는 말풍선이나 글자 스티커로 따로 얹어 주세요.</span>
    </>
  );
}
