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
  const rows = materialTable(p, c.accessoryName).map((m) => ['[  ]', `${m.name || m.kind}${m.spec ? ` — ${m.spec}` : ''}`, `${m.quantity} ${m.unit}`]);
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

/** Letra de cada color de la paleta (A, B, C…); pasada la Z se numera. */
const colorLetter = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));

/** Una hilera por línea de símbolos; si no cabe, continúa en otra línea (nunca se corta ni se deja en blanco). */
function symbolRows(c: Ctx, piece: Piece, cell: number): void {
  const { d } = c;
  const cap = Math.max(4, Math.floor((d.colW - 40) / cell));
  let color = piece.startColor;
  for (const r of piece.rounds) {
    const f = flattenRound(r, color, 5000);
    color = f.endColor;
    const label = d.safe(roundLabel(r, c.lang, piece.workType === 'rows'));
    const total = f.list.length;
    for (let from = 0; from < Math.max(1, total); from += cap) {
      d.need(cell + 3);
      d.page.drawText(from === 0 ? label : '', { x: d.x, y: d.y - cell + 3, size: 7, font: d.f.regular, color: d.muted });
      f.list.slice(from, from + cap).forEach((s, i) => {
        // Celda del color del hilo y símbolo en tinta o blanco según el contraste: con hilo blanco el símbolo no puede ir en blanco.
        const yarn = c.p.palette.find((e) => e.id === s.color)?.color ?? 0xcccccc;
        const lum = ((yarn >> 16) & 255) * 0.3 + ((yarn >> 8) & 255) * 0.59 + (yarn & 255) * 0.11;
        const x = d.x + 36 + i * cell;
        if (d.mode !== 'ink') d.page.drawRectangle({ x, y: d.y - cell, width: cell - 1, height: cell - 1, color: d.tone(yarn), borderColor: rgb(0.6, 0.6, 0.65), borderWidth: 0.3 });
        d.symbol(c.defs.get(s.stitchId)?.symbol ?? 'custom', x + 1, d.y - 1, cell - 4, d.mode === 'ink' || lum > 140 ? d.ink : rgb(1, 1, 1));
      });
      if (total > cap && from + cap < total) d.page.drawText('>>', { x: d.x + 36 + cap * cell, y: d.y - cell + 3, size: 8, font: d.f.bold, color: d.muted });
      d.y -= cell + 3;
    }
  }
}

/**
 * Gráfica de tapiz: una celda por punto, como se ve la labor terminada. Se lee de abajo hacia arriba;
 * las hileras de revés van de derecha a izquierda (flecha). En modo "ahorro de tinta" la celda lleva solo la letra.
 */
function colorGrid(c: Ctx, piece: Piece): void {
  const { d, p } = c;
  const rows: { list: { color: string }[]; ws: boolean; n: number }[] = [];
  let color = piece.startColor;
  piece.rounds.forEach((r, i) => {
    const f = flattenRound(r, color, 5000);
    color = f.endColor;
    rows.push({ list: f.list, ws: r.direction === 'ws', n: i + 1 });
  });
  const cols = Math.max(1, ...rows.map((r) => r.list.length));
  const cell = Math.max(7, Math.min(18, Math.floor((d.colW - 44) / cols)));
  const letter = (id: string): string => colorLetter(Math.max(0, p.palette.findIndex((e) => e.id === id)));
  const used = [...new Set(rows.flatMap((r) => r.list.map((x) => x.color)))];
  // Leyenda
  d.need(cell + 8);
  let lx = d.x;
  for (const id of used) {
    const e = p.palette.find((x) => x.id === id);
    if (!e) continue;
    const text = `${letter(id)} = ${e.alias}${e.colorName ? ` (${e.colorName})` : ''}`;
    const w = 16 + d.f.regular.widthOfTextAtSize(d.safe(text), 7) + 10;
    if (lx + w > d.x + d.colW) { lx = d.x; d.y -= 14; d.need(14); }
    d.swatch(lx, d.y, 10, e.color, p.palette.indexOf(e));
    d.page.drawText(d.safe(text), { x: lx + 14, y: d.y - 8, size: 7, font: d.f.regular, color: d.ink });
    lx += w;
  }
  d.y -= 18;
  for (const row of [...rows].reverse()) {
    d.need(cell + 1);
    const cells = row.ws ? [...row.list].reverse() : row.list;
    // Número de hilera en el lado donde empieza a tejerse y flecha de dirección.
    const x0 = d.x + 34;
    const tag = row.ws ? `< ${row.n}` : `${row.n} >`;
    d.page.drawText(d.safe(tag), { x: row.ws ? x0 + cols * cell + 3 : d.x, y: d.y - cell + 2.5, size: 6.5, font: d.f.regular, color: d.muted });
    cells.forEach((st, i) => {
      const e = p.palette.find((x) => x.id === st.color);
      const px = x0 + i * cell;
      if (d.mode !== 'ink') {
        d.page.drawRectangle({ x: px, y: d.y - cell, width: cell, height: cell, color: d.tone(e?.color ?? 0xcccccc), borderColor: rgb(0.55, 0.55, 0.6), borderWidth: 0.25 });
        d.inkArea += cell * cell;
      } else d.page.drawRectangle({ x: px, y: d.y - cell, width: cell, height: cell, borderColor: d.ink, borderWidth: 0.3 });
      if (cell >= 9) {
        const dark = d.mode === 'ink' || ((e?.color ?? 0xcccccc) >> 16 & 255) * 0.3 + ((e?.color ?? 0xcccccc) >> 8 & 255) * 0.59 + ((e?.color ?? 0xcccccc) & 255) * 0.11 > 140;
        d.page.drawText(letter(st.color), { x: px + cell / 2 - 2.2, y: d.y - cell / 2 - 2.4, size: Math.min(8, cell - 3), font: d.f.regular, color: dark ? d.ink : rgb(1, 1, 1) });
      }
    });
    d.y -= cell + 0.5;
  }
}

const chart: Draw = (c, b) => {
  const { d, L } = c;
  d.heading(1, L('chart'), c.accent);
  const cell = b.size === 'l' ? 20 : b.size === 's' ? 11 : 15;
  for (const piece of c.pieces) {
    d.heading(2, piece.name, c.accent);
    // Pieza plana de un solo tipo de punto con varios colores = tapiz: se dibuja como cuadrícula de color.
    const flatSingle = piece.workType === 'rows' && piece.rounds.length > 1 && c.p.palette.length > 1
      && piece.rounds.every((r) => r.instructions.every((i) => i.kind !== 'stitch' || i.stitchId === 'sc'));
    if (flatSingle) colorGrid(c, piece);
    else symbolRows(c, piece, cell);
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
  d.table([{ w: 2, head: L('accessory') }, { w: 2, head: L('pieceCol') }, { w: 1.6, head: L('round') }, { w: 2, head: L('quantity') }, { w: 1.6, head: L('separation') }], rows);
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
    return ['[  ]', `${e?.alias ?? ''} ${e?.colorName ?? ''}`, `${u.skeins} × ${e?.metersPerSkein ?? 0} m`];
  });
  const mats = materialTable(p, c.accessoryName).map((m) => ['[  ]', `${m.name || m.kind}${m.spec ? ` — ${m.spec}` : ''}`, `${m.quantity} ${m.unit}`]);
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
