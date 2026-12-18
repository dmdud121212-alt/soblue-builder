import type { PhotoEl, PhotoFilter } from '../../core/types';
import { importPhoto } from '../../core/assets';
import { useProject } from '../../store/project';
import { makePhoto } from '../../canvas/factory';
import { Range, Swatches, pickFile, toast } from '../common';
import { Seg, useEd, useUp } from './shared';
import { useUi } from '../uiState';

const FILTERS: [PhotoFilter, string][] = [['gray', '흑백'], ['duotone', '블루 듀오톤'], ['none', '원본']];

async function choosePhoto(): Promise<string | null> {
  const [f] = await pickFile('image/*');
  if (!f) return null;
  try {
    const a = await importPhoto(f);
    return a.key;
  } catch {
    toast('이 사진은 열 수 없어요 (HEIC 는 JPG 로 바꿔서 올려 주세요)');
    return null;
  }
}

function PhotoProps({ el }: { el: PhotoEl }) {
  const up = useUp(el);
  const panMode = useUi((s) => s.panMode);
  return (
    <>
      <div className="row wrap">
        <button
          className="btn primary"
          onClick={async () => {
            const k = await choosePhoto();
            if (k) up({ src: k, ox: 0, oy: 0, zoom: 1 });
          }}
        >
          {el.src ? '사진 바꾸기' : '사진 넣기'}
        </button>
        {el.src && (
          <button className="btn sm" onClick={() => up({ src: undefined })}>
            사진 빼기
          </button>
        )}
      </div>
      <div className="field">
        <span className="lbl">필터 (브랜드 톤)</span>
        <Seg value={el.filter} options={FILTERS} onChange={(v) => up({ filter: v })} />
      </div>
      <Range label="확대" value={el.zoom} min={1} max={3} step={0.01} onChange={(v) => up({ zoom: v }, 'zoom')} fmt={(v) => v.toFixed(2) + 'x'} />
      <Range label="가로 위치" value={el.ox} min={-1} max={1} step={0.01} onChange={(v) => up({ ox: v }, 'ox')} />
      <Range label="세로 위치" value={el.oy} min={-1} max={1} step={0.01} onChange={(v) => up({ oy: v }, 'oy')} />
      {el.background ? (
        <span className="hint">배경 사진은 프레임이 고정돼요. 선택한 상태에서 미리보기를 끌면 사진이 움직여요 (빈 공간 없이 자동 맞춤).</span>
      ) : (
        <label className="check">
          <input type="checkbox" checked={panMode} onChange={(e) => useUi.setState({ panMode: e.target.checked })} />
          끌어서 프레임 안 사진 이동 (끄면 프레임 이동)
        </label>
      )}
    </>
  );
}

export default function MediaPanel() {
  const { slide, sel } = useEd();
  const st = useProject.getState();
  const photos = slide.elements.filter((e) => e.type === 'photo') as PhotoEl[];
  if (sel?.type === 'photo') return <PhotoProps el={sel as PhotoEl} />;
  const bg = slide.bg;
  return (
    <>
      <div className="section-title">
        사진 슬롯 <small>탭해서 선택</small>
      </div>
      {photos.length ? (
        <div className="row wrap">
          {photos.map((p, i) => (
            <button key={p.id} className="btn sm" onClick={() => st.select(p.id)}>
              {p.background ? '배경 사진' : `사진 ${i + 1}`} {p.src ? '✓' : '(비어 있음)'}
            </button>
          ))}
        </div>
      ) : (
        <span className="hint">이 장에는 사진 슬롯이 없어요.</span>
      )}
      <div className="row wrap">
        <button
          className="btn primary"
          onClick={async () => {
            const empty = photos.find((p) => !p.src);
            const k = await choosePhoto();
            if (!k) return;
            if (empty) {
              st.select(empty.id);
              st.update(empty.id, { src: k, ox: 0, oy: 0, zoom: 1 } as Partial<PhotoEl>);
            } else {
              const el = makePhoto({ src: k, x: 240, y: 300, w: 600, h: 600, border: { color: '#111111', width: 3 } });
              st.add(el);
            }
          }}
        >
          + 사진 올리기
        </button>
        <button className="btn sm" onClick={() => st.add(makePhoto({ x: 240, y: 300, w: 600, h: 600, placeholder: '사진', border: { color: '#111111', width: 3 } }))}>
          + 빈 사진 슬롯
        </button>
      </div>
      <div className="divider" />
      <div className="section-title">배경</div>
      <div className="field">
        <span className="lbl">바탕색</span>
        <Swatches value={bg.color} colors={['#2A2A2A', '#161616', '#F5F4EF', '#FFFFFF', '#1E3FD8', '#1F3A93', '#7CC0F8']} onChange={(c) => st.setBg({ color: c })} />
      </div>
      <label className="check">
        <input type="checkbox" checked={!!bg.dots} onChange={(e) => st.setBg({ dots: e.target.checked ? { color: bg.color === '#F5F4EF' || bg.color === '#FFFFFF' ? 'rgba(17,17,17,0.10)' : 'rgba(0,0,0,0.30)', size: 8, radius: 1.6 } : null })} />
        하프톤 도트
      </label>
      {bg.dots && <Range label="도트 간격" value={bg.dots.size} min={5} max={20} onChange={(v) => st.setBg({ dots: { ...bg.dots!, size: v, radius: v * 0.2 } })} />}
      <label className="check">
        <input type="checkbox" checked={!!bg.gradient} onChange={(e) => st.setBg({ gradient: e.target.checked ? { height: 760, opacity: 0.8 } : null })} />
        하단 어둡게 그라데이션
      </label>
      {bg.gradient && (
        <>
          <Range label="높이" value={bg.gradient.height} min={200} max={1350} step={10} onChange={(v) => st.setBg({ gradient: { ...bg.gradient!, height: v } })} />
          <Range label="진하기" value={bg.gradient.opacity} min={0.1} max={1} step={0.01} onChange={(v) => st.setBg({ gradient: { ...bg.gradient!, opacity: v } })} />
        </>
      )}
      <span className="hint">사진은 기기 안에서만 처리되고 서버로 올라가지 않아요. 영상은 3단계에서 추가돼요.</span>
    </>
  );
}
