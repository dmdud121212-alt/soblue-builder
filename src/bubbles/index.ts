// 말풍선 모양 레지스트리 — shapes/ 폴더에 정의 파일을 추가하면 자동 등록
import type { BubbleDef, Part, BuildOpts } from './geom';

const mods = import.meta.glob('./shapes/*.ts', { eager: true }) as Record<string, { default: BubbleDef }>;
export const BUBBLES: BubbleDef[] = Object.values(mods)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);
const byId = new Map(BUBBLES.map((b) => [b.id, b]));

export function getBubble(id: string): BubbleDef {
  return byId.get(id) ?? BUBBLES[0];
}

const cache = new Map<string, Part[]>();
export function buildBubble(id: string, w: number, h: number, o: BuildOpts): Part[] {
  const def = getBubble(id);
  const tail = def.tail === 'none' ? null : o.tail;
  const key = `${id}|${w.toFixed(1)}|${h.toFixed(1)}|${tail ? tail.x.toFixed(1) + ',' + tail.y.toFixed(1) : '-'}|${o.rough}|${o.seed}|${o.sw}`;
  let parts = cache.get(key);
  if (!parts) {
    parts = def.build(w, h, { ...o, tail });
    if (cache.size > 300) cache.clear();
    cache.set(key, parts);
  }
  return parts;
}

export type { BubbleDef, Part };
