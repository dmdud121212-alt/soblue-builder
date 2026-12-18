import type { TextFxPreset } from '../types';
import { FONTS, T } from '../../core/tokens';

/** 레트로 입체 흑백 (references/text-stickers/02) — 각진 레트로 글자 + 검정 외곽선 + 왼쪽 아래 검정 그림자 + 회색 하프톤, 기울임 + 계단식 줄 배치 */
const preset: TextFxPreset = {
  id: 'retro-bw',
  name: '레트로 입체 흑백',
  order: 2,
  family: FONTS.display,
  weight: 400,
  letterSpacing: -0.05,
  palettes: {
    bw: { dot: '#4A4A4A', dotBg: '#FFFFFF', dotR: 0.2, outline: T.ink, extrude: [[T.ink, 1]] },
    blue: { dot: T.signatureTint, dotBg: '#FFFFFF', outline: T.ink, extrude: [[T.signature, 1]] },
  },
  defaults: { fontSize: 160, depth: 9, dot: 5, outline: 4, rotation: -3, lineHeight: 0.94, palette: 'bw', dirX: -1, dirY: 1, subColor: T.ink, skew: -6, stagger: 1.1 },
};
export default preset;
