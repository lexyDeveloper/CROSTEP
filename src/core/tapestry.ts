/**
 * Imagen → tapiz (v2.0). Convierte una cuadrícula de color en una pieza de trabajo plano
 * (filas de punto bajo con cambio de color). Es puro: no toca DOM ni red.
 *
 * Convención de lectura (gráfica de tapiz): se teje de abajo hacia arriba; las filas impares
 * (por el revés) se leen de derecha a izquierda, así que se recorren invertidas.
 */
import { colorDistance, quantize } from './calculators.ts';
import { newId } from './ids.ts';
import { stitchInstr } from './count.ts';
import { LIMITS } from './limits.ts';
import { newPiece, paletteEntry } from './project.ts';
import type { Instruction, PaletteEntry, Piece, Round } from './types.ts';

export interface TapestryInput {
  /** RGBA de la imagen ya reducida al ancho en puntos. */
  rgba: ArrayLike<number>;
  width: number;
  height: number;
  colors: number;
}
export interface TapestryPlan {
  width: number;
  height: number;
  palette: number[];
  /** índice de color por celda, fila 0 = arriba de la imagen. */
  cells: number[];
}

export const MAX_TAPESTRY_COLORS = 8;
export const MAX_TAPESTRY_SIDE = 120;

/** Reduce la imagen a `colors` colores y descarta lo transparente (se pinta de blanco). */
export function planTapestry(i: TapestryInput): TapestryPlan {
  if (!(i.width >= 1 && i.height >= 1) || i.width > MAX_TAPESTRY_SIDE || i.height > MAX_TAPESTRY_SIDE) {
    throw new RangeError('tapestry size');
  }
  if (i.rgba.length < i.width * i.height * 4) throw new RangeError('tapestry data');
  const k = Math.min(MAX_TAPESTRY_COLORS, Math.max(2, Math.floor(i.colors)));
  const flat = new Uint8ClampedArray(i.width * i.height * 4);
  for (let p = 0; p < i.width * i.height; p++) {
    const a = (i.rgba[p * 4 + 3] ?? 255) / 255;
    for (let c = 0; c < 3; c++) flat[p * 4 + c] = Math.round((i.rgba[p * 4 + c] ?? 0) * a + 255 * (1 - a));
    flat[p * 4 + 3] = 255;
  }
  const q = quantize(flat, k);
  // Solo se conservan los colores que de verdad aparecen, ordenados por uso (el fondo suele ser el 1.º).
  const uses = new Array<number>(q.palette.length).fill(0);
  for (const ix of q.index) uses[ix] = (uses[ix] ?? 0) + 1;
  const order = q.palette.map((_, n) => n).filter((n) => (uses[n] ?? 0) > 0).sort((a, b) => (uses[b] ?? 0) - (uses[a] ?? 0));
  const remap = new Map(order.map((old, n) => [old, n]));
  return {
    width: i.width,
    height: i.height,
    palette: order.map((n) => q.palette[n]!),
    cells: q.index.map((n) => remap.get(n)!),
  };
}

/** Instrucciones de una fila: un punto bajo por celda, agrupando tramos del mismo color. */
export function rowInstructions(cells: number[], ids: string[], prev: number | null): { items: Instruction[]; last: number } {
  const items: Instruction[] = [];
  let current = prev;
  let n = 0;
  const flush = (): void => { if (n > 0) items.push(stitchInstr('sc', n)); n = 0; };
  for (const c of cells) {
    if (c !== current) {
      flush();
      items.push({ kind: 'action', actionId: 'color', colorRef: ids[c]! });
      current = c;
    }
    n++;
  }
  flush();
  return { items, last: current ?? 0 };
}

export interface TapestryResult { piece: Piece; palette: PaletteEntry[] }

/** Construye la pieza y las entradas de paleta nuevas. `existing` ya cuenta para el tope de la paleta. */
export function buildTapestry(plan: TapestryPlan, name: string, existing: number, alias: (n: number) => string): TapestryResult {
  if (existing + plan.palette.length > LIMITS.palette) throw new RangeError('palette limit');
  if (plan.height > LIMITS.rounds) throw new RangeError('rounds limit');
  const palette = plan.palette.map((rgb, n) => paletteEntry(alias(n + 1), rgb));
  const ids = palette.map((p) => p.id);
  const piece = newPiece(name, ids[0]!);
  piece.workType = 'rows';
  piece.startType = 'foundationChain';
  let prev: number | null = 0; // la pieza empieza con el color 0
  const rounds: Round[] = [];
  for (let i = 0; i < plan.height; i++) {
    const y = plan.height - 1 - i; // se teje de abajo hacia arriba
    const row = plan.cells.slice(y * plan.width, (y + 1) * plan.width);
    const ws = i % 2 === 1;
    const { items, last } = rowInstructions(ws ? row.slice().reverse() : row, ids, prev);
    prev = last;
    rounds.push({
      id: newId(), number: i + 1, instructions: items, expectedCount: plan.width,
      note: '', turnChain: 1, direction: ws ? 'ws' : 'rs',
    });
  }
  piece.rounds = rounds;
  return { piece, palette };
}

/** Distancia media al color más cercano: sirve para avisar cuando la paleta se parece poco a la imagen. */
export function fidelity(rgba: ArrayLike<number>, plan: TapestryPlan): number {
  let sum = 0;
  const n = plan.width * plan.height;
  for (let p = 0; p < n; p++) {
    const src = ((rgba[p * 4]! & 255) << 16) | ((rgba[p * 4 + 1]! & 255) << 8) | (rgba[p * 4 + 2]! & 255);
    sum += colorDistance(src, plan.palette[plan.cells[p]!]!);
  }
  return n ? sum / n : 0;
}
