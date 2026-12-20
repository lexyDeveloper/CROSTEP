/** Catálogo de bloques (11.3). Los bloques de datos leen el patrón; los libres imprimen lo que escribió el usuario. */
import type { PDFImage } from 'pdf-lib';
import qrcode from 'qrcode-generator';
import { countInstructions, flattenRound, roundSpan } from '../core/count.ts';
import { describeInstructions, roundLabel } from '../core/describe.ts';
import { stitchMap, type StitchDef } from '../core/catalog.ts';
import { materialTable, yarnUsage } from '../core/materials.ts';
import { colorToHex, safeUrl } from '../core/text.ts';
import type { Instruction, Pattern, PdfBlock, Piece } from '../core/types.ts';
import { Doc, MM } from './doc.ts';
import type { Labeler } from './labels.ts';
import { rgb } from 'pdf-lib';

export interface Ctx {
  p: Pattern;
  d: Doc;
  L: Labeler;
  lang: 'es' | 'en';
  defs: ReadonlyMap<string, StitchDef>;
  accent: number;
  pieces: Piece[];
  /** Imagen preparada y ya incrustada, por id de medio. */
  media: Map<string, { img: PDFImage; alt: string }>;
  renders: { img: PDFImage; alt: string }[];
  showPhotos: boolean;
  showRenders: boolean;
  fingerprint: string;
  accessoryName: (k: string) => string;
  only?: 'materials' | 'counter' | 'assembly';
}

const opts = (c: Ctx) => ({ terminology: c.p.terminology, lang: c.lang, palette: c.p.palette, custom: c.p.customStitches });
const dateOf = (iso: string) => iso.slice(0, 10);

export function usedStitches(pieces: readonly Piece[]): string[] {
  const seen = new Set<string>();
  const walk = (items: readonly Instruction[]) => items.forEach((i) => (i.kind === 'group' ? walk(i.items) : i.kind === 'stitch' && seen.add(i.stitchId)));
  pieces.forEach((x) => x.rounds.forEach((r) => walk(r.instructions)));
  return [...seen];
}

type Draw = (c: Ctx, b: PdfBlock) => void;

const cover: Draw = (c, b) => {
  const { d, p, L } = c;
  const center = b.align === 'center';
  d.space(d.base * 2);
  d.text(L('cover').toUpperCase(), { size: d.base * 0.9, color: d.muted, align: center ? 'center' : 'left' });
  d.space(6);
  d.text(p.title, { size: d.base * (b.size === 'l' ? 3 : b.size === 's' ? 2 : 2.5), font: d.f.bold, color: d.tone(c.accent), align: center ? 'center' : 'left', lead: 1.15 });
  if (p.subtitle) { d.space(4); d.text(p.subtitle, { size: d.base * 1.2, color: d.muted, align: center ? 'center' : 'left' }); }
  d.space(10);
  const hero = c.renders[0] ?? [...c.media.values()][0];
  if (hero) d.image(hero.img, { maxW: d.colW, maxH: d.H * (b.size === 'l' ? 0.45 : b.size === 'm' ? 0.35 : 0.24), align: 'center' });
  d.space(8);
  if (p.author.displayName) d.text(`${L('by')} ${p.author.displayName}`, { size: d.base * 1.2, font: d.f.bold, align: center ? 'center' : 'left' });
  d.text(`${L('difficulty')}: ${p.difficulty}/5`, { align: center ? 'center' : 'left' });
  d.text(`${L('date')}: ${dateOf(p.updatedAt)} · ${L('revision')} ${p.revision}`, { color: d.muted, align: center ? 'center' : 'left' });
  if (p.adaptedFrom) d.text(`${L('adaptedFrom')}: ${p.adaptedFrom}`, { color: d.muted, align: center ? 'center' : 'left' });
  if (b.text) { d.space(6); d.text(b.text, { align: center ? 'center' : 'left' }); }
  d.space(8);
};

const spec: Draw = (c) => {
  const { d, p, L } = c;
  d.heading(1, L('spec'), c.accent);
  const rows: string[][] = [
    [L('category'), p.category],
    [L('status'), p.status],
    [L('language'), `${p.language.toUpperCase()} · ${p.terminology}`],
    [L('size'), p.finishedSize.heightMm + p.finishedSize.widthMm + p.finishedSize.depthMm > 0 ? `${p.finishedSize.heightMm} × ${p.finishedSize.widthMm} × ${p.finishedSize.depthMm} mm` : '—'],
    [L('gauge'), p.gauge.stitches > 0 && p.gauge.rounds > 0 ? L('gaugeText', { s: p.gauge.stitches, r: p.gauge.rounds }) : '—'],
    [L('hook'), `${p.gauge.hookMm} mm${p.gauge.sampleYarn ? ` · ${p.gauge.sampleYarn}` : ''}`],
    [L('contact'), [p.author.contact, p.author.website].filter(Boolean).join(' · ') || '—'],
    [L('fingerprint'), c.fingerprint || '—'],
  ];
  d.table([{ w: 1, head: '' }, { w: 2.4, head: '' }], rows, { head: false });
  d.space(6);
  if (p.description) d.text(p.description);
};

const palette: Draw = (c, b) => {
  const { d, p, L } = c;
  d.heading(1, L('palette'), c.accent);
  const usage = new Map(yarnUsage(p, 0.1, new Set(c.pieces.map((x) => x.id))).map((u) => [u.colorRef, u]));
  const big = b.size === 'l';
  const sz = big ? 26 : 16;
  p.palette.forEach((e, i) => {
    const u = usage.get(e.id);
    const yarn = [e.brand, e.yarnName, e.fiber].filter(Boolean).join(' · ');
    const line = `${e.alias}${e.colorName ? ` — ${e.colorName}` : ''} (${colorToHex(e.color)})${yarn ? ` · ${yarn}` : ''}${u ? ` · ${Math.round(u.meters)} m · ${L('skeins').toLowerCase()}: ${u.skeins}` : ''}`;
    const lines = d.wrap(line, d.f.regular, d.base, d.colW - sz - 8).length;
    d.need(Math.max(sz, lines * d.base * 1.35) + 6);
    d.swatch(d.x, d.y, sz, e.color, i);
    const top = d.y;
    d.text(line, { indent: sz + 8 });
    d.y = Math.min(d.y, top - sz) - 4;
  });
};

const materials: Draw = (c) => {
  const { d, p, L } = c;
  const rows = materialTable(p, c.accessoryName).map((m) => ['☐', `${m.name || m.kind}${m.spec ? ` — ${m.spec}` : ''}`, `${m.quantity} ${m.unit}`]);
  if (!rows.length) return;
  d.heading(1, L('materials'), c.accent);
  d.table([{ w: 0.5, head: '' }, { w: 5, head: '' }, { w: 1.6, head: L('quantity'), align: 'right' }], rows, { head: false });
};

const abbreviations: Draw = (c) => {
  const { d, p, L } = c;
  d.heading(1, L('abbreviations'), c.accent);
  d.text(L('abbrNote', { t: p.terminology.toUpperCase() }), { color: d.muted });
  d.space(4);
  const ids = usedStitches(c.pieces);
  ids.forEach((id) => {
    const s = c.defs.get(id);
    if (!s) return;
    d.need(24);
    d.symbol(s.symbol, d.x, d.y, 18);
    const t = s.terms[p.terminology];
    const us = s.terms.us, uk = s.terms.uk;
    d.text(`${t.abbr} — ${t.name}   (US: ${us.abbr} ${us.name}; UK: ${uk.abbr} ${uk.name})`, { indent: 26 });
    d.space(2);
  });
};

const piecesBlock: Draw = (c, b) => {
  const { d, p, L } = c;
  d.heading(1, L('pieces'), c.accent);
  for (const piece of c.pieces) {
    d.heading(2, piece.name, c.accent);
    const qty = piece.quantity > 1 ? L('pieceQty', { n: piece.quantity }) : '';
    const extra = [qty, piece.mirrored ? L('mirrored') : '', piece.stuffing.grams ? `${L('stuffing')}: ${piece.stuffing.grams} g` : ''].filter(Boolean).join(' · ');
    if (extra) d.text(extra, { color: d.muted });
    let color = piece.startColor;
    const rows: string[][] = [];
    for (const r of piece.rounds) {
      const text = describeInstructions(r.instructions, { ...opts(c), color });
      color = flattenRound(r, color, 5000).endColor;
      const n = countInstructions(r.instructions, c.defs).produced;
      rows.push([roundLabel(r, c.lang, piece.workType === 'rows'), r.note ? `${text}  [${r.note}]` : text, `(${n})`]);
    }
    if (b.size === 's') d.text(rows.map((r) => `${r[0]}: ${r[1]} ${r[2]}`).join('\n'));
    else d.table([{ w: 1.1, head: L('round') }, { w: 6, head: '' }, { w: 0.9, head: L('total'), align: 'right' }], rows, { zebra: true });
    if (piece.notes) { d.space(3); d.text(`${L('notes')}: ${piece.notes}`, { color: d.muted }); }
    d.space(6);
  }
  void p;
};

const chart: Draw = (c, b) => {
  const { d, L } = c;
  d.heading(1, L('chart'), c.accent);
  const cell = b.size === 'l' ? 20 : b.size === 's' ? 11 : 15;
  const cap = Math.max(4, Math.floor((d.colW - 40) / cell));
  for (const piece of c.pieces) {
    d.heading(2, piece.name, c.accent);
    let color = piece.startColor;
    for (const r of piece.rounds) {
      const f = flattenRound(r, color, cap + 1);
      color = f.endColor;
      d.need(cell + 3);
      d.page.drawText(d.safe(roundLabel(r, c.lang, piece.workType === 'rows')), { x: d.x, y: d.y - cell + 3, size: 7, font: d.f.regular, color: d.muted });
      f.list.slice(0, cap).forEach((s, i) => d.symbol(c.defs.get(s.stitchId)?.symbol ?? 'custom', d.x + 36 + i * cell, d.y, cell - 2, d.tone(c.p.palette.find((e) => e.id === s.color)?.color ?? 0x222222)));
      if (f.list.length > cap) d.page.drawText('…', { x: d.x + 36 + cap * cell, y: d.y - cell + 3, size: 9, font: d.f.bold, color: d.ink });
      d.y -= cell + 3;
    }
    d.space(8);
  }
};

const assembly: Draw = (c) => {
  const { d, p, L } = c;
  if (!p.joins.length) return;
  d.heading(1, L('assembly'), c.accent);
  const name = (id: string) => p.pieces.find((x) => x.id === id)?.name ?? '?';
  [...p.joins].sort((a, b) => a.order - b.order).forEach((j, i) => {
    const a = p.pieces.find((x) => x.id === j.parentPiece)?.anchors.find((x) => x.id === j.parentAnchor);
    d.text(`${i + 1}. ${L('join', { c: name(j.childPiece), p: name(j.parentPiece) })}${a ? ` ${L('joinDetail', { r: a.roundNumber })}` : ''}${j.sewnStitches ? ` (${j.sewnStitches})` : ''}.`);
    d.space(2);
  });
};

const steps: Draw = (c, b) => {
  const { d, p, L } = c;
  if (!p.steps.length) return;
  d.heading(1, L('steps'), c.accent);
  p.steps.forEach((s, i) => {
    d.need(60);
    d.text(`${i + 1}. ${s.title}`, { font: d.f.bold });
    const img = s.mediaRef ? c.media.get(s.mediaRef) : undefined;
    if (s.notice !== 'none') {
      const msg = `${s.notice.toUpperCase()}: ${s.text}`;
      const h = d.wrap(msg, d.f.regular, d.base, d.colW - 12).length * d.base * 1.35 + 8;
      d.need(h + 4);
      d.box(h, undefined, true);
      d.y -= 4;
      d.text(msg, { indent: 6 });
      d.y -= 4;
    }
    else d.text(s.text, { indent: 12 });
    if (img && c.showPhotos) d.image(img.img, { maxW: b.size === 's' ? d.colW * 0.5 : d.colW, maxH: 200 });
    d.space(4);
  });
};

const gallery: Draw = (c, b) => {
  const { d, L } = c;
  const imgs = [...(c.showRenders ? c.renders : []), ...(c.showPhotos ? [...c.media.values()] : [])].slice(0, 6);
  if (!imgs.length) return;
  d.heading(1, L('gallery'), c.accent);
  const per = b.size === 'l' ? 1 : b.size === 's' ? 3 : 2;
  const w = (d.colW - 8 * (per - 1)) / per;
  for (let i = 0; i < imgs.length; i += per) {
    const row = imgs.slice(i, i + per);
    const h = Math.max(...row.map((m) => (m.img.height / m.img.width) * w));
    const hh = Math.min(h, 230);
    d.need(hh + 6);
    row.forEach((m, k) => {
      const k2 = Math.min(w / m.img.width, hh / m.img.height);
      d.page.drawImage(m.img, { x: d.x + k * (w + 8), y: d.y - m.img.height * k2, width: m.img.width * k2, height: m.img.height * k2 });
    });
    d.y -= hh + 6;
  }
};

const measures: Draw = (c) => {
  const { d, p, L } = c;
  if (!p.placements.length) return;
  d.heading(1, L('measures'), c.accent);
  const rows = p.placements.map((x) => {
    const piece = p.pieces.find((q) => q.id === x.pieceRef);
    const a = piece?.anchors.find((q) => q.id === x.anchorRef);
    return [c.accessoryName(x.type), piece?.name ?? '?', a ? `${a.roundNumber} / ${Math.round(a.angle)}°` : '—', `${x.count} × ${x.sizeMm} mm`, `${x.separation} mm`];
  });
  d.table([{ w: 2, head: L('materials').split(' ')[0]! }, { w: 2, head: '' }, { w: 1.6, head: L('round') }, { w: 2, head: L('quantity') }, { w: 1.2, head: '↔' }], rows);
};

const tips: Draw = (c, b) => {
  const { d, L } = c;
  d.heading(1, L('tips'), c.accent);
  const h = d.wrap(b.text || L('sc'), d.f.regular, d.base, d.colW - 12).length * d.base * 1.35 + 10;
  d.need(h);
  d.box(h, undefined, true);
  d.y -= 5;
  d.text(b.text || L('sc'), { indent: 6 });
  d.space(6);
};

const license: Draw = (c) => {
  const { d, p, L } = c;
  d.heading(1, L('license'), c.accent);
  d.text(`${p.license.type} · © ${p.license.year} ${p.license.holder || p.author.displayName}`, { font: d.f.bold });
  if (p.license.text) d.text(p.license.text);
};

const counter: Draw = (c) => {
  const { d, L } = c;
  d.heading(1, L('counter'), c.accent);
  for (const piece of c.pieces) {
    d.heading(2, piece.name, c.accent);
    for (const r of piece.rounds) {
      const total = Math.min(40, countInstructions(r.instructions, c.defs).produced);
      d.need(16);
      d.page.drawText(d.safe(roundLabel(r, c.lang, piece.workType === 'rows')), { x: d.x, y: d.y - 11, size: 8, font: d.f.regular, color: d.ink });
      const boxes = Math.max(1, Math.min(total, Math.floor((d.colW - 60) / 12)));
      for (let i = 0; i < boxes; i++) d.page.drawRectangle({ x: d.x + 56 + i * 12, y: d.y - 13, width: 9, height: 9, borderColor: d.ink, borderWidth: 0.6 });
      d.y -= 16;
    }
  }
};

const shopping: Draw = (c) => {
  const { d, p, L } = c;
  d.heading(1, L('shopping'), c.accent);
  const yarn = yarnUsage(p, 0.1, new Set(c.pieces.map((x) => x.id))).map((u) => {
    const e = p.palette.find((q) => q.id === u.colorRef);
    return ['☐', `${e?.alias ?? ''} ${e?.colorName ?? ''}`, `${u.skeins} × ${e?.metersPerSkein ?? 0} m`];
  });
  const mats = materialTable(p, c.accessoryName).map((m) => ['☐', `${m.name || m.kind}${m.spec ? ` — ${m.spec}` : ''}`, `${m.quantity} ${m.unit}`]);
  d.table([{ w: 0.5, head: '' }, { w: 5, head: '' }, { w: 1.8, head: L('quantity'), align: 'right' }], [...yarn, ...mats], { head: false });
};

const free: Draw = (c, b) => {
  const { d } = c;
  d.text(b.text, { align: b.align, size: d.base * (b.size === 'l' ? 1.3 : b.size === 's' ? 0.9 : 1) });
  d.space(4);
};

const image: Draw = (c, b) => {
  const m = b.mediaRef ? c.media.get(b.mediaRef) : undefined;
  if (m) { c.d.image(m.img, { align: b.align, maxH: b.size === 'l' ? 380 : b.size === 's' ? 120 : 240 }); if (b.text) c.d.text(b.text, { size: c.d.base * 0.85, color: c.d.muted, align: b.align }); }
};

const qr: Draw = (c, b) => {
  const { d, p } = c;
  const url = safeUrl(b.text || p.author.website);
  if (!url) { d.warnings.push('qr-no-https'); return; }
  const q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  const n = q.getModuleCount();
  const px = (b.size === 'l' ? 100 : b.size === 's' ? 56 : 76) / n;
  d.need(n * px + 24);
  const x0 = d.x + (b.align === 'center' ? (d.colW - n * px) / 2 : 0);
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d.page.drawRectangle({ x: x0 + k * px, y: d.y - (r + 1) * px, width: px + 0.2, height: px + 0.2, color: rgb(0, 0, 0) });
  d.y -= n * px + 4;
  d.link(url, url, { size: d.base * 0.85 });
};

const credits: Draw = (c, b) => {
  const { d, L } = c;
  const text = b.text || `${c.p.author.displayName}${c.p.adaptedFrom ? ` · ${L('adaptedFrom')}: ${c.p.adaptedFrom}` : ''}`;
  if (!text.trim()) return; // sin autor ni texto no se dibuja un encabezado vacío
  d.heading(1, L('credits'), c.accent);
  d.text(text);
};

const divider: Draw = (c) => c.d.rule();
const pagebreak: Draw = (c) => c.d.nextColumn();

export const DRAW: Record<PdfBlock['type'], Draw> = {
  cover, spec, palette, materials, abbreviations, pieces: piecesBlock, chart, assembly, steps, gallery, measures, tips, license,
  counter, shopping, text: free, image, divider, pagebreak, qr, credits,
};
export { roundSpan, stitchMap, MM };
