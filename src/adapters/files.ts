/** Guardar, compartir y abrir archivos (selector del sistema; sin permisos amplios). */
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LIMITS } from '../core/limits.ts';
import { safeFileName, safeUrl } from '../core/text.ts';
import { isNative, toB64 } from './platform.ts';

export async function saveFile(name: string, bytes: Uint8Array, mime: string): Promise<void> {
  const dot = name.lastIndexOf('.');
  const file = safeFileName(name.slice(0, dot)) + name.slice(dot);
  if (isNative()) {
    const r = await Filesystem.writeFile({ path: file, data: toB64(bytes), directory: Directory.Cache });
    await Share.share({ files: [r.uri], title: file }).catch(() => undefined);
    return;
  }
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * El selector de Android filtra por tipo MIME y no conoce «.crostep»: con una extensión propia en `accept` deja los
 * archivos en gris y no se pueden elegir. En nativo, si se pide una extensión, se muestran todos los archivos y la
 * validación real (cabecera, versión, firma) la hace el analizador al abrirlo.
 */
export function acceptFor(accept: string, native: boolean): string {
  if (!native) return accept;
  return accept.split(',').some((a) => a.trim().startsWith('.')) ? '' : accept;
}

export function pickFile(accept = ''): Promise<{ name: string; bytes: Uint8Array } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptFor(accept, isNative());
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      input.remove();
      if (!f) return resolve(null);
      // El límite se comprueba antes de leer a memoria (9.3.6).
      if (f.size > LIMITS.fileBytes) return reject(Object.assign(new Error('tooLarge'), { code: 'tooLarge' }));
      f.arrayBuffer().then((b) => resolve({ name: f.name, bytes: new Uint8Array(b) }), reject);
    });
    input.addEventListener('cancel', () => {
      input.remove();
      resolve(null);
    });
    document.body.append(input);
    input.click();
  });
}

/** 9.2: solo https; el dominio real se muestra antes de llamar a esta función. */
export async function openExternal(url: string): Promise<boolean> {
  const safe = safeUrl(url);
  if (!safe) return false;
  if (isNative()) await Browser.open({ url: safe });
  else window.open(safe, '_blank', 'noopener,noreferrer');
  return true;
}
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
