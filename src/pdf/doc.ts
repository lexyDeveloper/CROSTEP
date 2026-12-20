/** Primitivas de composición: flujo de texto, columnas, tablas, símbolos vectoriales y marcadores. */
import { PDFArray, PDFDict, PDFDocument, PDFFont, PDFName, PDFNumber, PDFPage, PDFRef, PDFString, rgb, type Color, type PDFImage } from 'pdf-lib';
import { symbolPath } from '../core/symbols.ts';
import { safeUrl } from '../core/text.ts';

import { PAGE_SIZES, MM, type ColorMode } from './page.ts';
export { PAGE_SIZES, MM, type ColorMode };
export interface Fonts { regular: PDFFont; bold: PDFFont; italic: PDFFont }
export interface Mark { title: string; page: PDFPage; level: 1 | 2; y: number }

const HEADER = 26;
const FOOTER = 30;

export class Doc {
  pages: PDFPage[] = [];
  page!: PDFPage;
  y = 0;
  col = 0;
  cols = 1;
  readonly gap = 16;
  marks: Mark[] = [];
  inkArea = 0;
  warnings: string[] = [];
  private colTop = new Map<PDFPage, number>();
  private charSets = new Map<PDFFont, Set<number>>();
  readonly W: number;
  readonly H: number;
  readonly m: number;

  constructor(readonly pdf: PDFDocument, readonly f: Fonts, size: keyof typeof PAGE_SIZES, marginMm: number, readonly scale: number, readonly mode: ColorMode, readonly maxPages = 200) {
    [this.W, this.H] = PAGE_SIZES[size];
    this.m = Math.max(10, marginMm) * MM;
    this.newPage();
  }

  get base(): number { return 10.5 * this.scale; }
  get colW(): number { return (this.W - 2 * this.m - this.gap * (this.cols - 1)) / this.cols; }
  get x(): number { return this.m + this.col * (this.colW + this.gap); }
  get bottom(): number { return this.m + FOOTER; }
  get remaining(): number { return this.y - this.bottom; }

  /** Colores: en escala de grises se convierte por luminancia; en ahorro de tinta no hay rellenos. */
  tone(c: number): Color {
    const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
    if (this.mode === 'color') return rgb(r, g, b);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return rgb(l, l, l);
  }
  get ink(): Color { return rgb(0.07, 0.07, 0.12); }
  get muted(): Color { return rgb(0.32, 0.32, 0.4); }

  newPage(): void {
    if (this.pages.length >= this.maxPages) throw new Error('PDF_MAX_PAGES');
    this.page = this.pdf.addPage([this.W, this.H]);
    this.pages.push(this.page);
    this.col = 0;
    this.y = this.H - this.m - HEADER;
  }
  startColumns(n: number): void {
    this.cols = n; this.col = 0;
    this.colTop.set(this.page, this.y);
  }
  endColumns(): void {
    if (this.cols > 1) { this.cols = 1; this.col = 0; this.y = Math.min(this.y, this.H - this.m - HEADER); }
  }
  /** Siguiente columna; si no hay más, página nueva. */
  nextColumn(): void {
    if (this.col + 1 < this.cols) {
      this.col++;
      this.y = this.colTop.get(this.page) ?? this.H - this.m - HEADER;
    } else { this.newPage(); }
  }
  need(h: number): void {
    if (this.remaining >= h) return;
    // Un elemento más alto que una columna entera se deja partir: nunca se entra en bucle.
    if (h > this.H - 2 * this.m - HEADER - FOOTER && this.remaining > 40) return;
    this.nextColumn();
  }
  space(h: number): void { this.y -= h; }

  /* ---------- texto ---------- */
  private chars(font: PDFFont): Set<number> {
    let s = this.charSets.get(font);
    if (!s) { s = new Set(font.getCharacterSet()); this.charSets.set(font, s); }
    return s;
  }
  /** El texto del usuario es contenido: se limpian controles y se sustituye lo que la fuente no tiene. */
  safe(text: string, font = this.f.regular): string {
    const set = this.chars(font);
    let out = '';
    for (const ch of text.normalize('NFC')) {
      const cp = ch.codePointAt(0)!;
      if (cp === 10) out += '\n';
      else if (cp === 9) out += '  ';
      else if (cp < 32 || cp === 127) continue;
      else out += set.has(cp) ? ch : '?';
    }
    return out;
  }
  wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const para of this.safe(text, font).split('\n')) {
      let line = '';
      for (const word of para.split(/ +/)) {
        const attempt = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(attempt, size) <= width) { line = attempt; continue; }
        if (line) lines.push(line);
        // Palabra más larga que la línea (por ejemplo una URL): se parte por caracteres.
        let rest = word;
        while (font.widthOfTextAtSize(rest, size) > width && rest.length > 1) {
          // Búsqueda binaria del punto de corte: lineal en la longitud de la palabra.
          let lo = 1, hi = rest.length - 1;
          while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (font.widthOfTextAtSize(rest.slice(0, mid), size) <= width) lo = mid; else hi = mid - 1;
          }
          lines.push(rest.slice(0, lo));
          rest = rest.slice(lo);
        }
        line = rest;
      }
      lines.push(line);
    }
    return lines;
  }
  /** Párrafo con control de viudas y huérfanas; devuelve el número de líneas. */
  text(text: string, o: { size?: number; font?: PDFFont; color?: Color; indent?: number; align?: 'left' | 'center'; width?: number; lead?: number } = {}): number {
    const size = o.size ?? this.base, font = o.font ?? this.f.regular;
    const lh = size * (o.lead ?? 1.35);
    const width = (o.width ?? this.colW) - (o.indent ?? 0);
    const lines = this.wrap(text, font, size, width);
    this.need(Math.min(lines.length, 3) * lh);
    for (const [i, line] of lines.entries()) {
      if (this.remaining < lh) {
        // Evita dejar una sola línea al final de la página.
        this.nextColumn();
      }
      const w = font.widthOfTextAtSize(line, size);
      const x0 = this.x + (o.indent ?? 0) + (o.align === 'center' ? (width - w) / 2 : 0);
      this.y -= lh;
      if (line) this.page.drawText(line, { x: x0, y: this.y + size * 0.28, size, font, color: o.color ?? this.ink });
      void i;
    }
    return lines.length;
  }
  heading(level: 1 | 2 | 3, text: string, accent: number, mark = true): void {
    const size = this.base * (level === 1 ? 1.7 : level === 2 ? 1.3 : 1.1);
    this.need(size * 3.2 + this.base * 4);
    this.space(level === 1 ? 10 : 6);
    const y0 = this.y;
    this.text(text, { size, font: this.f.bold, color: level === 1 ? this.tone(accent) : this.ink });
    if (level === 1) {
      this.page.drawLine({ start: { x: this.x, y: this.y - 2 }, end: { x: this.x + this.colW, y: this.y - 2 }, thickness: 1.2, color: this.mode === 'ink' ? this.ink : this.tone(accent) });
      this.space(6);
    }
    if (mark && level < 3) this.marks.push({ title: this.safe(text, this.f.bold).split('\n')[0]!, page: this.page, level: level === 1 ? 1 : 2, y: y0 });
    this.space(3);
  }
  rule(): void { this.need(10); this.space(4); this.page.drawLine({ start: { x: this.x, y: this.y }, end: { x: this.x + this.colW, y: this.y }, thickness: 0.6, color: rgb(0.7, 0.7, 0.78) }); this.space(6); }
  box(h: number, fill?: number, border = true): void {
    if (fill !== undefined && this.mode !== 'ink') {
      this.page.drawRectangle({ x: this.x, y: this.y - h, width: this.colW, height: h, color: this.tone(fill) });
      this.inkArea += this.colW * h;
    }
    if (border) this.page.drawRectangle({ x: this.x, y: this.y - h, width: this.colW, height: h, borderColor: rgb(0.55, 0.55, 0.65), borderWidth: 0.8 });
  }

  /* ---------- tablas ---------- */
  table(cols: { w: number; align?: 'left' | 'right' | 'center'; head: string }[], rows: string[][], o: { size?: number; zebra?: boolean; head?: boolean } = {}): void {
    const size = o.size ?? this.base * 0.92;
    const total = cols.reduce((s, c) => s + c.w, 0);
    const widths = cols.map((c) => (c.w / total) * this.colW);
    const pad = 3;
    const lh = size * 1.3;
    const draw = (cells: string[], bold: boolean, shade: boolean) => {
      const font = bold ? this.f.bold : this.f.regular;
      const wrapped = cells.map((c, i) => this.wrap(c, font, size, widths[i]! - 2 * pad));
      const h = Math.max(...wrapped.map((l) => l.length)) * lh + 2 * pad;
      this.need(h);
      if (shade && this.mode !== 'ink') { this.page.drawRectangle({ x: this.x, y: this.y - h, width: this.colW, height: h, color: rgb(0.94, 0.94, 0.97) }); this.inkArea += this.colW * h; }
      let x = this.x;
      wrapped.forEach((lines, i) => {
        const align = cols[i]!.align ?? 'left';
        lines.forEach((ln, k) => {
          const w = font.widthOfTextAtSize(ln, size);
          const tx = align === 'right' ? x + widths[i]! - pad - w : align === 'center' ? x + (widths[i]! - w) / 2 : x + pad;
          if (ln) this.page.drawText(ln, { x: tx, y: this.y - pad - (k + 1) * lh + size * 0.3 + (lh - size) / 2, size, font, color: this.ink });
        });
        x += widths[i]!;
      });
      this.y -= h;
      this.page.drawLine({ start: { x: this.x, y: this.y }, end: { x: this.x + this.colW, y: this.y }, thickness: 0.4, color: rgb(0.75, 0.75, 0.82) });
    };
    if (rows.length <= 12) {
      const font = this.f.regular;
      const h = rows.reduce((sum, r) => sum + Math.max(...r.map((cell, i) => this.wrap(cell, font, size, widths[i]! - 2 * pad).length)) * lh + 2 * pad, 0);
      this.need(h + 2 * lh);
    }
    if (o.head !== false) draw(cols.map((c) => c.head), true, true);
    rows.forEach((r, i) => draw(r, false, !!o.zebra && i % 2 === 1));
  }

  /* ---------- gráficos ---------- */
  /** Símbolo de punto como trazo vectorial (11.6.5): no depende de ninguna fuente. */
  symbol(id: string, x: number, yTop: number, size: number, color: Color = this.ink): void {
    this.page.drawSvgPath(symbolPath(id), { x, y: yTop, scale: size / 28, borderColor: color, borderWidth: Math.max(0.6, size / 14), color: undefined });
  }
  swatch(x: number, yTop: number, size: number, color: number, index: number): void {
    if (this.mode === 'ink') {
      // Sin tinta de relleno: la muestra se distingue por trama y por su nombre impreso.
      this.page.drawRectangle({ x, y: yTop - size, width: size, height: size, borderColor: this.ink, borderWidth: 0.8 });
      for (let k = 0; k <= index % 4; k++) {
        const o = ((k + 1) * size) / ((index % 4) + 2);
        this.page.drawLine({ start: { x: x + o, y: yTop - size }, end: { x, y: yTop - size + o }, thickness: 0.7, color: this.ink });
      }
    } else {
      this.page.drawRectangle({ x, y: yTop - size, width: size, height: size, color: this.tone(color), borderColor: this.ink, borderWidth: 0.8 });
      this.inkArea += size * size;
    }
  }
  image(img: PDFImage, o: { maxW?: number; maxH?: number; align?: 'left' | 'center' } = {}): { w: number; h: number } {
    const maxW = Math.min(o.maxW ?? this.colW, this.colW);
    const maxH = Math.min(o.maxH ?? 260, this.H - 2 * this.m - HEADER - FOOTER - 30);
    const k = Math.min(maxW / img.width, maxH / img.height, 4);
    const w = img.width * k, h = img.height * k;
    this.need(h + 4);
    const x = this.x + (o.align === 'center' ? (this.colW - w) / 2 : 0);
    this.page.drawImage(img, { x, y: this.y - h, width: w, height: h });
    this.y -= h + 4;
    this.inkArea += w * h * 0.6;
    return { w, h };
  }
  /** Solo se emiten vínculos https cuya dirección se imprime a la vista (11.8). */
  link(text: string, url: string, o: { size?: number } = {}): void {
    const clean = safeUrl(url);
    const size = o.size ?? this.base;
    if (!clean) { this.text(text, { size }); return; }
    const before = this.y;
    this.text(text, { size, color: rgb(0.1, 0.2, 0.7) });
    const h = before - this.y;
    const w = Math.min(this.colW, this.f.regular.widthOfTextAtSize(this.safe(text), size));
    const ctx = this.pdf.context;
    const annot = ctx.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [this.x, this.y, this.x + w, this.y + h], Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(clean) },
    });
    const ref = ctx.register(annot);
    const list = this.page.node.Annots() ?? ctx.obj([]);
    list.push(ref);
    this.page.node.set(PDFName.of('Annots'), list);
  }

  /** Marcadores por sección y pieza (11.6.7). */
  buildOutline(): void {
    if (!this.marks.length) return;
    const ctx = this.pdf.context;
    const rootRef = ctx.nextRef();
    const refs = this.marks.map(() => ctx.nextRef());
    const parentOf = (i: number): number => {
      if (this.marks[i]!.level === 1) return -1;
      for (let j = i - 1; j >= 0; j--) if (this.marks[j]!.level === 1) return j;
      return -1;
    };
    const kids = new Map<number, number[]>();
    this.marks.forEach((_, i) => { const p = parentOf(i); kids.set(p, [...(kids.get(p) ?? []), i]); });
    this.marks.forEach((m, i) => {
      const p = parentOf(i);
      const siblings = kids.get(p)!;
      const k = siblings.indexOf(i);
      const dict = new Map<PDFName, unknown>();
      void dict;
      const entries: Record<string, unknown> = {
        Title: PDFString.of(m.title),
        Parent: p < 0 ? rootRef : refs[p]!,
        Dest: ctx.obj([m.page.ref, PDFName.of('XYZ'), PDFNumber.of(0), PDFNumber.of(Math.max(0, m.y + 10)), ctx.obj(null as never)]),
      };
      const d = ctx.obj({}) as PDFDict;
      for (const [key, v] of Object.entries(entries)) d.set(PDFName.of(key), v as never);
      if (k > 0) d.set(PDFName.of('Prev'), refs[siblings[k - 1]!]!);
      if (k < siblings.length - 1) d.set(PDFName.of('Next'), refs[siblings[k + 1]!]!);
      const children = kids.get(i);
      if (children?.length) {
        d.set(PDFName.of('First'), refs[children[0]!]!);
        d.set(PDFName.of('Last'), refs[children.at(-1)!]!);
        d.set(PDFName.of('Count'), PDFNumber.of(children.length));
      }
      ctx.assign(refs[i]!, d);
    });
    const top = kids.get(-1) ?? [];
    const root = ctx.obj({ Type: 'Outlines', Count: top.length }) as PDFDict;
    root.set(PDFName.of('First'), refs[top[0]!]!);
    root.set(PDFName.of('Last'), refs[top.at(-1)!]!);
    ctx.assign(rootRef, root);
    this.pdf.catalog.set(PDFName.of('Outlines'), rootRef);
    this.pdf.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
  }
}
void PDFArray; void PDFRef;
