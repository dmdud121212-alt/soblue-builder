// 스킨 레지스트리 — 이 폴더에 정의 파일을 추가하면 자동 등록 (모양 × 스킨)
import type { SkinDef } from './types';

const mods = import.meta.glob(['./*.ts', '!./index.ts', '!./types.ts'], { eager: true }) as Record<string, { default: SkinDef }>;
export const SKINS: SkinDef[] = Object.values(mods)
  .map((m) => m.default)
  .filter(Boolean)
  .sort((a, b) => a.order - b.order);
const byId = new Map(SKINS.map((s) => [s.id, s]));
export function getSkin(id: string): SkinDef {
  return byId.get(id) ?? SKINS[0];
}
export type { SkinDef };
