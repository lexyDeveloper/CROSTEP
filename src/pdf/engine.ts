/** 11.6: congelar → construir → medir y repartir → dibujar → metadatos → verificar. Corre en worker o en Node. */
import { miniFontkit } from './ttf.ts';
import { PDFDocument, PDFName, PDFString, degrees, rgb } from 'pdf-lib';
import { stitchMap } from '../core/catalog.ts';
import { safeFileName } from '../core/text.ts';
import type { Pattern, PdfDesign } from '../core/types.ts';
import { DRAW, type Ctx } from './blocks.ts';
import { TEMPLATE_PARAMS, type TemplateName } from './defaults.ts';
import { Doc } from './doc.ts';
import { labeler } from './labels.ts';
import { defaultOptions, type PdfOptions } from './options.ts';
export { defaultOptions, type PdfOptions };

export interface PreparedImage { id: string; bytes: Uint8Array; kind: 'jpg' | 'png'; width: number; height: number; alt: string }
export interface PdfInput {
  pattern: Pattern; design: PdfDesign; photos: PreparedImage[]; renders: PreparedImage[];
  fonts: { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array };
  options: PdfOptions; fingerprint: string; appVersion: string; now?: Date;
}
export interface PdfResult { bytes: Uint8Array; pages: number; fileName: string; fonts: number; inkRatio: number; warnings: string[] }
export const PDF_LIMITS = { pages: 200, bytes: 30 * 1024 * 1024 };

const SCOPE_BLOCKS: Record<PdfOptions['scope'], string[] | null> = {
  all: null, pieces: ['cover', 'abbreviations', 'pieces', 'chart', 'license'], materials: ['materials', 'palette', 'shopping'],
  counter: ['counter'], assembly: ['assembly', 'steps', 'measures', 'gallery'],
};

export async function generatePdf(input: PdfInput): Promise<PdfResult> {
  const { pattern: p, design, options: o } = input;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(miniFontkit);
  const now = input.now ?? new Date();
  // Las tres fuentes ya son subconjuntos Latin de Atkinson (ADR02): se incrustan completas con el lector TTF mínimo.
  const f = {
    regular: await pdf.embedFont(input.fonts.regular, { subset: false }),
    bold: await pdf.embedFont(input.fonts.bold, { subset: false }),
    italic: await pdf.embedFont(input.fonts.italic, { subset: false }),
  };
  const tp = TEMPLATE_PARAMS[(design.template as TemplateName) in TEMPLATE_PARAMS ? (design.template as TemplateName) : 'classic'];
  const d = new Doc(pdf, f, design.pageSize, design.margin, Math.min(2, Math.max(0.7, design.textScale)), o.color, PDF_LIMITS.pages);
  const L = labeler(o.labels);
  const embed = async (im: PreparedImage) => ({ img: im.kind === 'jpg' ? await pdf.embedJpg(im.bytes) : await pdf.embedPng(im.bytes), alt: im.alt });
  const media = new Map<string, Awaited<ReturnType<typeof embed>>>();
  if (o.images === 'photos' || o.images === 'both') for (const im of input.photos) media.set(im.id, await embed(im));
  const renders = o.images === 'renders' || o.images === 'both' ? await Promise.all(input.renders.map(embed)) : [];
  const ids = new Set(o.pieceIds);
  const pieces = o.scope === 'pieces' && ids.size ? p.pieces.filter((x) => ids.has(x.id)) : p.pieces;
  const ctx: Ctx = {
    p, d, L, lang: o.labels, defs: stitchMap(p.customStitches), accent: design.accent, pieces, media, renders,
    showPhotos: o.images === 'photos' || o.images === 'both', showRenders: o.images === 'renders' || o.images === 'both',
    fingerprint: input.fingerprint,
    accessoryName: (k) => {
      const key = `acc${k.charAt(0).toUpperCase()}${k.slice(1)}` as Parameters<typeof L>[0];
      try { return L(key); } catch { return k; } // tipo sin etiqueta: se imprime su nombre interno
    },
  };
  const allow = SCOPE_BLOCKS[o.scope];
  const blocks = design.blocks.filter((b) => !b.hidden && (!allow || allow.includes(b.type) || b.type === 'pagebreak' || b.type === 'divider'));
  if (o.scope === 'counter' && !blocks.some((b) => b.type === 'counter')) blocks.push({ id: 'c', type: 'counter', hidden: false, text: '', align: 'left', size: 'm', border: false });
  if (o.scope === 'materials' && !blocks.some((b) => b.type === 'shopping')) blocks.push({ id: 's', type: 'shopping', hidden: false, text: '', align: 'left', size: 'm', border: false });

  let first = true;
  for (const b of blocks) {
    if (first && b.type === 'cover') {
      DRAW.cover(ctx, b);
      if (tp.cols === 2) d.startColumns(2);
      first = false;
      continue;
    }
    if (first && tp.cols === 2) d.startColumns(2);
    first = false;
    // Un error en un bloque nunca tira el documento entero: se anota y se sigue.
    try { DRAW[b.type](ctx, b); } catch (e) {
      if ((e as Error).message === 'PDF_MAX_PAGES') throw e;
      d.warnings.push(`${b.type}:${(e as Error).message}`);
    }
    if (b.border) d.space(2);
  }
  d.endColumns();

  // Encabezado, pie, número de página y marca de agua en todas las páginas.
  const total = d.pages.length;
  d.pages.forEach((page, i) => {
    const hdr = design.header || p.title;
    page.drawText(d.safe(hdr), { x: d.m, y: d.H - d.m + 4, size: 8, font: f.regular, color: d.muted });
    const foot = [design.footer, o.watermark ? `${L('buyer')} ${o.watermark}` : ''].filter(Boolean).join(' · ');
    if (foot) page.drawText(d.safe(foot), { x: d.m, y: d.m - 4, size: 7.5, font: f.regular, color: d.muted });
    const n = L('page', { n: i + 1, t: total });
    page.drawText(n, { x: d.W - d.m - f.regular.widthOfTextAtSize(n, 8), y: d.m - 4, size: 8, font: f.regular, color: d.muted });
    if (o.watermark) page.drawText(d.safe(o.watermark), { x: d.W * 0.18, y: d.H * 0.28, size: 34, font: f.bold, color: rgb(0.88, 0.88, 0.9), rotate: degrees(40), opacity: 0.45 });
  });
  d.buildOutline();

  // Metadatos (11.6.7). La fecha viene de `now` para que la salida sea reproducible en pruebas.
  pdf.setTitle(p.title);
  pdf.setAuthor(p.author.displayName);
  pdf.setSubject(p.subtitle || p.description.slice(0, 200));
  pdf.setKeywords([...p.tags, `crostep:${p.id}`, input.fingerprint ? `key:${input.fingerprint}` : ''].filter(Boolean));
  pdf.setCreator(`CROSTEP ${input.appVersion}`);
  pdf.setProducer(`CROSTEP ${input.appVersion}`);
  pdf.setCreationDate(now);
  pdf.setModificationDate(now);
  pdf.setLanguage(p.language);
  pdf.catalog.set(PDFName.of('Lang'), PDFString.of(p.language));
  pdf.catalog.set(PDFName.of('ViewerPreferences'), pdf.context.obj({ DisplayDocTitle: true }));
  if (o.attach) await pdf.attach(o.attach, 'patron.crostep', { mimeType: 'application/octet-stream', description: 'CROSTEP' });

  const bytes = await pdf.save({ useObjectStreams: true });
  if (bytes.length > PDF_LIMITS.bytes) throw new Error('PDF_MAX_BYTES');
  const pageArea = d.W * d.H * d.pages.length;
  return {
    bytes, pages: total, fileName: `${safeFileName(p.title) || 'patron'}.pdf`, fonts: 3,
    inkRatio: pageArea ? d.inkArea / pageArea : 0, warnings: d.warnings,
  };
}
