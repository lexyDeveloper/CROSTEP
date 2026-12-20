/** 8.10.11: el tipo se decide por contenido; se descartan metadatos y datos extra (políglotas). */
import { LIMITS } from '../core/limits.ts';
import { concat } from '../crypto/suite.ts';
import { fail } from './errors.ts';

export interface ImageInfo {
  format: 'png' | 'jpeg' | 'webp';
  width: number;
  height: number;
}
const ascii = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n));
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const u32 = (b: Uint8Array, at: number) => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
const le32 = (b: Uint8Array, at: number) => (b[at]! | (b[at + 1]! << 8) | (b[at + 2]! << 16) | (b[at + 3]! << 24)) >>> 0;

function checkSize(info: ImageInfo): ImageInfo {
  const { width, height } = info;
  if (!width || !height || width > LIMITS.imageSide || height > LIMITS.imageSide || width * height > LIMITS.imagePixels)
    fail('media', 'dimensions');
  return info;
}

function png(b: Uint8Array): { info: ImageInfo; clean: Uint8Array } {
  const keep = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS']);
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let at = 8;
  let info: ImageInfo | null = null;
  let ended = false;
  while (at + 12 <= b.length && !ended) {
    const len = u32(b, at);
    const type = ascii(b, at + 4, 4);
    if (len > b.length - at - 12) fail('media', 'png');
    if (type === 'IHDR') info = checkSize({ format: 'png', width: u32(b, at + 8), height: u32(b, at + 12) });
    if (keep.has(type)) parts.push(b.subarray(at, at + 12 + len));
    ended = type === 'IEND';
    at += 12 + len;
  }
  if (!info || !ended) return fail('media', 'png');
  return { info, clean: concat(parts) };
}

function jpeg(b: Uint8Array): { info: ImageInfo; clean: Uint8Array } {
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let at = 2;
  let info: ImageInfo | null = null;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) fail('media', 'jpeg');
    const marker = b[at + 1]!;
    if (marker === 0xff) {
      at++;
      continue;
    }
    const len = (b[at + 2]! << 8) | b[at + 3]!;
    if (len < 2 || at + 2 + len > b.length) fail('media', 'jpeg');
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      info = checkSize({ format: 'jpeg', height: (b[at + 5]! << 8) | b[at + 6]!, width: (b[at + 7]! << 8) | b[at + 8]! });
    if (marker === 0xda) {
      // Datos comprimidos: hasta el primer EOI; lo posterior se descarta.
      for (let i = at + 2 + len; i + 1 < b.length; i++)
        if (b[i] === 0xff && b[i + 1] === 0xd9) {
          parts.push(b.subarray(at, i + 2));
          if (!info) return fail('media', 'jpeg');
          return { info, clean: concat(parts) };
        }
      return fail('media', 'jpeg');
    }
    // APP1..APP15 (Exif, XMP, IPTC) y comentarios se eliminan; APP0 (JFIF) se conserva.
    if (!((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) parts.push(b.subarray(at, at + 2 + len));
    at += 2 + len;
  }
  return fail('media', 'jpeg');
}

function webp(b: Uint8Array): { info: ImageInfo; clean: Uint8Array } {
  const total = le32(b, 4) + 8;
  if (total > b.length) fail('media', 'webp');
  const chunks: Uint8Array[] = [];
  let at = 12;
  let info: ImageInfo | null = null;
  const size = (w: number, h: number) => (info ??= checkSize({ format: 'webp', width: w, height: h }));
  while (at + 8 <= total) {
    const type = ascii(b, at, 4);
    const len = le32(b, at + 4);
    const end = at + 8 + len + (len & 1);
    if (len > total - at - 8) fail('media', 'webp');
    const d = at + 8;
    if (type === 'VP8X') size(1 + (b[d + 4]! | (b[d + 5]! << 8) | (b[d + 6]! << 16)), 1 + (b[d + 7]! | (b[d + 8]! << 8) | (b[d + 9]! << 16)));
    if (type === 'VP8 ') size((b[d + 6]! | (b[d + 7]! << 8)) & 0x3fff, (b[d + 8]! | (b[d + 9]! << 8)) & 0x3fff);
    if (type === 'VP8L') {
      const bits = le32(b, d + 1);
      size((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
    if (type === 'ANIM' || type === 'ANMF') fail('media', 'animated');
    if (['VP8X', 'VP8 ', 'VP8L', 'ALPH'].includes(type)) {
      const chunk = b.slice(at, Math.min(end, total));
      if (type === 'VP8X') chunk[8] = chunk[8]! & ~0x2c; // sin ICC, Exif ni XMP
      chunks.push(chunk);
    }
    at = end;
  }
  if (!info) return fail('media', 'webp');
  const body = concat(chunks);
  const head = b.slice(0, 12);
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return { info, clean: concat([head, body]) };
}

export function sanitizeImage(b: Uint8Array, maxBytes: number = LIMITS.mediaBytes): { info: ImageInfo; clean: Uint8Array } {
  if (b.length > maxBytes) fail('media', 'size');
  if (b.length > 24 && PNG.every((x, i) => b[i] === x)) return png(b);
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return jpeg(b);
  if (b.length > 20 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return webp(b);
  return fail('media', 'type'); // SVG, GIF y cualquier otra cosa
}
