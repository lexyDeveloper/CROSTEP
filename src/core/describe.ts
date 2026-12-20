/** Texto legible del patrón, derivado del modelo (nunca se guarda). */
import { stitchMap, type StitchDef } from './catalog.ts';
import { countInstructions, flattenRound } from './count.ts';
import type { Instruction, Lang, PaletteEntry, Piece, Round, Terminology } from './types.ts';

const WORDS = {
  es: {
    ring: 'anillo mágico de', color: 'cambiar a', cut: 'cortar hilo', mark: 'marcar punto', stuff: 'rellenar',
    close: 'cerrar', sew: 'coser', embroider: 'bordar', front: 'hebra delantera', back: 'hebra trasera', in: 'en',
  },
  en: {
    ring: 'magic ring of', color: 'change to', cut: 'cut yarn', mark: 'place marker', stuff: 'stuff',
    close: 'close', sew: 'sew', embroider: 'embroider', front: 'FLO', back: 'BLO', in: 'in',
  },
};
const words = (l: Lang) => (l === 'es' ? WORDS.es : WORDS.en);

export interface DescribeOptions {
  terminology: Terminology;
  lang: Lang;
  palette: readonly PaletteEntry[];
  custom?: readonly StitchDef[];
  /** Color vigente al empezar: los puntos de ese color no lo repiten. */
  color?: string;
}

export function describeInstructions(items: readonly Instruction[], o: DescribeOptions): string {
  const defs = stitchMap(o.custom);
  const w = words(o.lang);
  const colorName = (id?: string) => o.palette.find((e) => e.id === id)?.alias ?? '?';
  const parts: string[] = [];
  let current: string | undefined = o.color;
  for (const it of items) {
    if (it.kind === 'group') {
      const inner = describeInstructions(it.items, { ...o, color: current });
      parts.push(it.repeat > 1 ? `(${inner}) x ${it.repeat}` : `(${inner})`);
    } else if (it.kind === 'action') {
      if (it.actionId === 'color') {
        current = it.colorRef;
        parts.push(`${w.color} ${colorName(it.colorRef)}`);
      } else parts.push(w[it.actionId]);
    } else {
      const abbr = defs.get(it.stitchId)?.terms[o.terminology].abbr ?? it.stitchId;
      let s = it.placement === 'ring' ? `${w.ring} ${it.count} ${abbr}` : `${it.count} ${abbr}`;
      if (it.loop !== 'both') s += ` ${w[it.loop]}`;
      if (it.colorRef && it.colorRef !== current) s += ` {${colorName(it.colorRef)}}`;
      parts.push(s);
    }
  }
  return parts.join(', ');
}

export const roundLabel = (r: Round, lang: Lang, rows = false): string => {
  const p = rows ? (lang === 'es' ? 'H' : 'Row ') : lang === 'es' ? 'V' : 'R';
  return r.numberEnd ? `${p}${r.number}-${p}${r.numberEnd}` : `${p}${r.number}`;
};

export function describeRound(r: Round, o: DescribeOptions, rows = false): string {
  const c = countInstructions(r.instructions, stitchMap(o.custom));
  const note = r.note ? ` — ${r.note}` : '';
  return `${roundLabel(r, o.lang, rows)}: ${describeInstructions(r.instructions, o)} (${c.produced})${note}`;
}

export function describePiece(piece: Piece, o: DescribeOptions): string {
  const head = piece.quantity > 1 ? `${piece.name} (x${piece.quantity})` : piece.name;
  let color: string = piece.startColor;
  const lines = piece.rounds.map((r) => {
    const line = describeRound(r, { ...o, color }, piece.workType === 'rows');
    color = flattenRound(r, color).endColor;
    return line;
  });
  return [head, ...lines].join('\n');
}
