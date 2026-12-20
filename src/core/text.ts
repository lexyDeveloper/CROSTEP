// Se eliminan controles (salvo \n y \t) y marcas de dirección bidireccional (7.1).
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function cleanText(s: string): string {
  return s.normalize('NFC').replace(FORBIDDEN, '');
}

/** Aviso de homoglifos (9.2): mezcla de alfabetos latino, cirílico o griego. */
export function hasMixedScripts(s: string): boolean {
  const scripts = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u];
  return scripts.filter((r) => r.test(s)).length > 1;
}

/** 11.7: nombre de archivo saneado. */
export function safeFileName(s: string, fallback = 'patron'): string {
  const out = cleanText(s)
    .replace(/[^\p{L}\p{N} ._-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '')
    .slice(0, 80);
  return out || fallback;
}

/** 9.2: solo https. Devuelve la URL normalizada o null. */
export function safeUrl(s: string): string | null {
  if (!s || s.length > 500) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

export const colorToHex = (c: number): string => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
export function hexToColor(s: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(s.trim());
  return m ? parseInt(m[1]!, 16) : null;
}
