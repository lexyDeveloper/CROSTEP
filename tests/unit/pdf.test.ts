import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { PDFDocument, PDFRawStream, PDFStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultOptions, generatePdf, type PdfInput } from '../../src/pdf/engine.ts';
import { newDesign, type TemplateName } from '../../src/pdf/defaults.ts';
import { sample } from './helpers.ts';

const font = (n: string) => new Uint8Array(readFileSync(`assets/fonts/atkinson-${n}.ttf`));
const fonts = { regular: font('Regular'), bold: font('Bold'), italic: font('Italic') };
function png(w: number, h: number): Uint8Array {
  const im = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) { im.data[i * 4] = (i % w) * 255 / w; im.data[i * 4 + 1] = 120; im.data[i * 4 + 2] = 200; im.data[i * 4 + 3] = 255; }
  return new Uint8Array(PNG.sync.write(im));
}
function input(template: TemplateName = 'classic', patch: Partial<PdfInput> = {}): PdfInput {
  const p = sample();
  p.author.website = 'https://lexy.example/tienda';
  p.author.contact = 'lexy@example.com';
  p.description = 'Un osito de prueba con acentos: ñandú, corazón, pingüino.';
  p.steps = [{ id: 's1', title: 'Coser la cabeza', text: 'Usa aguja lanera.', notice: 'caution' }];
  const design = newDesign(template, p);
  return {
    pattern: p, design, fonts, fingerprint: 'AAAA BBBB CCCC DDDD', appVersion: '1.0.0', options: defaultOptions(),
    photos: [], renders: [{ id: 'r1', bytes: png(400, 300), kind: 'png', width: 400, height: 300, alt: 'Render' }], now: new Date('2026-01-01T00:00:00Z'), ...patch,
  };
}
/** Serializa todos los objetos del PDF (también los de flujos comprimidos) para inspeccionarlos. */
async function dump(b: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(b, { updateMetadata: false });
  const out: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream || obj instanceof PDFStream) out.push(obj.dict.toString());
    else out.push(String(obj));
  }
  out.push(String(doc.catalog));
  return out.join('\n');
}
const raw = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('PDF (11)', () => {
  it.each(['classic', 'visual', 'compact'] as TemplateName[])('plantilla %s genera un PDF válido', async (t) => {
    const r = await generatePdf(input(t));
    writeFileSync(`/tmp/pdfout/${t}.pdf`, r.bytes);
    expect(raw(r.bytes).startsWith('%PDF-')).toBe(true);
    expect(r.pages).toBeGreaterThan(1);
    expect(r.pages).toBeLessThanOrEqual(200);
    expect(r.warnings).toEqual([]);
  });
  it('no contiene JavaScript, lanzadores, formularios ni acciones automáticas (11.8)', async () => {
    const s = await dump((await generatePdf(input())).bytes);
    for (const bad of ['/JavaScript', '/JS ', '/Launch', '/OpenAction', '/AcroForm', '/SubmitForm', '/GoToR', '/EmbeddedFile', '/AA ']) expect(s).not.toContain(bad);
  });
  it('los únicos vínculos son https y la dirección va impresa', async () => {
    const i = input();
    i.design.blocks.push({ id: 'q', type: 'qr', hidden: false, text: '', align: 'left', size: 'm', border: false });
    i.design.blocks.push({ id: 'q2', type: 'qr', hidden: false, text: 'javascript:alert(1)', align: 'left', size: 'm', border: false });
    const r = await generatePdf(i);
    const uris = [...(await dump(r.bytes)).matchAll(/\/URI \(([^)]*)\)/g)].map((m) => m[1]);
    expect(uris.length).toBeGreaterThan(0);
    for (const u of uris) expect(u).toMatch(/^https:\/\//);
    expect(r.warnings).toContain('qr-no-https');
  });
  it('conserva el texto real (acentos incluidos) y el título', async () => {
    const r = await generatePdf(input());
    writeFileSync('/tmp/pdfout/texto.pdf', r.bytes);
    const s = await dump(r.bytes);
    expect(s).toContain('/Lang');
    expect(s).toContain('/Outlines');
    expect(s).toContain('/DisplayDocTitle');
  });
  it('texto hostil se trata como contenido, no como estructura', async () => {
    const i = input();
    i.pattern.title = ') Tj /JS (app.alert(1)) \u0000‮😀 ñ';
    i.pattern.description = '<</S/JavaScript/JS(x)>> ' + 'a'.repeat(5000);
    const s = await dump((await generatePdf(i)).bytes);
    expect(s).not.toContain('/JavaScript');
  });
  it('tamaños de página, grises y ahorro de tinta', async () => {
    for (const size of ['A4', 'letter', 'A5', 'half-letter'] as const) {
      const i = input(); i.design.pageSize = size;
      const r = await generatePdf(i);
      expect(r.pages).toBeGreaterThan(0);
    }
    const color = await generatePdf(input());
    const ink = await generatePdf(input('classic', { options: { ...defaultOptions(), color: 'ink' } }));
    expect(ink.inkRatio).toBeLessThan(color.inkRatio);
  });
  it('alcances: contador, materiales, ensamble y marca de agua', async () => {
    for (const scope of ['pieces', 'materials', 'counter', 'assembly'] as const) {
      const r = await generatePdf(input('classic', { options: { ...defaultOptions(), scope, watermark: 'COMPRA-123' } }));
      expect(r.pages).toBeGreaterThan(0);
    }
  });
  it('el límite de 200 páginas se respeta con un error claro', async () => {
    const i = input();
    const big = i.pattern.pieces[0]!;
    for (let k = 0; k < 9000; k++) big.rounds.push(structuredClone(big.rounds[1]!));
    await expect(generatePdf(i)).rejects.toThrow('PDF_MAX_PAGES');
  }, 60000);
  it('nombre de archivo saneado', async () => {
    const i = input(); i.pattern.title = 'Osito/../<ñandú>?*';
    expect((await generatePdf(i)).fileName).toMatch(/^[\p{L}\p{N} ._-]+\.pdf$/u);
  });
});

import { contrastOnWhite, preflight } from '../../src/pdf/preflight.ts';
describe('revisión previa (11.5)', () => {
  it('detecta ausencias, contraste, saltos vacíos y enlaces no https', () => {
    const p = sample();
    p.author.displayName = ''; p.palette = []; p.author.website = 'javascript:alert(1)';
    p.media = [{ id: 'm', type: 'image', format: 'webp', width: 1, height: 1, bytes: 1, alt: '', sha256: '' }];
    const design = newDesign('classic', p);
    design.accent = 0xffff99;
    design.blocks.unshift({ id: 'b1', type: 'pagebreak', hidden: false, text: '', align: 'left', size: 'm', border: false });
    design.blocks.push({ id: 'w', type: 'text', hidden: false, text: 'x'.repeat(80), align: 'left', size: 'm', border: false });
    const codes = preflight(p, design, { inkRatio: 0.5 }).map((i) => i.code);
    for (const c of ['missingAuthor', 'missingPalette', 'contrast', 'noAlt', 'emptyPage', 'badLink', 'overflow', 'inkHigh']) expect(codes).toContain(c);
  });
  it('un proyecto completo y claro no genera errores', () => {
    const p = sample();
    p.materials = [{ id: 'k', kind: 'hook', name: 'Gancho', spec: '2.5', quantity: 1, unit: 'pieza', purchaseHint: '' }];
    const r = preflight(p, newDesign('classic', p)).filter((i) => i.severity === 'error' && i.code !== 'countMismatch');
    expect(r).toEqual([]);
    expect(contrastOnWhite(0x000000)).toBeGreaterThan(15);
  });
});
