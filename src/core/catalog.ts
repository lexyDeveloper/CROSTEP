/**
 * 6.3: catálogo de puntos como datos versionados. Cada punto declara cuántos puntos
 * consume de la vuelta anterior y cuántos produce (6.2).
 */
import type { Terminology } from './types.ts';

export const CATALOG_VERSION = 1;
export const STITCH_CATEGORIES = ['inicio', 'base', 'cantidad', 'agrupados', 'texturas', 'personalizado'] as const;
export type StitchCategory = (typeof STITCH_CATEGORIES)[number];

export interface TermSet {
  name: string;
  abbr: string;
}
export interface StitchDef {
  id: string;
  terms: Record<Terminology, TermSet>;
  symbol: string;
  consumes: number;
  produces: number;
  heightFactor: number;
  widthFactor: number;
  yarnFactor: number;
  category: StitchCategory;
  builtin: boolean;
}

type T = [name: string, abbr: string];
function def(
  id: string, category: StitchCategory, symbol: string, consumes: number, produces: number,
  h: number, w: number, yarn: number, lat: T, es: T, us: T, uk: T,
): StitchDef {
  const t = ([name, abbr]: T): TermSet => ({ name, abbr });
  return {
    id, category, symbol, consumes, produces, heightFactor: h, widthFactor: w, yarnFactor: yarn,
    builtin: true, terms: { 'es-lat': t(lat), 'es-es': t(es), us: t(us), uk: t(uk) },
  };
}

export const STITCHES: readonly StitchDef[] = [
  def('mr', 'inicio', 'ring', 0, 0, 0, 0, 1, ['anillo mágico', 'am'], ['anillo mágico', 'am'], ['magic ring', 'mr'], ['magic ring', 'mr']),
  def('chring', 'inicio', 'chring', 0, 0, 0, 0, 1, ['anillo de cadenas', 'anc'], ['anillo de cadenetas', 'anc'], ['chain ring', 'ch-ring'], ['chain ring', 'ch-ring']),
  def('ch', 'base', 'ch', 0, 1, 0.35, 1, 0.4, ['cadena', 'cad'], ['cadeneta', 'cad'], ['chain', 'ch'], ['chain', 'ch']),
  def('slst', 'base', 'slst', 1, 1, 0.2, 1, 0.45, ['punto deslizado', 'pd'], ['punto raso', 'pr'], ['slip stitch', 'sl st'], ['slip stitch', 'sl st']),
  def('sc', 'base', 'sc', 1, 1, 1, 1, 1, ['punto bajo', 'pb'], ['punto bajo', 'pb'], ['single crochet', 'sc'], ['double crochet', 'dc']),
  def('hdc', 'base', 'hdc', 1, 1, 1.5, 1, 1.35, ['punto medio alto', 'pma'], ['media vareta', 'mv'], ['half double crochet', 'hdc'], ['half treble', 'htr']),
  def('dc', 'base', 'dc', 1, 1, 2, 1, 1.75, ['punto alto', 'pa'], ['vareta', 'v'], ['double crochet', 'dc'], ['treble', 'tr']),
  def('tr', 'base', 'tr', 1, 1, 3, 1, 2.4, ['punto alto doble', 'pad'], ['vareta doble', 'vd'], ['treble crochet', 'tr'], ['double treble', 'dtr']),
  def('dtr', 'base', 'dtr', 1, 1, 4, 1, 3.1, ['punto alto triple', 'pat'], ['vareta triple', 'vt'], ['double treble', 'dtr'], ['triple treble', 'ttr']),
  def('inc', 'cantidad', 'inc', 1, 2, 1, 2, 2, ['aumento', 'aum'], ['aumento', 'aum'], ['increase', 'inc'], ['increase', 'inc']),
  def('dec', 'cantidad', 'dec', 2, 1, 1, 1, 1.4, ['disminución', 'dism'], ['disminución', 'dism'], ['decrease', 'dec'], ['decrease', 'dec']),
  def('invdec', 'cantidad', 'invdec', 2, 1, 1, 1, 1.2, ['disminución invisible', 'disinv'], ['disminución invisible', 'disinv'], ['invisible decrease', 'invdec'], ['invisible decrease', 'invdec']),
  def('inc3', 'cantidad', 'inc3', 1, 3, 1, 3, 3, ['aumento doble', 'aumd'], ['aumento doble', 'aumd'], ['double increase', 'dinc'], ['double increase', 'dinc']),
  def('shell', 'agrupados', 'shell', 1, 3, 2, 3, 5.25, ['abanico', 'aba'], ['concha', 'con'], ['shell', 'sh'], ['shell', 'sh']),
  def('picot', 'agrupados', 'picot', 0, 0, 0.6, 0, 1.3, ['punto picot', 'picot'], ['piquillo', 'piq'], ['picot', 'picot'], ['picot', 'picot']),
  def('popcorn', 'agrupados', 'popcorn', 1, 1, 2, 1.4, 8.5, ['popcorn', 'pop'], ['palomita', 'pal'], ['popcorn', 'pc'], ['popcorn', 'pc']),
  def('cluster', 'agrupados', 'cluster', 1, 1, 2, 1.2, 4, ['racimo', 'rac'], ['racimo', 'rac'], ['cluster', 'cl'], ['cluster', 'cl']),
  def('puff', 'agrupados', 'puff', 1, 1, 2, 1.3, 5, ['punto burbuja', 'burb'], ['punto puff', 'puff'], ['puff stitch', 'puff'], ['puff stitch', 'puff']),
  def('bobble', 'agrupados', 'bobble', 1, 1, 2, 1.3, 7, ['bobble', 'bob'], ['mota', 'mota'], ['bobble', 'bo'], ['bobble', 'bo']),
  def('fpdc', 'texturas', 'fpdc', 1, 1, 1.8, 1, 2, ['punto alto en poste delantero', 'papd'], ['vareta en relieve delantera', 'vrd'], ['front post double crochet', 'fpdc'], ['front post treble', 'fptr']),
  def('bpdc', 'texturas', 'bpdc', 1, 1, 1.8, 1, 2, ['punto alto en poste trasero', 'papt'], ['vareta en relieve trasera', 'vrt'], ['back post double crochet', 'bpdc'], ['back post treble', 'bptr']),
  def('moss', 'texturas', 'moss', 2, 2, 1, 2, 1.6, ['punto musgo', 'musgo'], ['punto musgo', 'musgo'], ['moss stitch', 'moss'], ['moss stitch', 'moss']),
  def('linen', 'texturas', 'linen', 2, 2, 1, 2, 1.7, ['punto lino', 'lino'], ['punto lino', 'lino'], ['linen stitch', 'linen'], ['linen stitch', 'linen']),
  // Ampliación 1.5
  def('qtr', 'base', 'qtr', 1, 1, 5, 1, 3.8, ['punto alto cuádruple', 'pac'], ['vareta cuádruple', 'vc'], ['triple treble', 'ttr'], ['quadruple treble', 'qtr']),
  def('crab', 'texturas', 'crab', 1, 1, 0.8, 1, 1.3, ['punto cangrejo', 'cang'], ['punto cangrejo', 'cang'], ['crab stitch', 'crab'], ['crab stitch', 'crab']),
  def('loop', 'texturas', 'loop', 1, 1, 1, 1, 2.6, ['punto bucle', 'bucle'], ['punto de rizo', 'rizo'], ['loop stitch', 'lp'], ['loop stitch', 'lp']),
  def('bullion', 'texturas', 'bullion', 1, 1, 2, 1.2, 4.5, ['punto bullion', 'bull'], ['punto bullion', 'bull'], ['bullion stitch', 'bls'], ['bullion stitch', 'bls']),
  def('waffle', 'texturas', 'waffle', 3, 3, 2, 3, 6, ['punto waffle', 'waffle'], ['punto gofre', 'gofre'], ['waffle stitch', 'waffle'], ['waffle stitch', 'waffle']),
  def('tss', 'base', 'tss', 1, 1, 1.1, 1, 1.3, ['punto simple tunecino', 'pst'], ['punto simple tunecino', 'pst'], ['tunisian simple stitch', 'tss'], ['tunisian simple stitch', 'tss']),
];

export const BUILTIN = new Map(STITCHES.map((s) => [s.id, s]));

export function stitchMap(custom: readonly StitchDef[] = []): ReadonlyMap<string, StitchDef> {
  if (!custom.length) return BUILTIN;
  const m = new Map(BUILTIN);
  for (const s of custom) if (!m.has(s.id)) m.set(s.id, s);
  return m;
}

/** Equivalencias de los 13 nombres del prototipo (7.6). */
export const PROTOTYPE_NAMES: ReadonlyMap<string, string> = new Map([
  ['anillo magico', 'mr'], ['punto bajo', 'sc'], ['aumento', 'inc'], ['disminucion', 'dec'],
  ['cadena', 'ch'], ['punto deslizado', 'slst'], ['punto medio alto', 'hdc'], ['medio alto', 'hdc'],
  ['punto alto doble', 'tr'], ['alto doble', 'tr'], ['punto alto triple', 'dtr'], ['alto triple', 'dtr'],
  ['punto alto', 'dc'], ['alto', 'dc'], ['picot', 'picot'], ['punto picot', 'picot'],
  ['abanico', 'shell'], ['popcorn', 'popcorn'], ['punto popcorn', 'popcorn'],
]);
