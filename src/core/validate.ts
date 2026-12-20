/** 6.6: validaciones V01–V10. No impiden guardar; sí el paquete de venta. */
import { stitchMap } from './catalog.ts';
import { countInstructions, roundSpan } from './count.ts';
import type { Instruction, Pattern, Piece } from './types.ts';

export type Severity = 'error' | 'warning' | 'info';
export type Code = 'V01' | 'V02' | 'V03' | 'V04' | 'V05' | 'V06' | 'V07' | 'V08' | 'V09' | 'V10';
export interface Issue {
  code: Code;
  severity: Severity;
  pieceId?: string;
  roundId?: string;
  round?: number;
  params: Record<string, string | number>;
}

export const SEVERITY: Record<Code, Severity> = {
  V01: 'error', V02: 'warning', V03: 'warning', V04: 'error', V05: 'warning',
  V06: 'warning', V07: 'error', V08: 'info', V09: 'warning', V10: 'error',
};

function colorsOf(items: readonly Instruction[], out: Set<string>): void {
  for (const it of items) {
    if (it.kind === 'group') colorsOf(it.items, out);
    else if (it.colorRef) out.add(it.colorRef);
  }
}
const hasAction = (items: readonly Instruction[], ids: string[]): boolean =>
  items.some((it) =>
    it.kind === 'group' ? hasAction(it.items, ids) : it.kind === 'action' && ids.includes(it.actionId),
  );

export function validatePattern(p: Pattern): Issue[] {
  const defs = stitchMap(p.customStitches);
  const issues: Issue[] = [];
  const add = (code: Code, params: Issue['params'] = {}, at: Partial<Issue> = {}) =>
    issues.push({ code, severity: SEVERITY[code], params, ...at });
  const palette = new Set(p.palette.map((e) => e.id));
  const used = new Set<string>();

  for (const piece of p.pieces) {
    used.add(piece.startColor);
    if (!palette.has(piece.startColor)) add('V04', { piece: piece.name }, { pieceId: piece.id });
    validateRounds(piece, defs, palette, used, add);
    const last = piece.rounds.at(-1);
    if (last && piece.workType !== 'rows' && piece.workType !== 'motif' && !hasAction(last.instructions, ['close', 'sew', 'stuff']))
      add('V05', { piece: piece.name }, { pieceId: piece.id });
  }

  // V06: piezas sueltas. El cuerpo principal es la pieza con más puntos.
  if (p.pieces.length > 1) {
    const size = (x: Piece) =>
      x.rounds.reduce((n, r) => n + countInstructions(r.instructions, defs).produced * roundSpan(r), 0);
    const main = p.pieces.reduce((a, b) => (size(b) > size(a) ? b : a));
    const joined = new Set(p.joins.flatMap((j) => [j.childPiece, j.parentPiece]));
    for (const piece of p.pieces)
      if (piece.id !== main.id && !joined.has(piece.id)) add('V06', { piece: piece.name }, { pieceId: piece.id });
  }

  const pieces = new Map(p.pieces.map((x) => [x.id, x]));
  const onSurface = (piece: Piece, anchorId: string): boolean => {
    const a = piece.anchors.find((x) => x.id === anchorId);
    if (!a) return false;
    const max = Math.max(0, ...piece.rounds.map((r) => r.numberEnd ?? r.number));
    return a.roundNumber >= 1 && a.roundNumber <= max && Math.abs(a.offset) <= 30;
  };
  for (const pl of p.placements) {
    const piece = pieces.get(pl.pieceRef);
    if (!piece || !piece.anchors.some((a) => a.id === pl.anchorRef)) add('V10', {});
    else if (!onSurface(piece, pl.anchorRef)) add('V07', { piece: piece.name }, { pieceId: piece.id });
  }
  for (const j of p.joins) {
    const c = pieces.get(j.childPiece);
    const parent = pieces.get(j.parentPiece);
    if (!c?.anchors.some((a) => a.id === j.childAnchor) || !parent?.anchors.some((a) => a.id === j.parentAnchor))
      add('V10', {});
  }
  if (hasCycle(p)) add('V10', {});

  for (const e of p.palette) if (!used.has(e.id)) add('V08', { color: e.alias });
  if (!p.gauge.stitches || !p.gauge.rounds) add('V09');
  return issues;
}

function validateRounds(
  piece: Piece, defs: ReturnType<typeof stitchMap>, palette: Set<string>, used: Set<string>,
  add: (code: Code, params?: Issue['params'], at?: Partial<Issue>) => void,
): void {
  let prev: number | null = null;
  for (const r of piece.rounds) {
    const at = { pieceId: piece.id, roundId: r.id, round: r.number };
    const colors = new Set<string>();
    colorsOf(r.instructions, colors);
    for (const c of colors) {
      used.add(c);
      if (!palette.has(c)) add('V04', { round: r.number, piece: piece.name }, at);
    }
    const c = countInstructions(r.instructions, defs);
    if (prev === null) {
      // Primera vuelta: se teje en el anillo o la cadena base; no hay vuelta anterior.
      if (piece.startType === 'foundationChain' && piece.workType === 'rows') prev = null;
    } else if (c.consumed > 0 && c.consumed !== prev) {
      add('V01', { round: r.number, consumed: c.consumed, available: prev }, at);
    }
    // Un rango de vueltas iguales exige conservar el conteo.
    if (roundSpan(r) > 1 && c.consumed > 0 && c.consumed !== c.produced)
      add('V01', { round: r.number + 1, consumed: c.consumed, available: c.produced }, at);
    if (r.expectedCount !== undefined && r.expectedCount !== c.produced)
      add('V02', { round: r.number, expected: r.expectedCount, got: c.produced }, at);
    if (prev !== null && prev > 0 && c.produced > 0 && (c.produced > prev * 2 || c.produced * 2 < prev))
      add('V03', { round: r.number, from: prev, to: c.produced }, at);
    if (c.produced > 0) prev = c.produced;
  }
}

/** 8.10.10: sin ciclos en el ensamble. */
export function hasCycle(p: Pick<Pattern, 'joins'>): boolean {
  const next = new Map<string, string[]>();
  for (const j of p.joins) next.set(j.childPiece, [...(next.get(j.childPiece) ?? []), j.parentPiece]);
  const state = new Map<string, 1 | 2>();
  const visit = (n: string): boolean => {
    if (state.get(n) === 1) return true;
    if (state.get(n) === 2) return false;
    state.set(n, 1);
    const bad = (next.get(n) ?? []).some(visit);
    state.set(n, 2);
    return bad;
  };
  return [...next.keys()].some(visit);
}
