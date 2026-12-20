/** 6.5: asistente de formas y sugerencia lógica. Siempre es una propuesta editable. */
import { stitchMap } from './catalog.ts';
import { countInstructions, stitchInstr } from './count.ts';
import { newId } from './ids.ts';
import { LIMITS } from './limits.ts';
import type { Gauge, Id, Instruction, Piece, Round } from './types.ts';

export const SHAPES = ['sphere', 'hemisphere', 'cylinder', 'cone', 'disc', 'oval', 'teardrop', 'rectangle'] as const;
export type Shape = (typeof SHAPES)[number];
export interface ShapeParams {
  shape: Shape;
  diameterMm: number;
  diameter2Mm?: number;
  heightMm?: number;
  lengthMm?: number;
  base?: number;
}

/** Anchura y altura de un punto bajo en mm, con valores por defecto si no hay tensión (V09). */
export function stitchSize(g: Pick<Gauge, 'stitches' | 'rounds'>): { w: number; a: number } {
  return { w: 100 / (g.stitches || 20), a: 100 / (g.rounds || 20) };
}

const roundOf = (number: number, instructions: Instruction[], extra: Partial<Round> = {}): Round => ({
  id: newId(), number, instructions, note: '', turnChain: 0, direction: 'rs', ...extra,
});

/** Reparte `changes` aumentos o disminuciones en una vuelta de `from` puntos (H09). */
export function distribute(from: number, to: number, stagger = 0, color?: Id): Instruction[] {
  const diff = to - from;
  const sc = (n: number) => stitchInstr('sc', n, { colorRef: color });
  if (diff === 0) return [sc(from)];
  const isInc = diff > 0;
  const changes = Math.abs(diff);
  const id = isInc ? 'inc' : 'dec';
  const eats = isInc ? 1 : 2;
  const plain = from - changes * eats;
  if (plain < 0) throw new RangeError('distribution');
  const base = Math.floor(plain / changes);
  const extra = plain % changes;
  const change = () => stitchInstr(id, 1, { colorRef: color });
  if (extra === 0) {
    if (base === 0) return [stitchInstr(id, changes, { colorRef: color })];
    // Escalonado entre vueltas para evitar la forma de polígono.
    const lead = stagger % 2 ? Math.floor(base / 2) : base;
    const items: Instruction[] = lead ? [sc(lead), change()] : [change()];
    if (base - lead) items.push(sc(base - lead));
    return [{ kind: 'group', repeat: changes, items }];
  }
  const out: Instruction[] = [];
  const long = extra;
  const short = changes - extra;
  const grp = (n: number, k: number): void => {
    if (!k) return;
    out.push({ kind: 'group', repeat: k, items: n ? [sc(n), change()] : [change()] });
  };
  grp(base + 1, long);
  grp(base, short);
  return out;
}

/** Convierte una secuencia de conteos por vuelta en vueltas reales. */
function fromCounts(counts: number[], color: Id | undefined): Round[] {
  const rounds: Round[] = [];
  let prev = 0;
  counts.forEach((target, i) => {
    if (i === 0) rounds.push(roundOf(1, [stitchInstr('sc', target, { placement: 'ring', colorRef: color })]));
    else {
      const n = Math.max(Math.ceil(prev / 2), Math.min(prev * 2, target));
      rounds.push(roundOf(i + 1, distribute(prev, n, i, color)));
      target = n;
    }
    prev = target;
  });
  return rounds;
}

/** Agrupa vueltas rectas consecutivas en un rango (6.2.3). */
function compress(rounds: Round[]): Round[] {
  const out: Round[] = [];
  const plain = (r: Round) =>
    r.instructions.length === 1 && r.instructions[0]!.kind === 'stitch' && r.instructions[0]!.stitchId === 'sc' &&
    r.instructions[0]!.placement === 'next';
  for (const r of rounds) {
    const last = out.at(-1);
    if (last && plain(last) && plain(r) && (r.instructions[0] as { count: number }).count === (last.instructions[0] as { count: number }).count)
      last.numberEnd = r.number;
    else out.push(r);
  }
  return out;
}

export interface Proposal {
  rounds: Round[];
  workType: Piece['workType'];
  startType: Piece['startType'];
}

export function generateShape(p: ShapeParams, gauge: Pick<Gauge, 'stitches' | 'rounds'>, color?: Id): Proposal {
  const { w, a } = stitchSize(gauge);
  const base = Math.min(12, Math.max(4, Math.round(p.base ?? 6)));
  const clampCount = (s: number) =>
    Math.max(base, Math.min(Math.floor(LIMITS.roundStitches / base) * base, Math.round(s / base) * base));
  const stitchesFor = (d: number) => clampCount((Math.PI * d) / w);
  const roundsFor = (len: number) => Math.max(1, Math.min(500, Math.round(len / a)));
  const d = Math.max(5, p.diameterMm || 40);
  const h = Math.max(a, p.heightMm || d);
  const disc = (max: number) => Array.from({ length: max / base }, (_, i) => base * (i + 1));
  const close = (rounds: Round[]) => {
    rounds.at(-1)?.instructions.push({ kind: 'action', actionId: 'close' });
    return rounds;
  };
  const spiral = (counts: number[], closed: boolean): Proposal => ({
    rounds: compress(closed ? close(fromCounts(counts, color)) : fromCounts(counts, color)),
    workType: 'spiral',
    startType: 'magicRing',
  });
  /** Radio → número de puntos múltiplo de base. */
  const profile = (radii: number[]) => radii.map((r) => clampCount((2 * Math.PI * r) / w));

  switch (p.shape) {
    case 'sphere':
    case 'hemisphere': {
      const R = d / 2;
      const n = Math.max(2, Math.round((Math.PI * R) / a));
      const limit = p.shape === 'sphere' ? n - 1 : Math.round(n / 2);
      const counts = profile(Array.from({ length: limit }, (_, i) => R * Math.sin((Math.PI * (i + 1)) / n)));
      return spiral(counts, p.shape === 'sphere');
    }
    case 'disc':
      return spiral(disc(stitchesFor(d)), false);
    case 'cylinder': {
      const top = stitchesFor(d);
      return spiral([...disc(top), ...Array<number>(roundsFor(h)).fill(top)], false);
    }
    case 'cone': {
      const bottom = stitchesFor(d);
      const top = stitchesFor(p.diameter2Mm || 10);
      const n = roundsFor(h);
      const body = Array.from({ length: n }, (_, i) => clampCount(bottom + ((top - bottom) * (i + 1)) / n));
      return spiral([...disc(bottom), ...body], false);
    }
    case 'teardrop': {
      const L = Math.max(d, p.lengthMm || d * 1.5);
      const n = roundsFor(L);
      const counts = profile(
        Array.from({ length: n }, (_, i) => {
          const t = (i + 1) / (n + 1);
          return (d / 2) * (t < 0.35 ? Math.sin((t / 0.35) * (Math.PI / 2)) : 1 - 0.75 * ((t - 0.35) / 0.65));
        }),
      );
      return spiral(counts, false);
    }
    case 'oval': {
      const length = Math.max(d + w * 2, p.lengthMm || d * 1.6);
      const chain = Math.max(3, Math.round((length - d) / w) + 1);
      const layers = Math.max(1, Math.round(d / 2 / a));
      const rounds: Round[] = [
        roundOf(1, [stitchInstr('ch', chain, { colorRef: color })], { note: '' }),
      ];
      // Ida y vuelta de la cadena base: extremos con 3 puntos, luego +6 por vuelta.
      const side = chain - 2;
      rounds.push(
        roundOf(2, [
          stitchInstr('sc', side, { placement: 'chainSpace', colorRef: color }),
          stitchInstr('sc', 3, { placement: 'same', colorRef: color }),
          stitchInstr('sc', side, { placement: 'chainSpace', colorRef: color }),
          stitchInstr('sc', 3, { placement: 'same', colorRef: color }),
        ]),
      );
      let count = side * 2 + 6;
      for (let i = 1; i < layers; i++) {
        rounds.push(roundOf(i + 2, distribute(count, count + 6, i, color)));
        count += 6;
      }
      return { rounds, workType: 'oval', startType: 'foundationChain' };
    }
    case 'rectangle': {
      const cols = Math.max(2, Math.min(LIMITS.count, Math.round(d / w)));
      const rows = roundsFor(h);
      const rounds = Array.from({ length: rows }, (_, i) =>
        roundOf(i + 1, [stitchInstr('sc', cols, { colorRef: color })], {
          turnChain: 1,
          direction: i % 2 ? 'ws' : 'rs',
        }),
      );
      return { rounds, workType: 'rows', startType: 'foundationChain' };
    }
  }
}

/** Banner de sugerencia lógica (5.6.1). Generaliza la del prototipo a cualquier base. */
export function suggestNext(piece: Piece): Round | null {
  const defs = stitchMap();
  const last = piece.rounds.at(-1);
  const color = piece.startColor || undefined;
  if (!last) {
    if (piece.workType === 'rows') return roundOf(1, [stitchInstr('sc', 20, { colorRef: color })], { turnChain: 1 });
    return roundOf(1, [stitchInstr('sc', 6, { placement: 'ring', colorRef: color })]);
  }
  if (last.instructions.some((i) => i.kind === 'action' && (i.actionId === 'close' || i.actionId === 'sew'))) return null;
  const n = (last.numberEnd ?? last.number) + 1;
  const count = countInstructions(last.instructions, defs).produced;
  if (count <= 0 || n > LIMITS.rounds) return null;
  if (piece.workType === 'rows')
    return roundOf(n, [stitchInstr('sc', Math.min(count, LIMITS.count), { colorRef: color })], {
      turnChain: 1,
      direction: n % 2 ? 'rs' : 'ws',
    });
  const first = piece.rounds[0]!.instructions.find((i) => i.kind === 'stitch');
  const base = first?.kind === 'stitch' && first.placement === 'ring' ? first.count : 6;
  const straight = () => roundOf(n, [stitchInstr('sc', Math.min(count, LIMITS.count), { colorRef: color })]);
  const g = last.instructions.find((i) => i.kind === 'group');

  if (last.number === 1 && count === base) return roundOf(n, [stitchInstr('inc', base, { colorRef: color })]);
  if (last.instructions.some((i) => i.kind === 'stitch' && i.stitchId === 'inc' && i.count === base) && count === base * 2)
    return roundOf(n, distribute(count, count + base, 0, color));
  if (g?.kind === 'group' && g.repeat === base) {
    const has = (id: string) => g.items.some((i) => i.kind === 'stitch' && i.stitchId === id && i.count === 1);
    const scCount = g.items.reduce((s, i) => s + (i.kind === 'stitch' && i.stitchId === 'sc' ? i.count : 0), 0);
    if (has('inc') && scCount < 5) return roundOf(n, distribute(count, count + base, 0, color));
    if (has('dec') && count - base >= base) return roundOf(n, distribute(count, count - base, 0, color));
    if (has('dec')) return straight();
  }
  return straight();
}
