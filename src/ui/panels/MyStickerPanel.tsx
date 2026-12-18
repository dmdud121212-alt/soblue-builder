import { useEffect, useState } from 'react';
import type { StickerEl } from '../../core/types';
import { listLibrary, removeLibraryAsset, saveUpload, type Asset, type AssetCategory } from '../../core/assets';
import { makeSticker } from '../../canvas/factory';
import { useProject } from '../../store/project';
import { pickFile, toast } from '../common';
import { StickerGrid, StickerProps } from './SobluePanel';
import { Seg, centerOf, useEd, useEnv } from './shared';

const CATS: AssetCategory[] = ['말풍선', '글자 스티커', '캐릭터', '기타'];

export default function MyStickerPanel() {
  const { sel } = useEd();
  const env = useEnv();
  const [items, setItems] = useState<Asset[]>([]);
  const [cat, setCat] = useState<AssetCategory>('기타');
  const [editing, setEditing] = useState(false);
  const refresh = () => void listLibrary().then(setItems);
  useEffect(refresh, []);
  const sticker = sel?.type === 'sticker' && (sel as StickerEl).src.startsWith('up:') ? (sel as StickerEl) : null;

  const upload = async () => {
    const files = await pickFile('image/png,image/svg+xml,image/jpeg,image/webp', true);
    for (const f of files) {
      try {
        await saveUpload(f, cat, f.name.replace(/\.[^.]+$/, ''));
      } catch {
        toast(`${f.name} 을(를) 열 수 없어요`);
      }
    }
    if (files.length) toast(`${files.length}개 추가했어요`);
    refresh();
  };
  const shown = items;
  return (
    <>
      {sticker && <StickerProps el={sticker} />}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="section-title" style={{ margin: 0 }}>내 스티커</div>
        <button className="btn ghost sm" onClick={upload}>+ 업로드</button>
      </div>
      <div className="field">
        <span className="lbl">업로드할 분류</span>
        <Seg value={cat} options={CATS.map((c) => [c, c] as [AssetCategory, string])} onChange={setCat} />
      </div>
      {shown.length ? (
        <>
          <StickerGrid
            assets={shown}
            selectedSrc={sticker?.src}
            onPick={async (a) => {
              if (editing) {
                await removeLibraryAsset(a.key);
                refresh();
                return;
              }
              const el = makeSticker({ src: a.key, w: Math.min(420, a.w), outline: 0 });
              Object.assign(el, centerOf(el, env));
              useProject.getState().add(el);
            }}
          />
          <button className="btn xs" onClick={() => setEditing(!editing)}>{editing ? '삭제 끝내기' : '라이브러리에서 지우기'}</button>
          {editing && <span className="hint">지울 스티커를 누르세요. 이미 쓴 장의 스티커는 그대로 남아요.</span>}
        </>
      ) : (
        <div className="empty">투명 PNG · SVG · JPG · WEBP 를 올리면 여기에 모여요.</div>
      )}
      <span className="hint">흰 배경 자동 제거 · 시트 자동 분할 · 글자 영역 지정 · 지우개는 2단계(라이브러리)에서 추가돼요.</span>
    </>
  );
}
