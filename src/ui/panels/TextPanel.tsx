import { safeBottom } from '../../templates';
import type { TextEl, TextFxEl, RatingEl, DialogueEl, LogoEl, BoxStyle } from '../../core/types';
import { TEXTFX, getFx } from '../../textfx';
import { makeDialogue, makeLogo, makeRating, makeText, makeTextFx } from '../../canvas/factory';
import { useProject } from '../../store/project';
import { saveSettings, useSettings } from '../../store/persist';
import { FxPreview, Range, Swatches } from '../common';
import { FontSelect, MarkupText, Seg, centerOf, useEd, useEnv, useUp } from './shared';
import { T } from '../../core/tokens';
import { uid } from '../../core/random';
import { useState } from 'react';
import { FONTS } from '../../core/tokens';

const FX_FONTS: [string, string][] = [['', '프리셋 기본'], [FONTS.bagel, '둥근 왕굵은'], [FONTS.gasoek, '각진 왕굵은'], [FONTS.display, '검은고딕'], [FONTS.jua, '주아'], [FONTS.sans, '본고딕']];
const SUB_COLORS: [string, string][] = [['#FFFFFF', '흰색'], ['#111111', '검정'], ['#1E3FD8', '블루']];

const WORDS = ['미쳤다', '레전드', '염병', '정주행 완료!', '대박', '오열'];

function FxProps({ el }: { el: TextFxEl }) {
  const up = useUp(el);
  const p = getFx(el.preset);
  return (
    <>
      <div className="field">
        <label htmlFor="fx-text" className="lbl">글자 (줄바꿈 가능)</label>
        <textarea id="fx-text" rows={2} value={el.text} onChange={(e) => up({ text: e.target.value }, 'text')} />
      </div>
      <div className="row">
        <div className="field grow">
          <label htmlFor="fx-sub">위 서브카피</label>
          <input id="fx-sub" type="text" value={el.sub} placeholder="~ 서브카피 ~" onChange={(e) => up({ sub: e.target.value }, 'sub')} />
        </div>
        <div className="field grow">
          <label htmlFor="fx-under">아래 보조 글자</label>
          <input id="fx-under" type="text" value={el.under} placeholder="<*[작품명]*> 리뷰" onChange={(e) => up({ under: e.target.value }, 'under')} />
        </div>
      </div>
      <div className="field">
        <span className="lbl">프리셋 · 색</span>
        <div className="row wrap">
          <Seg value={el.preset} options={TEXTFX.map((f) => [f.id, f.name] as [string, string])} onChange={(v) => up({ preset: v, palette: getFx(v).defaults.palette })} />
          <Seg value={el.palette} blue options={Object.keys(p.palettes).map((k) => [k, k === 'blue' ? '블루' : k === 'bw' ? '흑백' : '남색'] as [string, string])} onChange={(v) => up({ palette: v })} />
        </div>
      </div>
      <div className="field">
        <span className="lbl">서브카피·보조 글자 색</span>
        <Seg value={el.subColor} options={SUB_COLORS} onChange={(v) => up({ subColor: v })} />
      </div>
      <div className="field">
        <span className="lbl">글꼴</span>
        <Seg value={el.font ?? ''} options={FX_FONTS} onChange={(v) => up({ font: v || undefined })} />
      </div>
      <Range label="크기" value={el.fontSize} min={40} max={320} onChange={(v) => up({ fontSize: v }, 'fs')} fmt={(v) => `${Math.round(v)}`} />
      <Range label="입체 깊이" value={el.depth} min={0} max={40} onChange={(v) => up({ depth: v }, 'depth')} />
      <div className="field">
        <span className="lbl">입체 방향</span>
        <Seg
          value={`${el.dirX},${el.dirY}`}
          options={[['1,1', '↘'], ['-1,1', '↙'], ['1,-1', '↗'], ['-1,-1', '↖'], ['0,1', '↓']]}
          onChange={(v) => {
            const [x, y] = v.split(',').map(Number);
            up({ dirX: x, dirY: y });
          }}
        />
      </div>
      <Range label="도트 크기" value={el.dot} min={4} max={30} onChange={(v) => up({ dot: v }, 'dot')} />
      <Range label="외곽선" value={el.outline} min={0} max={16} step={0.5} onChange={(v) => up({ outline: v }, 'ol')} />
      <Range label="줄 간격" value={el.lineHeight} min={0.8} max={1.6} step={0.01} onChange={(v) => up({ lineHeight: v }, 'lh')} />
      <Range label="회전" value={el.rotation} min={-30} max={30} onChange={(v) => up({ rotation: v }, 'rot')} fmt={(v) => `${Math.round(v)}°`} />
      <Range label="옆으로 누이기" value={el.skew ?? p.defaults.skew} min={-30} max={30} onChange={(v) => up({ skew: v }, 'skew')} fmt={(v) => `${Math.round(v)}°`} />
      <Range label="줄 계단 들여쓰기" value={el.stagger ?? p.defaults.stagger} min={0} max={3} step={0.05} onChange={(v) => up({ stagger: v }, 'stag')} fmt={(v) => v.toFixed(2)} />
    </>
  );
}

const defaultBox = (): BoxStyle => ({ fill: '#FFFFFF', stroke: T.ink, strokeWidth: 3, padX: 24, padY: 12, radius: 0, shadow: { dx: 8, dy: 8, color: T.signature } });

function TextProps({ el }: { el: TextEl }) {
  const up = useUp(el);
  const b = el.box;
  const upBox = (patch: Partial<BoxStyle>) => up({ box: { ...(b ?? defaultBox()), ...patch } }, 'box');
  return (
    <>
      <MarkupText id="text-text" label="내용" value={el.text} onChange={(v) => up({ text: v }, 'text')} />
      <FontSelect id="text-font" value={el.font} onChange={(f) => up({ font: f })} />
      <Range label="글자 크기" value={el.fontSize} min={12} max={200} onChange={(v) => up({ fontSize: v }, 'fs')} fmt={(v) => `${Math.round(v)}`} />
      <div className="row wrap">
        <Seg value={el.fontWeight >= 700 ? 700 : 400} options={[[400, '보통'], [700, '굵게']]} onChange={(v) => up({ fontWeight: v === 700 ? (el.font === 'Noto Sans KR' ? 900 : 700) : 400 })} />
        <Seg value={el.align} options={[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]} onChange={(v) => up({ align: v })} />
      </div>
      <div className="field">
        <span className="lbl">글자색</span>
        <Swatches value={el.color} onChange={(c) => up({ color: c })} />
      </div>
      <div className="field">
        <span className="lbl">강조색 (*별표*)</span>
        <Swatches value={el.accent} colors={['#1E3FD8', '#9DB5FF', '#7CC0F8', '#1F3A93', '#111111', '#FFFFFF']} onChange={(c) => up({ accent: c })} />
      </div>
      <Range label="자간" value={el.letterSpacing} min={-4} max={20} step={0.5} onChange={(v) => up({ letterSpacing: v }, 'ls')} />
      <Range label="줄 간격" value={el.lineHeight} min={0.8} max={2.2} step={0.01} onChange={(v) => up({ lineHeight: v }, 'lh')} />
      <div className="row wrap">
        <Seg value={el.w > 0 ? 'fixed' : 'hug'} options={[['hug', '너비 자동'], ['fixed', '너비 고정 (줄바꿈)']]} onChange={(v) => up({ w: v === 'fixed' ? 600 : 0 })} />
      </div>
      <label className="check">
        <input type="checkbox" checked={!!el.outline} onChange={(e) => up({ outline: e.target.checked ? { color: el.color, width: 2 } : null })} />
        외곽선만 (속이 빈 글자)
      </label>
      <label className="check">
        <input type="checkbox" checked={!!el.halo} onChange={(e) => up({ halo: e.target.checked ? { color: el.color === '#FFFFFF' ? '#111111' : '#FFFFFF', width: 6 } : null })} />
        글자 테두리 (가독성)
      </label>
      <div className="divider" />
      <label className="check">
        <input type="checkbox" checked={!!b} onChange={(e) => up({ box: e.target.checked ? defaultBox() : null })} />
        <b>박스</b> (라벨 · 정보 박스 · 해시태그)
      </label>
      {b && (
        <>
          <div className="field">
            <span className="lbl">박스 채움</span>
            <Swatches value={b.fill} onChange={(c) => upBox({ fill: c })} />
          </div>
          <Range label="채움 불투명" value={b.fillOpacity ?? 1} min={0} max={1} step={0.01} onChange={(v) => upBox({ fillOpacity: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Range label="테두리" value={b.strokeWidth} min={0} max={8} step={0.5} onChange={(v) => upBox({ strokeWidth: v })} />
          <Range label="여백" value={b.padX} min={0} max={80} onChange={(v) => upBox({ padX: v, padY: Math.round(v * 0.5) })} />
          <Range label="둥글기" value={b.radius} min={0} max={60} onChange={(v) => upBox({ radius: v })} />
          <label className="check">
            <input type="checkbox" checked={!!b.shadow} onChange={(e) => upBox({ shadow: e.target.checked ? { dx: 8, dy: 8, color: T.signature } : null })} />
            오프셋 그림자
          </label>
          {b.shadow && (
            <>
              <Swatches value={b.shadow.color} onChange={(c) => upBox({ shadow: { ...b.shadow!, color: c } })} />
              <Range label="거리" value={Math.hypot(b.shadow.dx, b.shadow.dy) / Math.SQRT2} min={0} max={30} onChange={(v) => { const sx = Math.sign(b.shadow!.dx) || 1, sy = Math.sign(b.shadow!.dy) || 1; upBox({ shadow: { ...b.shadow!, dx: v * sx, dy: v * sy } }); }} />
              <Seg
                value={`${Math.sign(b.shadow.dx)},${Math.sign(b.shadow.dy)}`}
                options={[['1,1', '↘'], ['-1,1', '↙'], ['1,-1', '↗'], ['-1,-1', '↖']]}
                onChange={(v) => { const [x, y] = v.split(',').map(Number); const d = Math.abs(b.shadow!.dx) || 8; upBox({ shadow: { ...b.shadow!, dx: d * x, dy: d * y } }); }}
              />
            </>
          )}
          <label className="check">
            <input type="checkbox" checked={!!b.dotted} onChange={(e) => upBox({ dotted: e.target.checked })} />
            바깥 점선 테두리
          </label>
        </>
      )}
    </>
  );
}

function RatingProps({ el }: { el: RatingEl }) {
  const up = useUp(el);
  const setRow = (i: number, patch: Partial<RatingEl['rows'][number]>) => up({ rows: el.rows.map((r, k) => (k === i ? { ...r, ...patch } : r)) }, `row${i}`);
  return (
    <>
      <div className="field">
        <span className="lbl">아이콘</span>
        <Seg value={el.icon} options={[['face', '소블루 얼굴'], ['star', '별']]} onChange={(v) => up({ icon: v })} />
      </div>
      {el.rows.map((r, i) => (
        <div key={i} className="row" style={{ gap: 6 }}>
          <input className="input" style={{ width: 120 }} value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} aria-label={`항목 ${i + 1} 이름`} />
          <div className="grow">
            <Range label="점수" value={r.score} min={0} max={5} step={0.5} onChange={(v) => setRow(i, { score: v })} fmt={(v) => v.toFixed(1)} />
          </div>
          <button className="btn xs" onClick={() => up({ rows: el.rows.filter((_, k) => k !== i) })} aria-label="항목 삭제">✕</button>
        </div>
      ))}
      <button className="btn sm" disabled={el.rows.length >= 7} onClick={() => up({ rows: [...el.rows, { label: '항목', score: 4 }] })}>
        + 항목 추가
      </button>
      <span className="hint">0.5 단위 · 반 칸은 연하게 표시돼요.</span>
    </>
  );
}

function DialogueProps({ el }: { el: DialogueEl }) {
  const up = useUp(el);
  return (
    <>
      <div className="lbl">화자</div>
      {el.speakers.map((s, i) => (
        <div key={s.id} className="row" style={{ gap: 6 }}>
          <input className="input grow" value={s.name} onChange={(e) => up({ speakers: el.speakers.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) }, `sp${i}`)} aria-label="화자 이름" />
          <Swatches value={s.color} colors={['#1E3FD8', '#1F3A93', '#555555', '#111111', '#7CC0F8', '#E2364B']} onChange={(c) => up({ speakers: el.speakers.map((x, k) => (k === i ? { ...x, color: c } : x)) })} />
        </div>
      ))}
      <button className="btn xs" onClick={() => up({ speakers: [...el.speakers, { id: uid('sp'), name: '[인물 C]', color: '#111111' }] })}>+ 화자</button>
      <div className="lbl">대사 (줄마다 박스 자동 생성)</div>
      {el.lines.map((ln, i) => (
        <div key={i} className="row" style={{ gap: 6 }}>
          <select className="input" style={{ width: 110, height: 40 }} value={ln.speaker} onChange={(e) => up({ lines: el.lines.map((x, k) => (k === i ? { ...x, speaker: e.target.value } : x)) })} aria-label="화자">
            {el.speakers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input className="input grow" value={ln.text} onChange={(e) => up({ lines: el.lines.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) }, `ln${i}`)} aria-label="대사" />
          <button className="btn xs" onClick={() => up({ lines: el.lines.filter((_, k) => k !== i) })} aria-label="대사 삭제">✕</button>
        </div>
      ))}
      <button
        className="btn sm"
        onClick={() => {
          const last = el.lines[el.lines.length - 1];
          const idx = last ? el.speakers.findIndex((s) => s.id === last.speaker) : -1;
          const next = el.speakers[(idx + 1) % el.speakers.length];
          up({ lines: [...el.lines, { speaker: next?.id ?? '', text: '대사' }] });
        }}
      >
        + 대사 줄 추가
      </button>
      <label className="check">
        <input type="checkbox" checked={el.alternate} onChange={(e) => up({ alternate: e.target.checked })} /> 좌/우 번갈아 배치
      </label>
      <Range label="박스 불투명" value={el.boxOpacity} min={0} max={1} step={0.01} onChange={(v) => up({ boxOpacity: v }, 'op')} fmt={(v) => `${Math.round(v * 100)}%`} />
      <Range label="글자 크기" value={el.fs} min={0.6} max={1.8} step={0.01} onChange={(v) => up({ fs: v }, 'fs')} fmt={(v) => `${Math.round(v * 30)}`} />
    </>
  );
}

function LogoProps({ el }: { el: LogoEl }) {
  const bottom = safeBottom(useProject((s) => s.project?.height ?? 1350));
  const up = useUp(el);
  const account = useSettings((s) => s.account);
  return (
    <>
      <div className="field">
        <label htmlFor="acc">계정명 (모든 장 공통)</label>
        <input id="acc" type="text" value={account} onChange={(e) => void saveSettings({ account: e.target.value })} />
      </div>
      <Seg value={el.theme} options={[['light', '흰 글자'], ['dark', '검정 글자']]} onChange={(v) => up({ theme: v })} />
      <Range label="크기" value={el.size} min={24} max={140} onChange={(v) => up({ size: v }, 'size')} />
      <div className="row wrap">
        <button className="btn xs" onClick={() => up({ x: Math.round((1080 - el.size * 4.6) / 2), y: bottom - 48 - el.size })}>하단 중앙</button>
        <button className="btn xs" onClick={() => up({ x: Math.round(1080 - 40 - el.size * 4.6), y: bottom - 40 - el.size })}>우하단</button>
      </div>
    </>
  );
}

function FxMaker({ dark, onAdd }: { dark: boolean; onAdd: (el: TextFxEl) => void }) {
  const [text, setText] = useState('염병');
  const [sub, setSub] = useState('~ 염병하네 ~');
  const [under, setUnder] = useState('');
  const subColor = dark ? '#FFFFFF' : undefined;
  const make = (preset: string) => {
    const el = makeTextFx({ preset, text: text || '글자', sub, under }) as TextFxEl;
    if (subColor) el.subColor = subColor;
    onAdd(el);
  };
  return (
    <>
      <div className="section-title">
        글자 스티커 만들기 <small>입력하면 바로 미리보기 · 눌러서 추가</small>
      </div>
      <div className="field">
        <label htmlFor="fxm-text" className="lbl">큰 글자 (줄바꿈하면 여러 줄)</label>
        <textarea id="fxm-text" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 염병 / 사랑과&#10;평화" />
      </div>
      <div className="row">
        <div className="field grow">
          <label htmlFor="fxm-sub">위 서브카피</label>
          <input id="fxm-sub" type="text" value={sub} placeholder="~ 서브카피 ~" onChange={(e) => setSub(e.target.value)} />
        </div>
        <div className="field grow">
          <label htmlFor="fxm-under">아래 보조 글자</label>
          <input id="fxm-under" type="text" value={under} placeholder="예: 染病" onChange={(e) => setUnder(e.target.value)} />
        </div>
      </div>
      <div className="fx-maker">
        {TEXTFX.map((f) => (
          <button key={f.id} className={`fx-card${dark ? " dark" : ""}`} onClick={() => make(f.id)} aria-label={`${f.name}로 추가`}>
            <FxPreview preset={f.id} text={text} sub={sub} under={under} subColor={subColor} w={300} h={150} />
            <span>{f.name} <b>+ 추가</b></span>
          </button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 6 }}>
        {WORDS.map((w) => (
          <button key={w} className="btn xs" onClick={() => setText(w)}>
            {w}
          </button>
        ))}
      </div>
    </>
  );
}

export default function TextPanel() {
  const { sel, slide } = useEd();
  const env = useEnv();
  const st = useProject.getState();
  const dark = !['#F5F4EF', '#FFFFFF'].includes(slide.bg.color);
  const addAt = <E extends Parameters<typeof st.add>[0]>(el: E) => {
    Object.assign(el, centerOf(el, env));
    st.add(el);
  };
  if (sel?.type === 'textfx') return <FxProps el={sel as TextFxEl} />;
  if (sel?.type === 'text') return <TextProps el={sel as TextEl} />;
  if (sel?.type === 'rating') return <RatingProps el={sel as RatingEl} />;
  if (sel?.type === 'dialogue') return <DialogueProps el={sel as DialogueEl} />;
  if (sel?.type === 'logo') return <LogoProps el={sel as LogoEl} />;
  return (
    <>
      <FxMaker dark={dark} onAdd={(el) => addAt(el)} />
      <div className="divider" />
      <div className="section-title">텍스트 · 박스</div>
      <div className="row wrap">
        <button className="btn sm" onClick={() => addAt(makeText({ text: '#[장르]', font: 'Gowun Batang', fontSize: 36, color: T.ink, box: defaultBox() }))}>라벨 박스</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '『[작품명]』 [연도]\n^출연 [배우명]', w: 700, font: 'Gowun Batang', fontSize: 44, color: T.ink, lineHeight: 1.5, box: { ...defaultBox(), padX: 30, padY: 22, shadow: { dx: 10, dy: 10, color: T.signature } } }))}>정보 박스</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '[플랫폼]', fontSize: 24, color: '#FFFFFF', box: { fill: T.signature, stroke: T.signature, strokeWidth: 0, padX: 18, padY: 4, radius: 30, shadow: null } }))}>플랫폼 뱃지</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '글자를 입력하세요', fontSize: 44, color: dark ? '#FFFFFF' : T.ink }))}>일반 글자</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '~ 서브카피 ~', font: 'Black Han Sans', fontSize: 42, fontWeight: 400, letterSpacing: 3, color: dark ? '#FFFFFF' : T.ink, outline: { color: dark ? '#FFFFFF' : T.ink, width: 1.6 } }))}>외곽선 글자</button>
      </div>
      <div className="divider" />
      <div className="section-title">구성 요소</div>
      <div className="row wrap">
        <button className="btn sm" onClick={() => addAt(makeRating({}))}>소블루 별점표</button>
        <button className="btn sm" onClick={() => addAt(makeDialogue({}))}>대사 장면 박스</button>
        <button className="btn sm" onClick={() => addAt(makeLogo({ theme: dark ? 'light' : 'dark' }))}>소블루 로고</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '{{page}} / {{total}}', font: 'Black Han Sans', fontWeight: 400, fontSize: 22, letterSpacing: 2, color: dark ? '#FFFFFF' : '#555555' }))}>페이지 번호</button>
        <button className="btn sm" onClick={() => addAt(makeText({ text: '© [제작사 / 플랫폼]', fontSize: 20, fontWeight: 400, color: dark ? '#DDDDDD' : '#555555' }))}>출처 표기</button>
      </div>
    </>
  );
}
