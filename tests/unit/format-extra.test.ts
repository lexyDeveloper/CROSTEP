/** Cobertura de formato: imágenes, exportaciones legibles, plantillas, bibliotecas, identidad y confianza. */
import { describe, expect, it } from 'vitest';
import { sanitizeImage } from '../../src/format/media.ts';
import { csvCell, paletteCsv, plainText, readableJson, toCsv } from '../../src/format/exports.ts';
import {
  classifyAuthor, exportIdentity, exportLibrary, exportProject, exportTemplate, importIdentity, importLibrary,
  importProject, importTemplate, knownFrom, type KnownAuthor,
} from '../../src/format/crostep.ts';
import * as C from '../../src/crypto/suite.ts';
import { newDesign } from '../../src/pdf/defaults.ts';
import { newId } from '../../src/core/ids.ts';

const defaultDesign = () => newDesign('classic', sample());
import { sample } from './helpers.ts';

const KDF = { memoryKiB: 19 * 1024, iterations: 1, parallelism: 1 } as const;
const bytes = (...n: number[]) => Uint8Array.from(n);
const asc = (s: string) => [...s].map((c) => c.charCodeAt(0));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const pngChunk = (type: string, data: number[]) => [...be32(data.length), ...asc(type), ...data, 0, 0, 0, 0];
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ihdr = (w: number, h: number) => pngChunk('IHDR', [...be32(w), ...be32(h), 8, 2, 0, 0, 0]);
const mkPng = (w: number, h: number, extra: number[] = []) =>
  bytes(...PNG_SIG, ...ihdr(w, h), ...extra, ...pngChunk('IDAT', [1, 2, 3]), ...pngChunk('IEND', []));

describe('imágenes: tipo por contenido y saneamiento', () => {
  it('PNG: conserva lo necesario y elimina chunks de texto y metadatos', () => {
    const r = sanitizeImage(mkPng(10, 20, pngChunk('tEXt', asc('k\0secreto'))));
    expect(r.info).toEqual({ format: 'png', width: 10, height: 20 });
    expect(new TextDecoder('latin1').decode(r.clean)).not.toContain('secreto');
  });
  it('PNG: rechaza truncado, sin IEND, sin IHDR y dimensiones excesivas', () => {
    expect(() => sanitizeImage(mkPng(10, 20).subarray(0, 40))).toThrow();
    expect(() => sanitizeImage(bytes(...PNG_SIG, ...ihdr(5, 5), ...pngChunk('IDAT', [1])))).toThrow();
    expect(() => sanitizeImage(bytes(...PNG_SIG, ...pngChunk('IDAT', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), ...pngChunk('IEND', [])))).toThrow();
    expect(() => sanitizeImage(mkPng(0, 5))).toThrow();
    expect(() => sanitizeImage(mkPng(100000, 100000))).toThrow();
  });
  const jpegBytes = (withExif: boolean, trailing: number[] = [], eoi = true) =>
    bytes(
      0xff, 0xd8,
      0xff, 0xe0, 0, 4, 0x4a, 0x46,
      ...(withExif ? [0xff, 0xe1, 0, 8, ...asc('Exif'), 0, 0] : []),
      0xff, 0xfe, 0, 5, 0x61, 0x62, 0x63,
      0xff, 0xff, // relleno
      0xff, 0xc0, 0, 11, 8, 0, 30, 0, 40, 1, 1, 0x11, 0,
      0xff, 0xda, 0, 4, 1, 2, 0x11, 0x22, 0x33,
      ...(eoi ? [0xff, 0xd9] : []), ...trailing,
    );
  it('JPEG: quita Exif y comentarios, descarta datos posteriores al EOI', () => {
    const r = sanitizeImage(jpegBytes(true, asc('<?php evil')));
    expect(r.info).toEqual({ format: 'jpeg', width: 40, height: 30 });
    const s = new TextDecoder('latin1').decode(r.clean);
    expect(s).not.toContain('Exif');
    expect(s).not.toContain('evil');
    expect(s).not.toContain('abc');
  });
  it('JPEG: rechaza sin EOI, marcador inválido, longitud falsa y sin cabecera de tamaño', () => {
    expect(() => sanitizeImage(jpegBytes(false, [], false))).toThrow();
    expect(() => sanitizeImage(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0x12, 0x34, 0, 0))).toThrow();
    expect(() => sanitizeImage(bytes(0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 0, 0, 0, 0))).toThrow();
    expect(() => sanitizeImage(bytes(0xff, 0xd8, 0xff, 0xda, 0, 4, 1, 2, 0xff, 0xd9, 0))).toThrow();
    expect(() => sanitizeImage(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0))).toThrow();
  });
  const riff = (chunks: number[], total?: number) => {
    const body = [...asc('WEBP'), ...chunks];
    return bytes(...asc('RIFF'), ...le32(total ?? body.length), ...body);
  };
  const wchunk = (type: string, data: number[]) => [...asc(type), ...le32(data.length), ...data, ...(data.length & 1 ? [0] : [])];
  it('WebP: VP8X, VP8 y VP8L; quita ICC/Exif/XMP', () => {
    const w = 24, h = 12;
    const vp8x = wchunk('VP8X', [0x2c, 0, 0, 0, (w - 1) & 255, 0, 0, (h - 1) & 255, 0, 0]);
    const r = sanitizeImage(riff([...vp8x, ...wchunk('EXIF', asc('secreto!')), ...wchunk('VP8 ', new Array(10).fill(0).map((_, i) => (i === 6 ? 24 : i === 8 ? 12 : 0)))]));
    expect(r.info).toMatchObject({ format: 'webp', width: 24, height: 12 });
    expect(new TextDecoder('latin1').decode(r.clean)).not.toContain('secreto');
    expect(r.clean[20]! & 0x2c).toBe(0);
    const bits = (7 - 1) | ((9 - 1) << 14);
    const l = sanitizeImage(riff(wchunk('VP8L', [0x2f, ...le32(bits)])));
    expect(l.info).toMatchObject({ width: 7, height: 9 });
    const v = sanitizeImage(riff(wchunk('VP8 ', [0, 0, 0, 0, 0, 0, 5, 0, 6, 0])));
    expect(v.info).toMatchObject({ width: 5, height: 6 });
  });
  it('WebP: rechaza animado, truncado, sin tamaño y longitud de chunk falsa', () => {
    expect(() => sanitizeImage(riff([...wchunk('ANIM', [0, 0, 0, 0, 0, 0]), ...wchunk('VP8L', [0x2f, 0, 0, 0, 0])]))).toThrow();
    expect(() => sanitizeImage(riff(wchunk('VP8L', [0x2f, 0, 0, 0, 0]), 9999))).toThrow();
    expect(() => sanitizeImage(riff(wchunk('XXXX', [1, 2, 3, 4, 5, 6, 7, 8])))).toThrow();
    expect(() => sanitizeImage(bytes(...asc('RIFF'), ...le32(40), ...asc('WEBP'), ...asc('VP8L'), ...le32(0xffffff), 0, 0, 0, 0, 0, 0, 0, 0))).toThrow();
  });
  it('rechaza SVG, GIF, vacíos y archivos demasiado grandes', () => {
    expect(() => sanitizeImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'))).toThrow();
    expect(() => sanitizeImage(new TextEncoder().encode('GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00;;;;;;;;;;;;;;'))).toThrow();
    expect(() => sanitizeImage(new Uint8Array(0))).toThrow();
    expect(() => sanitizeImage(mkPng(4, 4), 10)).toThrow();
  });
});

describe('exportaciones legibles', () => {
  it('csvCell neutraliza la inyección de fórmulas y escapa comillas', () => {
    for (const c of ['=1+1', '+SUM(A1)', '-2', '@cmd', '\tx', '\rx']) expect(csvCell(c)).toBe(`"'${c}"`);
    expect(csvCell('di "hola"')).toBe('"di ""hola"""');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
    expect(csvCell(12)).toBe('"12"');
  });
  it('toCsv une filas con CRLF', () => expect(toCsv([[1, 'a'], [2, '=b']])).toBe('"1","a"\r\n"2","\'=b"'));
  it('paletteCsv, plainText y readableJson reflejan el patrón', () => {
    const p = sample();
    p.palette[0]!.colorName = '=Rojo';
    const csv = paletteCsv(p);
    expect(csv.split('\r\n')[0]).toContain('alias');
    expect(csv).toContain(`"'=Rojo"`);
    const txt = plainText(p);
    expect(txt).toContain(p.title);
    expect(txt).toContain(p.author.displayName);
    expect(JSON.parse(readableJson(p)).title).toBe(p.title);
  });
});

describe('plantillas, bibliotecas e identidad', () => {
  it('plantilla de diseño: ida y vuelta y rechazo de tipo equivocado', async () => {
    const design = defaultDesign();
    const out = await importTemplate(await exportTemplate({ name: 'Mi plantilla', design }));
    expect(out.name).toBe('Mi plantilla');
    expect(out.design?.blocks.length).toBe(design.blocks.length);
    expect(out.pattern).toBeUndefined();
    await expect(importTemplate(await exportLibrary([], []))).rejects.toThrow();
    await expect(exportTemplate({ name: 'vacía' }).then(importTemplate)).rejects.toThrow();
  });
  it('plantilla de patrón: ida y vuelta', async () => {
    const p = sample();
    const out = await importTemplate(await exportTemplate({ name: 'Osito', pattern: p }));
    expect(out.pattern?.title).toBe(p.title);
    expect(out.pattern?.pieces.length).toBe(p.pieces.length);
  });
  it('biblioteca: ida y vuelta, firmada y con firma alterada', async () => {
    const yarns = [{ id: newId(), brand: 'Marca', name: 'Algodón', fiber: 'algodon', weight: 3, metersPerSkein: 100, gramsPerSkein: 50, colorName: 'Rojo', color: 0xff0000, lot: 'L1', stock: 2, location: 'A' }] as never[];
    const sk = C.newSecretKey();
    const file = await exportLibrary(yarns, [], sk);
    const out = await importLibrary(file);
    expect(out.yarns).toHaveLength(1);
    expect(out.stitches).toEqual([]);
    const bad = file.slice();
    bad[bad.length - 5]! ^= 1;
    await expect(importLibrary(bad)).rejects.toThrow();
    await expect(importLibrary(await exportTemplate({ name: 'x', design: defaultDesign() }))).rejects.toThrow();
  });
  it('identidad sin clave privada: exporta sin contraseña', async () => {
    const sk = C.newSecretKey();
    const profile = { ...sample().author, publicKey: C.toBase64Url(C.publicKeyOf(sk)) };
    const out = await importIdentity(await exportIdentity({ profile }));
    expect(out.secretKey).toBeUndefined();
    expect(out.fingerprint).toMatch(/\S/);
    const anon = await importIdentity(await exportIdentity({ profile: { ...profile, publicKey: '' } }));
    expect(anon.fingerprint).toBe('');
  });
  it('identidad con clave privada: exige contraseña, la devuelve sellada y verifica la correspondencia', async () => {
    const sk = C.newSecretKey();
    const profile = { ...sample().author, publicKey: C.toBase64Url(C.publicKeyOf(sk)) };
    await expect(exportIdentity({ profile, secretKey: sk })).rejects.toThrow('passwordRequired');
    const file = await exportIdentity({ profile, secretKey: sk }, 'contraseña larga ñ', KDF);
    const out = await importIdentity(file, 'contraseña larga ñ');
    expect(out.secretKey).toEqual(sk);
    await expect(importIdentity(file, 'otra')).rejects.toThrow();
    await expect(importIdentity(file)).rejects.toThrow();
    const other = { ...profile, publicKey: C.toBase64Url(C.publicKeyOf(C.newSecretKey())) };
    await expect(importIdentity(await exportIdentity({ profile: other, secretKey: sk }, 'pw-123456', KDF), 'pw-123456')).rejects.toThrow();
  });
});

describe('confianza en autores (8.7.5)', () => {
  const mk = async (name: string, trust: KnownAuthor['trust'], sk = C.newSecretKey()) => {
    const publicKey = C.toBase64Url(C.publicKeyOf(sk));
    return { sk, publicKey, fingerprint: await C.fingerprint(C.publicKeyOf(sk)), author: knownFrom(name, { publicKey, fingerprint: 'fp' }, trust) };
  };
  it('clasifica los ocho estados', async () => {
    const a = await mk('Ana', 'trusted');
    const sig = { valid: true, publicKey: a.publicKey, fingerprint: a.fingerprint };
    expect(classifyAuthor(null, 'Ana', [])).toBe('unsigned');
    expect(classifyAuthor({ ...sig, valid: false }, 'Ana', [a.author])).toBe('invalid');
    expect(classifyAuthor(sig, 'Ana', [a.author])).toBe('trusted');
    expect(classifyAuthor(sig, 'Ana', [{ ...a.author, trust: 'seen' }])).toBe('known');
    expect(classifyAuthor(sig, 'Ana', [{ ...a.author, trust: 'blocked' }])).toBe('blocked');
    expect(classifyAuthor(sig, 'Nadie', [])).toBe('unknown');
    const b = await mk('  ANA ', 'seen');
    expect(classifyAuthor({ ...sig, publicKey: C.toBase64Url(C.publicKeyOf(C.newSecretKey())) }, 'ana', [b.author])).toBe('changed');
    const next = C.newSecretKey();
    const rot = C.rotate(a.sk, C.publicKeyOf(next), '2026-01-01');
    const nsig = { valid: true, publicKey: C.toBase64Url(C.publicKeyOf(next)), fingerprint: 'x' };
    expect(classifyAuthor(nsig, 'Ana', [a.author], rot)).toBe('rotated');
    expect(classifyAuthor(nsig, 'Ana', [{ ...a.author, trust: 'blocked' }], rot)).toBe('changed');
  });
  it('knownFrom crea un registro con id nuevo', () => {
    const k1 = knownFrom('A', { publicKey: 'p', fingerprint: 'f' }, 'seen');
    const k2 = knownFrom('A', { publicKey: 'p', fingerprint: 'f' }, 'seen');
    expect(k1.id).not.toBe(k2.id);
    expect(k1).toMatchObject({ name: 'A', publicKey: 'p', fingerprint: 'f', trust: 'seen' });
  });
});

describe('proyecto: comprador y miniatura', () => {
  it('conserva comprador y firma al volver a abrir', async () => {
    const sk = C.newSecretKey();
    const file = await exportProject(sample(), {}, { secretKey: sk, buyer: 'Marta', showMeta: true });
    const out = await importProject(file);
    expect(out.buyer).toBe('Marta');
    expect(out.signature?.valid).toBe(true);
  });
});

describe('deepClone (regresión: DataCloneError con proxies de Svelte)', () => {
  it('copia objetos envueltos en Proxy y no comparte referencias', async () => {
    const { deepClone } = await import('../../src/core/clone.ts');
    const raw = { a: [{ k: 1 }], b: { c: 'x' } };
    const proxy = new Proxy(raw, {});
    expect(() => structuredClone(proxy)).toThrow();
    const copy = deepClone(proxy);
    expect(copy).toEqual(raw);
    copy.a[0]!.k = 9;
    expect(raw.a[0]!.k).toBe(1);
  });
});
