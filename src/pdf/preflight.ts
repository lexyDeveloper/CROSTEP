/** 11.5: revisión previa. Lista de problemas antes de exportar; nunca bloquea, solo informa. */
import { safeUrl } from '../core/text.ts';
import { validatePattern } from '../core/validate.ts';
import type { Pattern, PdfDesign } from '../core/types.ts';
import { PAGE_SIZES, MM } from './page.ts';

export type PreflightCode =
  | 'overflow' | 'lowRes' | 'noAlt' | 'contrast' | 'missingAuthor' | 'missingLicense' | 'missingPalette' | 'missingMaterials'
  | 'emptyPage' | 'badLink' | 'countMismatch' | 'inkHigh';
export interface PreflightIssue { code: PreflightCode; severity: 'error' | 'warning'; params: Record<string, string | number>; blockId?: string }

const lum = (c: number) => {
  const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((c >> 16) & 255) + 0.7152 * f((c >> 8) & 255) + 0.0722 * f(c & 255);
};
/** Relación de contraste WCAG entre un color y el blanco del papel. */
export const contrastOnWhite = (c: number): number => 1.05 / (lum(c) + 0.05);

export function preflight(p: Pattern, design: PdfDesign, o: { dpi?: 150 | 300; inkRatio?: number; images?: { id: string; width: number }[] } = {}): PreflightIssue[] {
  const out: PreflightIssue[] = [];
  const add = (code: PreflightCode, severity: 'error' | 'warning', params: PreflightIssue['params'] = {}, blockId?: string) => out.push({ code, severity, params, blockId });
  const visible = design.blocks.filter((b) => !b.hidden);
  if (!p.author.displayName.trim()) add('missingAuthor', 'error');
  if (!p.license.type) add('missingLicense', 'error');
  if (!p.palette.length) add('missingPalette', 'error');
  if (!p.materials.length && !p.placements.length) add('missingMaterials', 'warning');
  if (contrastOnWhite(design.accent) < 4.5) add('contrast', 'warning', { ratio: Math.round(contrastOnWhite(design.accent) * 10) / 10 });
  for (const m of p.media) if (!m.alt.trim()) add('noAlt', 'warning', { id: m.id });
  const [pw] = PAGE_SIZES[design.pageSize];
  const widthIn = (pw - 2 * design.margin * MM) / 72;
  for (const im of o.images ?? []) if (im.width < widthIn * (o.dpi ?? 150) * 0.5) add('lowRes', 'warning', { id: im.id, px: im.width });
  // Dos saltos de página seguidos o un salto al principio producen páginas vacías.
  visible.forEach((b, i) => { if (b.type === 'pagebreak' && (i === 0 || visible[i - 1]!.type === 'pagebreak')) add('emptyPage', 'warning', {}, b.id); });
  for (const b of visible) {
    if ((b.type === 'qr' || b.type === 'text') && /https?:|javascript:|data:|file:/i.test(b.text) && b.type === 'qr' && !safeUrl(b.text)) add('badLink', 'error', {}, b.id);
    if (b.type === 'text') for (const url of b.text.match(/\b(?:[a-z]+):\/\/\S+/gi) ?? []) if (!safeUrl(url)) add('badLink', 'warning', { url: url.slice(0, 40) }, b.id);
    for (const w of b.text.split(/\s+/)) if (w.length > 60 && !/^https:\/\//.test(w)) add('overflow', 'warning', { word: w.slice(0, 20) }, b.id);
  }
  if (p.author.website && !safeUrl(p.author.website)) add('badLink', 'error', { url: p.author.website.slice(0, 40) });
  for (const i of validatePattern(p)) if (i.code === 'V01' || i.code === 'V02') add('countMismatch', 'error', i.params as Record<string, string | number>);
  if ((o.inkRatio ?? 0) > 0.35) add('inkHigh', 'warning', { pct: Math.round((o.inkRatio ?? 0) * 100) });
  return out;
}
