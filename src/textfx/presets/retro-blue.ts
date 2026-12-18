import type { TextFxPreset } from '../types';
import { FONTS, T } from '../../core/tokens';

/** 레트로 입체 블루 (references/text-stickers/01) — 둥글고 아주 굵은 글자 + 블루 외곽선 + 아래로 떨어지는 블루 압출 + 연블루 하프톤 + 서브카피 */
const preset: TextFxPreset = {
  id: 'retro-blue',
  name: '레트로 입체 블루',
  order: 1,
  family: FONTS.bagel,
  weight: 400,
  letterSpacing: -0.02,
  palettes: {
    blue: { dot: '#CFD9FA', dotBg: '#FFFFFF', dotR: 0.27, outline: T.signature, extrude: [[T.signature, 1]] },
    bw: { dot: T.halftoneDark, dotBg: '#FFFFFF', outline: T.ink, extrude: [[T.ink, 1]] },
    navy: { dot: '#D6E6FF', dotBg: '#FFFFFF', outline: T.soblueDeep, extrude: [[T.soblueDeep, 1]] },
  },
  defaults: { fontSize: 200, depth: 22, dot: 8, outline: 8, rotation: 0, lineHeight: 1.0, palette: 'blue', dirX: 0, dirY: 1, subColor: T.signature, skew: 0, stagger: 0 },
};
export default preset;
