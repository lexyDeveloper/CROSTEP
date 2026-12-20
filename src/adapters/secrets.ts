/** 9.8: Android Keystore en la app; en la PWA, clave AES no extraíble guardada en IndexedDB. */
import { db } from './db.ts';
import { fromB64, isNative, Native, toB64 } from './platform.ts';

async function wrapKey(): Promise<CryptoKey> {
  const found = await db.secrets.get('__wrap');
  if (found?.cryptoKey) return found.cryptoKey;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await db.secrets.put({ key: '__wrap', cryptoKey: key });
  return key;
}

export const secrets = {
  async set(key: string, value: Uint8Array): Promise<void> {
    if (isNative()) return Native.secureSet({ key, value: toB64(value) });
    const k = await wrapKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new Uint8Array(value)));
    await db.secrets.put({ key, iv, data });
  },
  async get(key: string): Promise<Uint8Array | null> {
    if (isNative()) {
      const r = await Native.secureGet({ key });
      return r.value ? fromB64(r.value) : null;
    }
    const rec = await db.secrets.get(key);
    if (!rec?.data || !rec.iv) return null;
    const k = await wrapKey();
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(rec.iv) }, k, new Uint8Array(rec.data)));
  },
  async remove(key: string): Promise<void> {
    if (isNative()) return Native.secureRemove({ key });
    await db.secrets.delete(key);
  },
  async clear(): Promise<void> {
    if (isNative()) await Native.secureClear();
    await db.secrets.clear();
  },
};
