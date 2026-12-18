import { type BubbleDef } from '../geom';
import { FONTS } from '../../core/tokens';

/** 나레이션 A — 마름모 장식 테두리 사각형 (경기천년제목 → 도현) */
const def: BubbleDef = {
  id: 'narration1',
  name: '나레이션A',
  order: 10,
  font: { family: FONTS.dohyeon, weight: 400 },
  tail: 'none',
  defaultSize: [560, 260],
  defaultTail: () => null,
  textBox: [0.1, 0.16, 0.8, 0.68],
  build: (w, h) => {
    const s = Math.max(18, Math.min(w, h) * 0.075);
    const dw = s * 0.2, dh = s * 0.36;
    const m = dh + 2;
    let d = '';
    const dia = (x: number, y: number, horiz: boolean) => {
      const a = horiz ? dh : dw, b = horiz ? dw : dh;
      d += `M${(x - a).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y - b).toFixed(1)} L${(x + a).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + b).toFixed(1)} Z `;
    };
    const along = (len: number) => Math.max(2, Math.round(len / s));
    const nx = along(w - 2 * m), ny = along(h - 2 * m);
    for (let i = 0; i <= nx; i++) {
      const x = m + ((w - 2 * m) * i) / nx;
      dia(x, m, false);
      dia(x, h - m, false);
    }
    for (let i = 1; i < ny; i++) {
      const y = m + ((h - 2 * m) * i) / ny;
      dia(m, y, true);
      dia(w - m, y, true);
    }
    const rect = `M${m} ${m} L${w - m} ${m} L${w - m} ${h - m} L${m} ${h - m} Z`;
    return [
      { d: rect, fill: 'paper', stroke: false },
      { d, fill: 'ink' },
    ];
  },
};
export default def;
