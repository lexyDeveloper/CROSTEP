/**
 * Codificación en el archivo: los grupos anidados se guardan como lista plana en preorden con su
 * nivel, para respetar el tope de 12 niveles de la estructura binaria (7.3).
 */
import { LIMITS } from '../core/limits.ts';
import type { Instruction, Pattern } from '../core/types.ts';
import { fail } from './errors.ts';

type Flat = Record<string, unknown> & { d: number };

export function flatten(items: readonly Instruction[], d = 0, out: Flat[] = []): Flat[] {
  for (const it of items) {
    if (it.kind === 'group') {
      out.push({ kind: 'group', repeat: it.repeat, d });
      flatten(it.items, d + 1, out);
    } else out.push({ ...it, d });
  }
  return out;
}

export function unflatten(flat: unknown): unknown[] {
  if (!Array.isArray(flat)) return fail('schema', 'instructions');
  if (flat.length > LIMITS.instructions * 10) return fail('limit', 'instructions');
  const root: unknown[] = [];
  const stack: unknown[][] = [root];
  for (const raw of flat) {
    const { d, ...rest } = (raw ?? {}) as Flat;
    if (!Number.isInteger(d) || d < 0 || d >= stack.length) return fail('schema', 'depth');
    stack.length = d + 1;
    if (rest['kind'] === 'group') {
      if (d >= LIMITS.nesting) return fail('limit', 'nesting');
      const items: unknown[] = [];
      stack[d]!.push({ ...rest, items });
      stack.push(items);
    } else stack[d]!.push(rest);
  }
  return root;
}

type AnyRound = { instructions?: unknown };
type AnyPattern = { pieces?: { rounds?: AnyRound[] }[] };

function mapRounds(p: AnyPattern, fn: (x: never) => unknown): unknown {
  if (!Array.isArray(p?.pieces)) return p;
  return {
    ...p,
    pieces: p.pieces.map((piece) =>
      Array.isArray(piece?.rounds)
        ? { ...piece, rounds: piece.rounds.map((r) => ({ ...r, instructions: fn(r?.instructions as never) })) }
        : piece,
    ),
  };
}
export const toWire = (p: Pattern): unknown => mapRounds(p as unknown as AnyPattern, flatten);
export const fromWire = (p: unknown): unknown => mapRounds(p as AnyPattern, unflatten);
