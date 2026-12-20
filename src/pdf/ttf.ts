/**
 * Lector mínimo de TrueType que cumple la parte de la interfaz de fontkit que usa pdf-lib para incrustar fuentes.
 * Sustituye a @pdf-lib/fontkit (~1,2 MB sin comprimir) porque solo incrustamos las tres variantes de Atkinson
 * Hyperlegible, que ya son subconjuntos Latin con contornos TrueType (glyf). Ver docs/decisiones/ADR02-ttf-minimo.md.
 * No soporta: CFF, colecciones .ttc, kerning ni ligaduras (Atkinson no las necesita para el texto de los patrones).
 */
export interface MiniGlyph { id: number; codePoints: number[]; advanceWidth: number }
export interface MiniFont {
  postscriptName: string; unitsPerEm: number; ascent: number; descent: number; capHeight: number; xHeight: number; italicAngle: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number }; cff: boolean; characterSet: number[];
  head: { macStyle: { italic: boolean } }; post: { isFixedPitch: boolean };
  glyphForCodePoint(cp: number): MiniGlyph; layout(text: string): { glyphs: MiniGlyph[] };
}

function fail(why: string): never { throw new Error(`TTF_INVALID: ${why}`); }

export function parseTtf(bytes: Uint8Array): MiniFont {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (o: number) => (o + 2 <= v.byteLength ? v.getUint16(o) : fail('fuera de rango'));
  const i16 = (o: number) => (o + 2 <= v.byteLength ? v.getInt16(o) : fail('fuera de rango'));
  const u32 = (o: number) => (o + 4 <= v.byteLength ? v.getUint32(o) : fail('fuera de rango'));
  const tag = u32(0);
  if (tag !== 0x00010000 && tag !== 0x74727565) fail('no es TrueType con contornos glyf');
  const tables = new Map<string, number>();
  const n = u16(4);
  if (n > 64) fail('demasiadas tablas');
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tables.set(String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)), u32(o + 8));
  }
  const T = (name: string) => tables.get(name) ?? fail(`falta la tabla ${name}`);
  if (tables.has('CFF ')) fail('CFF no soportado');
  const head = T('head'), hhea = T('hhea'), maxp = T('maxp'), hmtx = T('hmtx'), cmap = T('cmap');
  const unitsPerEm = u16(head + 18);
  if (unitsPerEm < 16 || unitsPerEm > 16384) fail('unitsPerEm');
  const numGlyphs = u16(maxp + 4), numH = u16(hhea + 34);
  if (numH < 1 || numH > numGlyphs) fail('hmtx');
  const adv = (g: number) => u16(hmtx + 4 * Math.min(g, numH - 1));

  // cmap: formato 4 (BMP) o 12, subtabla Unicode
  const map = new Map<number, number>();
  const nt = u16(cmap + 2);
  let sub = -1;
  for (let i = 0; i < nt; i++) {
    const pid = u16(cmap + 4 + i * 8), eid = u16(cmap + 6 + i * 8), off = u32(cmap + 8 + i * 8);
    if ((pid === 3 && (eid === 1 || eid === 10)) || pid === 0) { if (sub < 0 || (pid === 3 && eid === 10)) sub = cmap + off; }
  }
  if (sub < 0) fail('sin cmap Unicode');
  const fmt = u16(sub);
  if (fmt === 4) {
    const segX2 = u16(sub + 6), end = sub + 14, start = end + segX2 + 2, delta = start + segX2, range = delta + segX2;
    for (let s = 0; s < segX2; s += 2) {
      const e = u16(end + s), b = u16(start + s), d = i16(delta + s), r = u16(range + s);
      for (let c = b; c <= e && c !== 0xffff; c++) {
        let g: number;
        if (r === 0) g = (c + d) & 0xffff;
        else { g = u16(range + s + r + (c - b) * 2); if (g !== 0) g = (g + d) & 0xffff; }
        if (g > 0 && g < numGlyphs) map.set(c, g);
      }
    }
  } else if (fmt === 12) {
    const groups = u32(sub + 12);
    if (groups > 100000) fail('cmap enorme');
    for (let i = 0; i < groups; i++) {
      const o = sub + 16 + i * 12, a = u32(o), b = u32(o + 4), g0 = u32(o + 8);
      if (b - a > 0x10ffff) fail('cmap rango');
      for (let c = a; c <= b; c++) { const g = g0 + (c - a); if (g > 0 && g < numGlyphs) map.set(c, g); }
    }
  } else fail(`cmap formato ${fmt}`);

  // nombre PostScript (id 6)
  let ps = 'Font';
  const name = tables.get('name');
  if (name !== undefined) {
    const cnt = u16(name + 2), str = name + u16(name + 4);
    for (let i = 0; i < cnt; i++) {
      const o = name + 6 + i * 12;
      if (u16(o + 6) !== 6) continue;
      const len = u16(o + 8), off = str + u16(o + 10), uni = u16(o) === 3 || u16(o) === 0;
      let s = '';
      for (let k = 0; k < len; k += uni ? 2 : 1) s += String.fromCharCode(uni ? u16(off + k) : v.getUint8(off + k));
      ps = s.replace(/[^A-Za-z0-9-]/g, '') || 'Font'; break;
    }
  }
  const os2 = tables.get('OS/2'), post = tables.get('post');
  const os2v = os2 !== undefined ? u16(os2) : 0;
  const macStyle = u16(head + 44);
  const cache = new Map<number, MiniGlyph>();
  const glyphFor = (cp: number): MiniGlyph => {
    let g = cache.get(cp);
    if (!g) { const id = map.get(cp) ?? 0; g = { id, codePoints: [cp], advanceWidth: adv(id) }; cache.set(cp, g); }
    return g;
  };
  return {
    postscriptName: ps, unitsPerEm,
    ascent: i16(hhea + 4), descent: i16(hhea + 6),
    capHeight: os2 !== undefined && os2v >= 2 ? i16(os2 + 88) : 0, xHeight: os2 !== undefined && os2v >= 2 ? i16(os2 + 86) : 0,
    italicAngle: post !== undefined ? v.getInt32(post + 4) / 65536 : 0,
    bbox: { minX: i16(head + 36), minY: i16(head + 38), maxX: i16(head + 40), maxY: i16(head + 42) },
    cff: false, characterSet: [...map.keys()].sort((a, b) => a - b),
    head: { macStyle: { italic: (macStyle & 2) !== 0 } },
    post: { isFixedPitch: post !== undefined && u32(post + 12) !== 0 },
    glyphForCodePoint: glyphFor,
    layout: (text: string) => ({ glyphs: [...text].map((ch) => glyphFor(ch.codePointAt(0)!)) }),
  };
}

/** Objeto compatible con `PDFDocument.registerFontkit`. */
export const miniFontkit = { create: (bytes: Uint8Array) => parseTtf(bytes) } as never;
