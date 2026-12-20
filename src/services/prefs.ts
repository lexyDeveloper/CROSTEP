/** Preferencias de interfaz pequeñas (relleno del 3D, pose por proyecto, lista de vueltas plegada) en IndexedDB. */
import { db } from '../adapters/db.ts';

const PREFIX = 'pref.';

export async function getPref<T>(key: string): Promise<T | undefined> {
  try {
    const rec = await db.settings.get(PREFIX + key);
    return rec ? (rec.value as T) : undefined;
  } catch {
    return undefined;
  }
}

/** Guarda sin esperar: si falla, la preferencia solo vale durante la sesión. */
export function setPref(key: string, value: unknown): void {
  void db.settings.put({ key: PREFIX + key, value }).catch(() => undefined);
}
