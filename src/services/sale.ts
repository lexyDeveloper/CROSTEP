/** 12.6: paquete de venta (carpeta o ZIP de salida) y textos de listado generados a partir del patrón. */
import { zipSync, strToU8 } from 'fflate';
import { stitchMap } from '../core/catalog.ts';
import { pieceTotals } from '../core/count.ts';
import { safeFileName } from '../core/text.ts';
import { validatePattern } from '../core/validate.ts';
import type { Pattern } from '../core/types.ts';

type Lang = 'es' | 'en';
const T = {
  features: { es: ['{n} pieza(s), {r} vueltas, {s} puntos', 'Terminología {t} con tabla de equivalencias', 'Paleta con nombre y código de cada color', 'Lista de materiales con cantidades', 'Instrucciones con conteo por vuelta'], en: ['{n} piece(s), {r} rounds, {s} stitches', '{t} terminology with equivalents table', 'Palette with name and code for every color', 'Materials list with quantities', 'Round-by-round instructions with stitch counts'] },
  faq: { es: [['¿Qué recibo?', 'Un PDF descargable listo para imprimir.'], ['¿Qué nivel de dificultad tiene?', 'Nivel {d} de 5.'], ['¿Puedo vender lo que teje con este patrón?', '{l}']], en: [['What do I get?', 'A printable downloadable PDF.'], ['How hard is it?', 'Level {d} of 5.'], ['Can I sell what I make from this pattern?', '{l}']] },
  license: {
    es: { personal: 'Solo uso personal. No se permite revender ni redistribuir el patrón.', 'personal-sell': 'Uso personal. Puedes vender productos terminados citando a la autora o autor; no se permite redistribuir el patrón.', 'cc-by': 'CC BY: puedes compartir y adaptar con atribución.', 'cc-by-nc': 'CC BY-NC: con atribución y sin fines comerciales.', 'cc-by-sa': 'CC BY-SA: con atribución y compartiendo bajo la misma licencia.', 'public-domain': 'Dominio público: sin restricciones.', custom: 'Licencia personalizada: consulta el texto completo.' },
    en: { personal: 'Personal use only. Reselling or redistributing the pattern is not allowed.', 'personal-sell': 'Personal use. You may sell finished items with credit to the designer; redistributing the pattern is not allowed.', 'cc-by': 'CC BY: share and adapt with attribution.', 'cc-by-nc': 'CC BY-NC: with attribution, non-commercial.', 'cc-by-sa': 'CC BY-SA: with attribution, share alike.', 'public-domain': 'Public domain: no restrictions.', custom: 'Custom license: see the full text.' },
  },
} as const;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export const licenseSummary = (p: Pattern, lang: Lang): string => T.license[lang][p.license.type as keyof (typeof T.license)['es']] ?? '';

export function listing(p: Pattern, lang: Lang) {
  const defs = stitchMap(p.customStitches);
  let rounds = 0, stitches = 0;
  for (const x of p.pieces) { const t = pieceTotals(x, defs); rounds += t.rounds; stitches += t.stitches; }
  const features = T.features[lang].map((f) => fill(f, { n: p.pieces.length, r: rounds, s: stitches, t: p.terminology.toUpperCase() }));
  const faq = T.faq[lang].map(([q, a]) => [q!, fill(a!, { d: p.difficulty, l: licenseSummary(p, lang) })] as const);
  const title = p.commerce?.listingTitle || `${p.title} — ${lang === 'es' ? 'patrón de crochet PDF' : 'crochet pattern PDF'}`;
  const description = p.commerce?.listingText || [p.description, '', ...features.map((x) => `• ${x}`), '', ...faq.map(([q, a]) => `${q}\n${a}`)].join('\n').trim();
  const tags = (p.commerce?.listingTags.length ? p.commerce.listingTags : [...p.tags, p.category, 'crochet', 'amigurumi pattern']).slice(0, 13).map((x) => x.slice(0, 20));
  return { title: title.slice(0, 140), description, features, faq, tags };
}

export function buyerMessage(p: Pattern, lang: Lang, password?: string): string {
  const base = lang === 'es'
    ? `¡Gracias por tu compra de «${p.title}»!\n\nEncontrarás el PDF adjunto. Si incluiste el archivo .crostep, ábrelo con la app CROSTEP (Biblioteca › Importar).`
    : `Thank you for buying “${p.title}”!\n\nThe PDF is attached. If you got the .crostep file, open it with CROSTEP (Library › Import).`;
  const pw = password ? (lang === 'es' ? `\n\nContraseña del archivo sellado: ${password}` : `\n\nPassword for the sealed file: ${password}`) : '';
  return `${base}${pw}\n\n${licenseSummary(p, lang)}\n— ${p.author.displayName}`;
}

export interface ChecklistItem { id: string; ok: boolean; manual: boolean }
/** 12.10: lo verificable se calcula; lo que solo la persona puede juzgar se marca a mano. */
export function checklist(p: Pattern, manual: Record<string, boolean>): ChecklistItem[] {
  const errors = validatePattern(p).filter((i) => i.severity === 'error').length;
  const safetyEyes = p.placements.some((x) => x.type === 'safetyEye') || p.materials.some((m) => m.kind === 'safetyEye');
  const hasWarning = p.steps.some((s) => s.notice === 'caution') || !!p.pdfDesign?.blocks.some((b) => b.type === 'tips' && !b.hidden);
  const auto = (id: string, ok: boolean): ChecklistItem => ({ id, ok, manual: false });
  const hand = (id: string): ChecklistItem => ({ id, ok: !!manual[id], manual: true });
  return [
    auto('validation', errors === 0),
    hand('counts3d'),
    auto('authorLicense', !!p.author.displayName.trim() && !!p.license.type && !!p.updatedAt && p.revision >= 1),
    auto('paletteMaterials', p.palette.length > 0 && p.palette.every((c) => c.colorName.trim() !== '' || c.alias !== '') && (p.materials.length > 0 || p.placements.length > 0)),
    auto('terminology', !!p.terminology),
    auto('imagesAlt', p.media.every((m) => m.alt.trim() !== '')),
    auto('childSafety', !safetyEyes || hasWarning),
    hand('thirdParty'),
  ];
}

export interface PackageInput {
  pattern: Pattern; lang: Lang; pdf: Uint8Array; pdfName: string; crostep?: Uint8Array; images: { name: string; bytes: Uint8Array }[]; password?: string;
  price?: { value: number; currency: string; fee: number };
}
export function salePackage(i: PackageInput): Uint8Array {
  const l = listing(i.pattern, i.lang);
  const files: Record<string, Uint8Array> = {
    [safeFileName(i.pdfName)]: i.pdf,
    'listado.txt': strToU8(`${l.title}\n\n${l.description}\n\nTags: ${l.tags.join(', ')}\n`),
    'licencia.txt': strToU8(`${i.pattern.license.type}\n${licenseSummary(i.pattern, i.lang)}\n\n${i.pattern.license.text}\n`),
    'mensaje-al-comprador.txt': strToU8(buyerMessage(i.pattern, i.lang, i.password)),
    'precio.txt': strToU8(i.price ? `${i.price.value} ${i.price.currency}\nComisión estimada: ${i.price.fee}\n` : 'Sin precio definido\n'),
  };
  if (i.crostep) files[`${safeFileName(i.pattern.title) || 'patron'}.crostep`] = i.crostep;
  i.images.forEach((im, k) => (files[`imagenes/${String(k + 1).padStart(2, '0')}-${safeFileName(im.name) || 'imagen'}.jpg`] = im.bytes));
  return zipSync(files, { level: 6 });
}
