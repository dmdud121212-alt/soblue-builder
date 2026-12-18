// 저장소 — IndexedDB(idb-keyval) 우선, 막혀 있으면(샌드박스 등) 메모리로 대체
import * as idb from 'idb-keyval';

const mem = new Map<string, unknown>();
let ok: boolean | null = null;

async function usable() {
  if (ok !== null) return ok;
  try {
    await idb.set('__probe', 1);
    ok = (await idb.get('__probe')) === 1;
  } catch {
    ok = false;
  }
  return ok;
}

export async function get<T = unknown>(k: string): Promise<T | undefined> {
  if (await usable()) {
    try { return await idb.get<T>(k); } catch { /* fallthrough */ }
  }
  return mem.get(k) as T | undefined;
}
export async function set(k: string, v: unknown) {
  mem.set(k, v);
  if (await usable()) {
    try { await idb.set(k, v); } catch { /* 메모리에만 보관 */ }
  }
}
export async function del(k: string) {
  mem.delete(k);
  if (await usable()) {
    try { await idb.del(k); } catch { /* */ }
  }
}
export const storageIsPersistent = () => usable();
