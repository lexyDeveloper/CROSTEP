/** Puente con lo nativo (Capacitor). Los adaptadores son intercambiables (3.2). */
import { Capacitor, SystemBars, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';

export const isNative = (): boolean => Capacitor.isNativePlatform();

export interface CrostepNative {
  secureSet(o: { key: string; value: string }): Promise<void>;
  secureGet(o: { key: string }): Promise<{ value: string | null }>;
  secureRemove(o: { key: string }): Promise<void>;
  secureClear(): Promise<void>;
  setSecureScreen(o: { on: boolean }): Promise<void>;
  setKeepAwake(o: { on: boolean }): Promise<void>;
  setVolumeButtons(o: { on: boolean }): Promise<void>;
  takeOpenedFile(): Promise<{ data: string | null; tooLarge?: boolean }>;
  pickFolder(): Promise<{ uri: string | null }>;
  writeBackup(o: { folder: string; name: string; data: string; keep: number }): Promise<void>;
  addListener(event: 'volume' | 'openFile', cb: (e: { direction?: 'up' | 'down' }) => void): Promise<{ remove(): Promise<void> }>;
}
export const Native = registerPlugin<CrostepNative>('CrostepNative');

export const toB64 = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function secureScreen(on: boolean): Promise<void> {
  if (isNative()) await Native.setSecureScreen({ on }).catch(() => undefined);
}

let lock: { release(): Promise<void> } | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (isNative()) return await Native.setKeepAwake({ on });
    const wl = (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (on) lock = (await wl?.request('screen')) ?? null;
    else {
      await lock?.release();
      lock = null;
    }
  } catch {
    /* sin soporte: la pantalla sigue el ajuste del sistema */
  }
}

/** Modo inmersivo: oculta la barra de estado y la de navegación; reaparecen deslizando desde el borde. */
export async function setImmersive(on: boolean): Promise<void> {
  if (!isNative()) return;
  try { await (on ? SystemBars.hide() : SystemBars.show()); } catch { /* el sistema no lo permite: se dejan visibles */ }
}
/** Escucha el botón «atrás» de Android. */
export async function onBackButton(cb: () => void): Promise<() => void> {
  if (!isNative()) return () => undefined;
  const h = await App.addListener('backButton', cb);
  return () => void h.remove();
}
export const exitApp = (): Promise<void> => (isNative() ? App.exitApp() : Promise.resolve());
