// 요소 기본값 + 생성
import type { El, BubbleEl, TextEl, TextFxEl, StickerEl, PhotoEl, LogoEl, RatingEl, DialogueEl } from '../core/types';
import { getBubble } from '../bubbles';
import { getSkin } from '../skins';
import { getFx } from '../textfx';
import { assetInfo } from '../core/assets';
import { FONTS, T } from '../core/tokens';
import { uid, randomSeed } from '../core/random';

type Partial2<E> = Partial<E> & { type: E extends { type: infer K } ? K : never };

export function makeBubble(p: Partial<BubbleEl> & { shape: string }): BubbleEl {
  const def = getBubble(p.shape);
  const skin = getSkin(p.skin ?? 'handdrawn');
  const [w, h] = def.defaultSize;
  const W = p.w ?? w, H = p.h ?? h;
  return {
    id: uid(), type: 'bubble', x: 100, y: 100, rotation: 0,
    w: W, h: H, skin: skin.id, text: '대사를 입력하세요',
    font: def.font.family, fontWeight: def.font.weight, fontSize: 40, italic: !!def.font.italic, skew: def.font.skew ?? 0,
    align: 'center', vertical: false, lineHeight: 1.35,
    fill: '#FFFFFF', stroke: T.ink, strokeWidth: 5, textColor: T.ink,
    tail: def.tail === 'none' ? null : def.defaultTail(W, H),
    roughness: 0.35, seed: randomSeed(),
    halo: def.halo ? { color: '#FFFFFF', width: 7 } : null,
    ...skin.defaults,
    ...p,
  } as BubbleEl;
}

export function makeText(p: Partial<TextEl>): TextEl {
  return {
    id: uid(), type: 'text', x: 100, y: 100, rotation: 0, w: 0, text: '텍스트', font: FONTS.sans, fontSize: 40, fontWeight: 700,
    color: '#FFFFFF', accent: T.signature, align: 'left', lineHeight: 1.3, letterSpacing: 0, outline: null, halo: null, box: null, ...p,
  };
}

export function makeTextFx(p: Partial<TextFxEl> & { preset: string }): TextFxEl {
  const fx = getFx(p.preset);
  return {
    id: uid(), type: 'textfx', x: 100, y: 100, text: '미쳤다', sub: '', under: '',
    ...fx.defaults, ...p,
  } as TextFxEl;
}

export function makeSticker(p: Partial<StickerEl> & { src: string }): StickerEl {
  const info = assetInfo(p.src);
  const w = p.w ?? 320;
  const h = p.h ?? (info ? (w * info.h) / info.w : w);
  return { id: uid(), type: 'sticker', x: 100, y: 100, rotation: 0, outline: 4, ...p, w, h } as StickerEl;
}

export function makePhoto(p: Partial<PhotoEl>): PhotoEl {
  return { id: uid(), type: 'photo', x: 0, y: 0, rotation: 0, w: 600, h: 600, zoom: 1, ox: 0, oy: 0, filter: 'gray', placeholder: '사진', background: false, border: null, ...p };
}

export function makeLogo(p: Partial<LogoEl>): LogoEl {
  return { id: uid(), type: 'logo', x: 400, y: 1250, rotation: 0, size: 56, theme: 'light', ...p };
}

export function makeRating(p: Partial<RatingEl>): RatingEl {
  return {
    id: uid(), type: 'rating', x: 72, y: 540, rotation: 0, w: 936, icon: 'face', fs: 1,
    rows: [{ label: '스토리', score: 4 }, { label: '연출', score: 4 }, { label: '캐릭터', score: 4 }], ...p,
  };
}

export function makeDialogue(p: Partial<DialogueEl>): DialogueEl {
  return {
    id: uid(), type: 'dialogue', x: 72, y: 340, rotation: 0, w: 936, boxOpacity: 0.88, fs: 1, alternate: true, seed: randomSeed(),
    speakers: [{ id: 'a', name: '[인물 A]', color: T.signature }, { id: 'b', name: '[인물 B]', color: '#555555' }],
    lines: [{ speaker: 'a', text: '대사를 입력하세요' }], ...p,
  };
}

/** 템플릿 JSON 의 부분 요소 → 완전한 요소 */
export function hydrate(p: Partial2<El> & Record<string, unknown>): El {
  const base = { ...p } as never;
  switch (p.type) {
    case 'bubble': return makeBubble(base);
    case 'text': return makeText(base);
    case 'textfx': return makeTextFx(base);
    case 'sticker': return makeSticker(base);
    case 'photo': return makePhoto(base);
    case 'logo': return makeLogo(base);
    case 'rating': return makeRating(base);
    case 'dialogue': return makeDialogue(base);
  }
  throw new Error('알 수 없는 요소: ' + String((p as { type: string }).type));
}

export function cloneEl<E extends El>(el: E, dx = 24, dy = 24): E {
  const c = JSON.parse(JSON.stringify(el)) as E;
  c.id = uid();
  c.x += dx;
  c.y += dy;
  return c;
}
