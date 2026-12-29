import type { PhotoEl, PhotoFilter } from '../../core/types';
import { importPhoto } from '../../core/assets';
import { useProject } from '../../store/project';
import { makePhoto } from '../../canvas/factory';
import { Range, Swatches, pickFile, toast } from '../common';
import { Seg, useEd, useUp } from './shared';
import { useUi } from '../uiState';
import { importVideo, importGif, isVideoFile, isGifFile, clipOf } from '../../media/clips';
import { MAX_CLIP_SEC, fmtTime } from '../../media/limits';
import { useRevision } from '../../core/revision';

const FILTERS: [PhotoFilter, string][] = [['gray', '흑백'], ['duotone', '블루 듀오톤'], ['none', '원본']];

const ACCEPT = 'image/*,video/*,.gif,.mp4,.mov,.m4v,.webm';

/** 사진 · 영상 · 움직이는 GIF 고르기 */
async function choosePhoto(): Promise<string | null> {
  const [f] = await pickFile(ACCEPT);
  if (!f) return null;
  try {
    if (isVideoFile(f)) {
      useUi.setState({ busy: '영상 불러오는 중…' });
      const r = await importVideo(f);
      const d = r.asset.duration ?? 0;
      toast(r.trimmed ? `영상이 ${fmtTime(d)} 라서 3분만 써요. [미디어] 탭에서 쓸 구간을 고를 수 있어요` : `영상 ${fmtTime(d)} 추가`);
      return r.asset.key;
    }
    if (isGifFile(f)) {
      useUi.setState({ busy: 'GIF 불러오는 중…' });
      const r = await importGif(f);
      if (r.trimmed) toast('GIF 가 3분보다 길어서 앞 3분만 써요');
      return r.asset.key;
    }
    const a = await importPhoto(f);
    return a.key;
  } catch (e) {
    toast(isVideoFile(f) ? (e as Error).message || '이 영상은 열 수 없어요 (MP4·MOV 로 올려 주세요)' : '이 파일은 열 수 없어요 (HEIC 사진은 JPG 로 바꿔서 올려 주세요)');
    return null;
  } finally {
    useUi.setState({ busy: null });
  }
}

/** 영상: 쓸 구간(최대 3분) · 소리 */
function ClipProps({ el }: { el: PhotoEl }) {
  const up = useUp(el);
  useRevision((s) => s.rev);
  const c = clipOf(el);
  if (!c) return null;
  if (c.kind === 'gif') {
    return <span className="hint">움직이는 GIF · {c.duration.toFixed(1)}초 반복. 이 장은 MP4 영상으로 저장돼요.</span>;
  }
  const maxStart = Math.max(0, c.duration - Math.min(MAX_CLIP_SEC, c.duration));
  return (
    <div className="clip-box">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <b>영상 구간</b>
        <span className="hint">
          {fmtTime(c.start)} ~ {fmtTime(c.start + c.len)} ({fmtTime(c.len)}) / 전체 {fmtTime(c.duration)}
        </span>
      </div>
      {c.duration > MAX_CLIP_SEC ? (
        <>
          <span className="hint warn">게시물 영상은 최대 3분이에요. 3분이 넘는 부분은 잘려요. 시작 위치를 골라 주세요.</span>
          <Range label="시작" value={c.start} min={0} max={maxStart} step={0.5} onChange={(v) => up({ trimStart: v }, 'trim')} fmt={fmtTime} />
        </>
      ) : (
        <>
          <Range label="시작" value={c.start} min={0} max={Math.max(0, c.duration - 1)} step={0.5} onChange={(v) => up({ trimStart: v }, 'trim')} fmt={fmtTime} />
          <span className="hint">시작을 옮기면 그 지점부터 끝까지 써요 (최대 3분).</span>
        </>
      )}
      <label className="check">
        <input type="checkbox" checked={!el.muted} onChange={(e) => up({ muted: !e.target.checked })} /> 원본 소리 넣기
      </label>
      <span className="hint">이 장은 MP4 영상으로 저장돼요. 만드는 동안 영상 길이만큼 걸리니 화면을 켜 두세요.</span>
    </div>
  );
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
            if (k) up({ src: k, ox: 0, oy: 0, zoom: 1, trimStart: 0 });
          }}
        >
          {el.src ? '사진·영상 바꾸기' : '사진·영상 넣기'}
        </button>
        {el.src && (
          <button className="btn sm" onClick={() => up({ src: undefined, trimStart: 0 })}>
            빼기
          </button>
        )}
      </div>
      <span className="hint">사진 · 영상(MP4·MOV) · 움직이는 GIF 를 넣을 수 있어요. 영상은 최대 3분.</span>
      <ClipProps el={el} />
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
        사진·영상 칸 <small>탭해서 선택</small>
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
              st.update(empty.id, { src: k, ox: 0, oy: 0, zoom: 1, trimStart: 0 } as Partial<PhotoEl>);
            } else {
              const el = makePhoto({ src: k, x: 240, y: 300, w: 600, h: 600, border: { color: '#111111', width: 3 } });
              st.add(el);
            }
          }}
        >
          + 사진·영상·GIF 올리기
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
          <Range label="높이" value={bg.gradient.height} min={200} max={useProject.getState().project?.height ?? 1350} step={10} onChange={(v) => st.setBg({ gradient: { ...bg.gradient!, height: v } })} />
          <Range label="진하기" value={bg.gradient.opacity} min={0.1} max={1} step={0.01} onChange={(v) => st.setBg({ gradient: { ...bg.gradient!, opacity: v } })} />
        </>
      )}
      <span className="hint">사진은 기기 안에서만 처리되고 서버로 올라가지 않아요. 영상은 3단계에서 추가돼요.</span>
    </>
  );
}
