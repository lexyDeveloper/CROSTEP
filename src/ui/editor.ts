/** Operaciones puras del editor de vueltas (testeables sin interfaz). */
import { roundSpan } from '../core/count.ts';
import { newId } from '../core/ids.ts';
import type { Instruction, Piece, Round } from '../core/types.ts';
import { deepClone } from '../core/clone.ts';

/** 6.2: tras insertar, borrar o mover, la numeración vuelve a ser continua y respeta los rangos. */
export function renumber(piece: Piece, from = 1): void {
  let n = from;
  for (const r of piece.rounds) {
    const span = roundSpan(r);
    r.number = n;
    if (r.numberEnd !== undefined) r.numberEnd = n + span - 1;
    n += span;
  }
}

export const nextNumber = (piece: Piece): number => {
  const last = piece.rounds.at(-1);
  return last ? (last.numberEnd ?? last.number) + 1 : 1;
};

export const cloneInstructions = (items: readonly Instruction[]): Instruction[] => deepClone(items) as Instruction[];

export function makeRound(piece: Piece, instructions: Instruction[], extra: Partial<Round> = {}): Round {
  return {
    id: newId(), number: nextNumber(piece), instructions: cloneInstructions(instructions), note: '',
    turnChain: 0, direction: 'rs', ...extra,
  };
}

export function insertRound(piece: Piece, round: Round, index = piece.rounds.length): void {
  piece.rounds.splice(index, 0, round);
  renumber(piece);
}
export function removeRound(piece: Piece, id: string): Round | undefined {
  const i = piece.rounds.findIndex((r) => r.id === id);
  if (i < 0) return undefined;
  const [gone] = piece.rounds.splice(i, 1);
  renumber(piece);
  return gone;
}
export function duplicateRound(piece: Piece, id: string): Round | undefined {
  const i = piece.rounds.findIndex((r) => r.id === id);
  const src = piece.rounds[i];
  if (!src) return undefined;
  const copy: Round = { ...deepClone(src), id: newId() };
  insertRound(piece, copy, i + 1);
  return copy;
}
export function moveRound(piece: Piece, id: string, delta: -1 | 1): void {
  const i = piece.rounds.findIndex((r) => r.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= piece.rounds.length) return;
  const [r] = piece.rounds.splice(i, 1);
  piece.rounds.splice(j, 0, r!);
  renumber(piece);
}

/** Duplica una pieza con ids nuevos (también de vueltas y anclajes). */
export function duplicatePiece(p: { pieces: Piece[] }, id: string): Piece | undefined {
  const src = p.pieces.find((x) => x.id === id);
  if (!src) return undefined;
  const copy = deepClone(stateless(src));
  copy.id = newId();
  copy.name = `${src.name} (2)`;
  copy.rounds.forEach((r) => (r.id = newId()));
  copy.anchors.forEach((a) => (a.id = newId()));
  p.pieces.splice(p.pieces.indexOf(src) + 1, 0, copy);
  return copy;
}
const stateless = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
