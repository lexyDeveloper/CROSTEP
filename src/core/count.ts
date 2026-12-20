/** Motor de conteo (6.2): consumidos y producidos por vuelta. */
import type { StitchDef } from './catalog.ts';
import { LIMITS, LimitError } from './limits.ts';
import type { Id, Instruction, Loop, Piece, Round, StitchInstruction } from './types.ts';

export interface RoundCount {
  consumed: number;
  produced: number;
  /** Operaciones de tejido (para hilo y altura). */
  stitches: number;
}

export function countInstructions(
  items: readonly Instruction[], defs: ReadonlyMap<string, StitchDef>, depth = 0,
): RoundCount {
  const total = { consumed: 0, produced: 0, stitches: 0 };
  for (const it of items) {
    if (it.kind === 'stitch') {
      const d = defs.get(it.stitchId);
      if (!d) continue;
      // Varios puntos en el mismo punto/anillo no consumen puntos nuevos de la vuelta anterior.
      const shares = it.placement === 'same' || it.placement === 'ring' || it.placement === 'chainSpace';
      total.consumed += shares ? 0 : d.consumes * it.count;
      total.produced += d.produces * it.count;
      total.stitches += it.count;
    } else if (it.kind === 'group') {
      if (depth >= LIMITS.nesting) throw new LimitError('nesting');
      const inner = countInstructions(it.items, defs, depth + 1);
      total.consumed += inner.consumed * it.repeat;
      total.produced += inner.produced * it.repeat;
      total.stitches += inner.stitches * it.repeat;
    }
    if (total.produced > LIMITS.projectStitches || total.stitches > LIMITS.projectStitches)
      throw new LimitError('projectStitches');
  }
  return total;
}

export interface ExpandedRound {
  number: number;
  round: Round;
  count: RoundCount;
}

export const roundSpan = (r: Round): number => Math.max(1, (r.numberEnd ?? r.number) - r.number + 1);

/** 6.2.3: un rango de vueltas iguales se expande para el 3D, el PDF y el modo Tejiendo. */
export function expandRounds(piece: Piece, defs: ReadonlyMap<string, StitchDef>): ExpandedRound[] {
  const out: ExpandedRound[] = [];
  for (const round of piece.rounds) {
    const count = countInstructions(round.instructions, defs);
    const span = roundSpan(round);
    for (let i = 0; i < span; i++) {
      if (out.length >= LIMITS.rounds) throw new LimitError('rounds');
      out.push({ number: round.number + i, round, count });
    }
  }
  return out;
}

/** Secuencia plana punto por punto (color y hebra), con tope. */
export interface FlatStitch {
  stitchId: string;
  color: Id;
  loop: Loop;
}
export function flattenRound(
  round: Round, startColor: Id, max: number = LIMITS.roundStitches,
): { list: FlatStitch[]; endColor: Id } {
  const list: FlatStitch[] = [];
  let color = startColor;
  const walk = (items: readonly Instruction[], depth: number): void => {
    for (const it of items) {
      if (list.length >= max) return;
      if (it.kind === 'stitch') {
        const c = it.colorRef ?? color;
        for (let i = 0; i < it.count && list.length < max; i++)
          list.push({ stitchId: it.stitchId, color: c, loop: it.loop });
      } else if (it.kind === 'group') {
        if (depth >= LIMITS.nesting) throw new LimitError('nesting');
        for (let i = 0; i < it.repeat && list.length < max; i++) walk(it.items, depth + 1);
      } else if (it.actionId === 'color' && it.colorRef) color = it.colorRef;
    }
  };
  walk(round.instructions, 0);
  return { list, endColor: color };
}

export interface PieceTotals {
  rounds: number;
  stitches: number;
  lastCount: number;
}
export function pieceTotals(piece: Piece, defs: ReadonlyMap<string, StitchDef>): PieceTotals {
  let rounds = 0;
  let stitches = 0;
  let lastCount = 0;
  for (const r of piece.rounds) {
    const c = countInstructions(r.instructions, defs);
    const span = roundSpan(r);
    rounds += span;
    stitches += c.produced * span;
    lastCount = c.produced;
  }
  return { rounds, stitches, lastCount };
}

export const stitchInstr = (
  stitchId: string, count = 1, extra: Partial<StitchInstruction> = {},
): StitchInstruction => ({ kind: 'stitch', stitchId, count, placement: 'next', loop: 'both', ...extra });
