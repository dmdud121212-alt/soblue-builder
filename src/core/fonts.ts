// 번들 폰트 (모두 SIL OFL 1.1 — docs/fonts.md 참고)
import './fonts-local';
import { bumpRevision } from './revision';

export function fontString(family: string, size: number, weight = 400, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px "${family}", "Noto Sans KR", sans-serif`;
}

const requested = new Set<string>();
const pending = new Set<Promise<unknown>>();

/**
 * 캔버스에 그리기 전에 해당 글자들이 든 폰트 조각(unicode-range)을 불러온다.
 * 아직 없으면 로드 후 다시 그리도록 revision 을 올린다.
 */
export function ensureFont(family: string, weight: number, text: string, italic = false) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const sample = Array.from(new Set(text.replace(/\s/g, ''))).sort().join('') || 'A가';
  const font = fontString(family, 40, weight, italic).split(',')[0];
  const key = font + '|' + sample;
  if (requested.has(key)) return;
  requested.add(key);
  let ok = false;
  try {
    ok = document.fonts.check(font, sample);
  } catch {
    ok = false;
  }
  if (ok) return;
  const p = document.fonts
    .load(font, sample)
    .catch(() => undefined)
    .then(() => {
      pending.delete(p);
      bumpRevision();
    });
  pending.add(p);
}

/** 대기 중인 폰트 로드를 모두 기다림 (내보내기 전에 사용) */
export async function fontsSettled() {
  for (let i = 0; i < 5 && pending.size; i++) await Promise.all([...pending]);
  if (document.fonts?.ready) await document.fonts.ready;
}
