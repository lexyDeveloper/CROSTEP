import { newId } from '../core/ids.ts';
import type { BlockType, Pattern, PdfBlock, PdfDesign } from '../core/types.ts';

export const TEMPLATES_1_0 = ['classic', 'visual', 'compact'] as const;
export type TemplateName = (typeof TEMPLATES_1_0)[number];
export interface TemplateParams { cols: 1 | 2; swatch: 's' | 'm' | 'l'; showCharts: boolean; heroScale: 's' | 'm' | 'l'; accentUse: boolean }
export const TEMPLATE_PARAMS: Record<TemplateName, TemplateParams> = {
  classic: { cols: 1, swatch: 'm', showCharts: false, heroScale: 'm', accentUse: false },
  visual: { cols: 1, swatch: 'l', showCharts: true, heroScale: 'l', accentUse: true },
  compact: { cols: 2, swatch: 's', showCharts: false, heroScale: 's', accentUse: false },
};
/** El acento sale de la paleta solo si se lee bien sobre papel blanco (WCAG 4.5:1). */
const readable = (c: number | undefined): number => (c !== undefined && 1.05 / (lum(c) + 0.05) >= 4.5 ? c : 0x4a3aa8);
const lum = (c: number): number => {
  const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((c >> 16) & 255) + 0.7152 * f((c >> 8) & 255) + 0.0722 * f(c & 255);
};
export const block = (type: BlockType, over: Partial<PdfBlock> = {}): PdfBlock => ({
  id: newId(), type, hidden: false, text: '', align: 'left', size: 'm', border: false, ...over,
});
/** Diseño inicial de una plantilla base: todos los bloques de datos, sin saltos manuales. */
export function newDesign(template: TemplateName, p: Pick<Pattern, 'pieces' | 'palette' | 'placements' | 'joins'>): PdfDesign {
  const tp = TEMPLATE_PARAMS[template];
  // Un tapiz (pieza plana de varios colores) se lee mejor en cuadrícula: la gráfica va visible aunque la plantilla no la traiga.
  const tapestry = p.palette.length > 1 && p.pieces.some((x) => x.workType === 'rows' && x.rounds.length > 1);
  const blocks: PdfBlock[] = [
    block('cover', { align: 'center', size: tp.heroScale }),
    block('spec'),
    block('palette', { size: tp.swatch }),
    block('materials'),
    block('abbreviations'),
    block('pieces', { size: template === 'compact' ? 's' : 'm' }),
    block('chart', { hidden: !tp.showCharts && !tapestry }),
    block('assembly', { hidden: p.pieces.length < 2 }),
    block('steps'),
    block('gallery'),
    block('measures', { hidden: p.placements.length === 0 }),
    block('tips'),
    block('license'),
    block('credits'),
  ];
  return {
    template, pageSize: 'A4', margin: template === 'compact' ? 14 : 18, textScale: 1,
    accent: readable(p.palette[0]?.color), header: '', footer: '', blocks,
  };
}
