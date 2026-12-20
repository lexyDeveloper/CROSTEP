/** 8.13: exportaciones legibles (portabilidad). CSV con protección contra inyección de fórmulas. */
import { describePiece } from '../core/describe.ts';
import { colorToHex } from '../core/text.ts';
import type { Pattern } from '../core/types.ts';

export function csvCell(value: unknown): string {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
export const toCsv = (rows: unknown[][]): string => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export const readableJson = (p: Pattern): string => JSON.stringify(p, null, 2);

export function paletteCsv(p: Pattern): string {
  return toCsv([
    ['alias', 'color', 'hex', 'marca', 'hilo', 'fibra'],
    ...p.palette.map((e) => [e.alias, e.colorName, colorToHex(e.color), e.brand, e.yarnName, e.fiber]),
  ]);
}

/** Alternativa en texto plano al PDF (11.8, 16.5). */
export function plainText(p: Pattern): string {
  const o = { terminology: p.terminology, lang: p.language, palette: p.palette, custom: p.customStitches };
  return [
    p.title,
    p.author.displayName,
    p.description,
    ...p.palette.map((e) => `${e.alias}: ${e.colorName} ${colorToHex(e.color)}`),
    ...p.pieces.map((x) => '\n' + describePiece(x, o)),
  ]
    .filter(Boolean)
    .join('\n');
}
