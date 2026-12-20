/** 16.4: banco de archivos hostiles. Cada caso termina en rechazo o saneamiento, nunca en caída. */
import { deflateSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { encodeCbor, decodeCbor } from '../../src/format/cbor.ts';
import { inflateCapped, MAGIC, peek, readContainer, writeContainer, type Entry } from '../../src/format/container.ts';
import * as F from '../../src/format/crostep.ts';
import { csvCell } from '../../src/format/exports.ts';
import { importLegacyJson } from '../../src/format/legacy.ts';
import { sanitizeImage } from '../../src/format/media.ts';
import { toWire } from '../../src/format/wire.ts';
import { concat, newSecretKey, publicKeyOf, rotate, toBase64Url } from '../../src/crypto/suite.ts';
import { checkPassword, passphrase, WORD_COUNT } from '../../src/crypto/password.ts';
import { safeUrl } from '../../src/core/text.ts';
import { paletteEntry, emptyAuthor } from '../../src/core/project.ts';
import { sample } from '../unit/helpers.ts';
import { jpegWithExif, pngBytes } from './fixtures.ts';

const KDF = { memoryKiB: 19 * 1024, iterations: 1, parallelism: 1 };
const code = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    await (typeof p === 'function' ? p() : p);
  } catch (e) {
    return (e as { code?: string }).code ?? `no-controlado:${(e as Error).message}`;
  }
  return 'aceptado';
};
const u32 = (n: number) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
function withFooter(body: Uint8Array): Uint8Array {
  const f = new Uint8Array(8);
  new DataView(f.buffer).setBigUint64(0, BigInt(body.length + 8));
  return concat([body, f]);
}
/** Archivo con encabezado arbitrario. */
function forge(header: unknown, flags = 0, rest = new Uint8Array(4), hlen?: number): Uint8Array {
  const h = header instanceof Uint8Array ? header : encodeCbor(header);
  return withFooter(concat([MAGIC, new Uint8Array([1, 0, 0, flags]), u32(hlen ?? h.length), h, rest]));
}
const baseHeader = { type: 'project', suite: 1, chunkSize: 65536, compression: 'none', created: 'x', critical: [] };
/** Contenedor válido con un proyecto arbitrario (no validado al escribir). */
const craft = (pattern: unknown, extra: Entry[] = []) =>
  writeContainer({ type: 'project', entries: [{ type: 'pattern', format: 'cbor', data: encodeCbor(pattern) }, ...extra] });
const load = (file: Uint8Array) => F.importProject(file);
const wire = (mutate: (p: Record<string, any>) => void) => {
  const p = toWire(sample()) as Record<string, any>;
  const copy = structuredClone(p);
  mutate(copy);
  return craft(copy);
};

describe('contenedor hostil', () => {
  it('archivo vacío, ajeno, de versión futura, banderas desconocidas y demasiado grande', async () => {
    expect(await code(load(new Uint8Array()))).toBe('empty');
    expect(await code(load(new TextEncoder().encode('PK\u0003\u0004 esto es un zip cualquiera, no crostep')))).toBe('notCrostep');
    const ok = forge(baseHeader);
    const future = ok.slice();
    future[8] = 2;
    expect(await code(load(future))).toBe('version');
    expect(await code(load(forge(baseHeader, 0x80)))).toBe('flags');
    expect(await code(load(new Uint8Array(50 * 1024 * 1024 + 1)))).toBe('tooLarge');
  });
  it('encabezado gigantesco, suite desconocida, extensión crítica y Argon2 extremo', async () => {
    expect(await code(load(forge(baseHeader, 0, new Uint8Array(4), 0xffffffff)))).toBe('header');
    expect(await code(load(forge({ ...baseHeader, suite: 9 })))).toBe('suite');
    expect(await code(load(forge({ ...baseHeader, critical: ['nueva'] })))).toBe('extension');
    for (const kdf of [{ memoryKiB: 4 * 1024 * 1024, iterations: 3 }, { memoryKiB: 65536, iterations: 1000 }, { memoryKiB: 8, iterations: 1 }])
      expect(await code(load(forge({ ...baseHeader, kdf: { ...kdf, parallelism: 1, salt: new Uint8Array(16) }, noncePrefix: new Uint8Array(4) }, 1)))).toBe('kdfRange');
  });
  it('CBOR con claves duplicadas, etiquetas, indefinidos, anidamiento de 10 000 niveles y contaminación', async () => {
    expect(await code(() => decodeCbor(new Uint8Array([0xa2, 0x61, 0x61, 1, 0x61, 0x61, 2])))).toBe('header');
    expect(await code(() => decodeCbor(new Uint8Array([0xc1, 0x01])))).toBe('header');
    expect(await code(() => decodeCbor(new Uint8Array([0x9f, 0x01, 0xff])))).toBe('header');
    expect(await code(() => decodeCbor(new Uint8Array(10_001).fill(0x81)))).toBe('limit');
    expect(await code(() => decodeCbor(new Uint8Array([0x9b, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])))).toBe('header');
    for (const key of ['__proto__', 'constructor', 'prototype'])
      expect(await code(() => decodeCbor(encodeCbor(new Map([[key, { polluted: true }]]))))).toBe('forbiddenKey');
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });
  it('bloques truncados, reordenados y manifiesto con hashes falsos', async () => {
    const big = new Uint8Array(200_000);
    for (let at = 0; at < big.length; at += 65536) crypto.getRandomValues(big.subarray(at, at + 65536));
    const file = await writeContainer({ type: 'project', entries: [{ type: 'pattern', format: 'cbor', data: big }], password: 'frase de prueba larga', kdf: KDF, chunkSize: 65536, compress: false });
    expect((await readContainer(file, 'frase de prueba larga')).entries[0]!.data).toEqual(big);
    expect(await code(load(file.slice(0, file.length - 100)))).toBe('truncated');
    const start = 16 + new DataView(file.buffer).getUint32(12);
    const size = 4 + 65536 + 16;
    const swapped = file.slice();
    swapped.set(file.subarray(start + size, start + 2 * size), start);
    swapped.set(file.subarray(start, start + size), start + size);
    expect(await code(F.importProject(swapped, 'frase de prueba larga'))).toBe('password');
    // Quitar el último bloque y corregir el pie sigue detectándose (AAD de bloque final).
    const cut = withFooter(file.slice(0, start + 2 * size));
    expect(await code(F.importProject(cut, 'frase de prueba larga'))).toBe('truncated');
    expect(await code(F.importProject(file, 'otra contraseña distinta'))).toBe('password');
    expect(await code(F.importProject(file))).toBe('passwordRequired');

    const data = new Uint8Array([1, 2, 3]);
    const manifest = encodeCbor({ entries: [{ id: 0, type: 'pattern', size: 3, sha256: new Uint8Array(32), format: 'cbor' }] });
    const body = encodeCbor({ m: manifest, e: [data] });
    expect(await code(load(forge(baseHeader, 0, concat([u32(0x80000000 + body.length), body]))))).toBe('manifest');
  });
  it('compresión 5 000 a 1 y texto de 10 MB', async () => {
    const bomb = deflateSync(new Uint8Array(20 * 1024 * 1024), { level: 9 });
    expect(await code(() => inflateCapped(bomb))).toBe('bomb');
    const header = { ...baseHeader, compression: 'deflate' };
    expect(await code(load(forge(header, 4, concat([u32(0x80000000 + bomb.length), bomb]))))).toBe('bomb');
    const huge = toWire(sample()) as Record<string, unknown>;
    huge['title'] = 'a'.repeat(10 * 1024 * 1024);
    expect(await code(load(await craft(huge)))).toMatch(/schema|bomb/);
  });
});

describe('proyecto hostil', () => {
  const cases: [string, (p: Record<string, any>) => void, RegExp][] = [
    ['5 millones de puntos', (p) => { p.pieces[0].rounds[0].instructions = [{ kind: 'group', repeat: 999, d: 0 }, { kind: 'stitch', stitchId: 'sc', count: 999, placement: 'next', loop: 'both', d: 1 }]; }, /limit/],
    ['anidamiento de grupos', (p) => { p.pieces[0].rounds[0].instructions = [0, 1, 2, 3].map((d) => ({ kind: 'group', repeat: 2, d })); }, /limit/],
    ['número negativo', (p) => { p.pieces[0].quantity = -4; }, /schema/],
    ['número desbordado', (p) => { p.revision = 2 ** 52; }, /schema/],
    ['color con texto', (p) => { p.palette[0].color = 'red;background:url(x)'; }, /schema/],
    ['URL javascript:', (p) => { p.author.website = 'javascript:alert(1)'; }, /schema/],
    ['referencia rota', (p) => { p.pieces[0].startColor = 'f'.repeat(32); }, /semantic/],
    ['miles de piezas', (p) => { p.pieces = Array.from({ length: 1000 }, () => p.pieces[0]); }, /schema/],
    ['ciclo de ensamble', (p) => {
      const [a, b] = p.pieces;
      const anchor = { id: '1'.repeat(32), roundNumber: 1, angle: 0, offset: 0 };
      a.anchors = [anchor]; b.anchors = [anchor];
      const join = (id: string, c: string, q: string) => ({ id: id.repeat(32), childPiece: c, childAnchor: anchor.id, parentPiece: q, parentAnchor: anchor.id, joinType: 'sew', rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order: 0 });
      p.joins = [join('2', a.id, b.id), join('3', b.id, a.id)];
    }, /semantic/],
  ];
  it.each(cases)('%s', async (_name, mutate, expected) => {
    expect(await code(load(await wire(mutate)))).toMatch(expected);
  });
  it('texto con HTML y bidireccionales se conserva como texto y sin controles', async () => {
    const r = await load(await wire((p) => { p.pieces[0].name = '<img src=x onerror=alert(1)>‮'; p.sorpresa = { a: 1 }; }));
    expect(r.pattern.pieces[0]!.name).toBe('<img src=x onerror=alert(1)>');
    expect(r.dropped).toEqual(['sorpresa']);
  });
  it('tipo de entrada desconocido se descarta', async () => {
    const file = await craft(toWire(sample()), [{ type: 'script' as never, format: 'js', data: new TextEncoder().encode('alert(1)') }]);
    expect((await readContainer(file)).entries.map((e) => e.type)).toEqual(['pattern']);
  });
});

describe('medios', () => {
  it('rechaza SVG, dimensiones enormes y basura', async () => {
    expect(await code(() => sanitizeImage(new TextEncoder().encode('<svg onload="alert(1)" xmlns="http://www.w3.org/2000/svg"/>')))).toBe('media');
    expect(await code(() => sanitizeImage(pngBytes(60_000, 60_000)))).toBe('media');
    expect(await code(() => sanitizeImage(crypto.getRandomValues(new Uint8Array(500))))).toBe('media');
  });
  it('elimina ubicación Exif y datos políglotas', () => {
    const dirty = jpegWithExif('GPSLatitude=20.12');
    expect(new TextDecoder().decode(dirty)).toContain('GPSLatitude');
    const clean = new TextDecoder().decode(sanitizeImage(concat([dirty, new TextEncoder().encode('PK\u0003\u0004payload')])).clean);
    expect(clean).not.toContain('GPSLatitude');
    expect(clean).not.toContain('payload');
    const png = sanitizeImage(concat([pngBytes(4, 4), new TextEncoder().encode('<script>')])).clean;
    expect(new TextDecoder().decode(png)).not.toContain('<script>');
  });
  it('viaja con el proyecto, limpio y con hash', async () => {
    const p = sample();
    const id = 'a'.repeat(32);
    p.media = [{ id, type: 'image', format: 'jpeg', width: 1, height: 1, bytes: 1, alt: 'foto', sha256: '0'.repeat(64) }];
    const file = await F.exportProject(p, { [id]: jpegWithExif('GPS') });
    const back = await load(file);
    expect(back.pattern.media[0]).toMatchObject({ width: 8, height: 8 });
    expect(new TextDecoder().decode(back.media[id]!)).not.toContain('GPS');
  });
});

describe('autoría, identidad, plantillas y bibliotecas', () => {
  it('detecta suplantación, confianza y rotación', async () => {
    const real = newSecretKey();
    const p = sample();
    const sig = (await load(await F.exportProject(p, {}, { secretKey: real }))).signature!;
    expect(sig.valid).toBe(true);
    expect(sig.fingerprint).toMatch(/^([0-9A-F]{4} ){7}[0-9A-F]{4}$/);
    const known = [F.knownFrom('Lexy', sig, 'trusted')];
    expect(F.classifyAuthor(sig, 'Lexy', known)).toBe('trusted');
    const fake = (await load(await F.exportProject(p, {}, { secretKey: newSecretKey() }))).signature!;
    expect(F.classifyAuthor(fake, 'lexy ', known)).toBe('changed');
    expect(F.classifyAuthor(fake, 'otra', known)).toBe('unknown');
    expect(F.classifyAuthor(null, 'x', known)).toBe('unsigned');
    const next = newSecretKey();
    const rotation = rotate(real, publicKeyOf(next), '2026-12-14');
    const r = await load(await F.exportProject(p, {}, { secretKey: next, rotation }));
    expect(F.classifyAuthor(r.signature, 'Lexy', known, r.rotation)).toBe('rotated');
  });
  it('copia de comprador y metadatos visibles solo si se pide', async () => {
    const p = sample();
    const file = await F.exportProject(p, {}, { password: 'frase de prueba larga', buyer: 'C-123', kdf: KDF });
    expect(peek(file).header.meta).toBeUndefined();
    expect(new TextDecoder().decode(file)).not.toContain(p.title);
    expect((await F.importProject(file, 'frase de prueba larga')).buyer).toBe('C-123');
  });
  it('identidad solo sellada; plantillas y bibliotecas van y vuelven', async () => {
    const secretKey = newSecretKey();
    const profile = { ...emptyAuthor('Lexy'), publicKey: toBase64Url(publicKeyOf(secretKey)) };
    await expect(F.exportIdentity({ profile, secretKey })).rejects.toThrow();
    const file = await F.exportIdentity({ profile, secretKey }, 'frase de prueba larga', KDF);
    expect((await F.importIdentity(file, 'frase de prueba larga')).secretKey).toEqual(secretKey);
    expect((await F.importIdentity(await F.exportIdentity({ profile }))).secretKey).toBeUndefined();
    const t = await F.importTemplate(await F.exportTemplate({ name: 'mía', pattern: sample() }));
    expect(t.pattern!.pieces).toHaveLength(3);
    const yarn = { id: 'b'.repeat(32), brand: 'M', name: 'Algodón', fiber: 'algodon' as const, weight: 3, metersPerSkein: 120, gramsPerSkein: 50, colorName: 'rojo', color: 1, lot: '', stock: 2, location: '' };
    expect((await F.importLibrary(await F.exportLibrary([yarn], []))).yarns).toEqual([yarn]);
  });
  it('no exporta un modelo con referencias rotas', async () => {
    const p = sample();
    p.palette = [paletteEntry('otro', 1)];
    expect(await code(F.exportProject(p, {}))).toBe('semantic');
  });
  it('contraseñas y CSV', () => {
    expect(checkPassword('corta')).toBe('short');
    expect(checkPassword('password123')).toBe('common');
    expect(checkPassword('x'.repeat(129))).toBe('long');
    expect(checkPassword(passphrase())).toBeNull();
    expect(WORD_COUNT).toBe(256);
    for (const s of ['=1+1', '+a', '-a', '@a']) expect(csvCell(s).startsWith("\"'")).toBe(true);
    expect(safeUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('JSON del prototipo (7.6)', () => {
  const v2 = {
    version: '2.0', app: 'Crostep', piezaActivaId: 'pieza_1',
    autoria: { titulo: 'Cactus', autor: 'Lexy', fecha: '2026-11-02', ganchillo: '2.5 mm / algodón', notas: 'en espiral' },
    paletaHilos: [{ id: 'h1', nombre: 'Verde', hex: '#6ec4a7' }, { id: 'h2', nombre: '<b>Rosa</b>', hex: 'red;x' }],
    piezas: [{
      id: 'pieza_1', nombre: 'Cuerpo', cantidad: 2, colorInicialId: 'h1',
      vueltas: [
        { numero: 1, instrucciones: [{ tipo_punto: 'Anillo Mágico (am)', cantidad: 6, colorId: 'h1' }] },
        { numero: 2, nota: 'n', instrucciones: [{ tipo_punto: 'Aumento (aum)', cantidad: 6 }] },
        { numero: 3, instrucciones: [{ repeticiones: 6, elementos: [{ tipo_punto: 'Punto Bajo (pb)', cantidad: 1 }, { tipo_punto: 'Aumento (aum)', cantidad: 1, colorId: 'h2' }] }] },
      ],
    }],
  };
  it('convierte v2 con advertencias', () => {
    const { pattern, warnings } = importLegacyJson(JSON.stringify(v2));
    expect(pattern.title).toBe('Cactus');
    expect(pattern.author.displayName).toBe('Lexy');
    expect(pattern.gauge.hookMm).toBe(2.5);
    expect(pattern.palette).toHaveLength(2);
    expect(pattern.pieces[0]).toMatchObject({ name: 'Cuerpo', quantity: 2 });
    expect(pattern.pieces[0]!.rounds[0]!.instructions[0]).toMatchObject({ stitchId: 'sc', count: 6, placement: 'ring' });
    expect(warnings.map((w) => w.code)).toContain('color');
  });
  it('reconoce los 13 nombres del catálogo del prototipo y el formato v1', () => {
    const names = ['Anillo Mágico (am)', 'Punto Bajo (pb)', 'Aumento (aum)', 'Disminución (dism)', 'Cadena (cad)', 'Punto Deslizado (pd)', 'Punto Medio Alto (pma)', 'Punto Alto (pa)', 'Punto Alto Doble (pad)', 'Punto Alto Triple (pat)', 'Punto Picot (picot)', 'Abanico 3 pa (abanico)', 'Punto Popcorn (pop)'];
    const { pattern, warnings } = importLegacyJson(JSON.stringify({ pieza: 'Vieja', vueltas: [{ instrucciones: names.map((tipo_punto) => ({ tipo_punto, cantidad: 1 })) }] }));
    expect(warnings.filter((w) => w.code === 'stitch')).toEqual([]);
    expect(pattern.pieces[0]!.rounds[0]!.instructions).toHaveLength(13);
  });
  it('rechaza JSON malicioso', async () => {
    expect(await code(() => importLegacyJson('{"vueltas":[],"__proto__":{"a":1}}'))).toBe('forbiddenKey');
    expect(await code(() => importLegacyJson('['.repeat(100_000)))).toBe('limit');
    expect(await code(() => importLegacyJson('no es json'))).toBe('legacy');
    expect(await code(() => importLegacyJson(JSON.stringify({ vueltas: [{ instrucciones: [{ tipo_punto: 'Punto Bajo (pb)', cantidad: 1e12 }] }] })))).toBe('limit');
  });
});
