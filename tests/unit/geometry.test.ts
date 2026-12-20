import { describe, expect, it } from 'vitest';
import { stitchMap } from '../../src/core/catalog.ts';
import { generateShape } from '../../src/core/shapes.ts';
import { newPiece } from '../../src/core/project.ts';
import { anchorPoint, buildMesh, LOD_LIMITS, profileOf, type Lod } from '../../src/render3d/geometry.ts';
import type { Piece } from '../../src/core/types.ts';

const defs = stitchMap();
const gauge = { stitches: 18, rounds: 20 };
const palette = new Map([['c', 0xff8899]]);
function sphere(d = 60, shape: 'sphere' | 'cylinder' | 'disc' = 'sphere'): Piece {
  const p = newPiece('s', 'c');
  const g = generateShape({ shape, diameterMm: d, heightMm: d }, gauge, 'c');
  p.rounds = g.rounds; p.workType = g.workType; p.startType = g.startType;
  return p;
}

describe('geometría 3D (10.2)', () => {
  it('el radio crece con los puntos y la altura avanza siempre', () => {
    const { rings } = profileOf(sphere(), defs, gauge);
    expect(rings.length).toBeGreaterThan(5);
    for (let i = 1; i < rings.length; i++) expect(rings[i]!.y).toBeGreaterThan(rings[i - 1]!.y);
    const max = Math.max(...rings.map((r) => r.radius));
    expect(rings[0]!.radius).toBeLessThan(max);
    expect(rings.at(-1)!.radius).toBeLessThan(max);
  });
  it.each(['low', 'medium', 'high'] as Lod[])('LOD %s respeta su presupuesto y no genera NaN', (lod) => {
    const m = buildMesh(sphere(400), defs, gauge, palette, lod);
    expect(m.triangles).toBeGreaterThan(0);
    expect(m.triangles).toBeLessThanOrEqual(LOD_LIMITS[lod].triangles);
    for (const a of [m.positions, m.normals, m.colors]) expect(a.every(Number.isFinite)).toBe(true);
    expect(m.indices.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(m.positions.length / 3);
  });
  it('una pieza vacía produce malla vacía y una plana produce placa', () => {
    expect(buildMesh(newPiece('x', 'c'), defs, gauge, palette, 'low').triangles).toBe(0);
    const flat = newPiece('f', 'c'); flat.workType = 'rows';
    flat.rounds = sphere().rounds.slice(0, 4).map((r) => ({ ...r, instructions: [{ kind: 'stitch', stitchId: 'sc', count: 10, placement: 'next', loop: 'both' }] }));
    const m = buildMesh(flat, defs, gauge, palette, 'low');
    expect(m.flat).toBe(true);
    expect(m.triangles).toBeGreaterThan(0);
    expect(m.open).toBe(false);
  });
  /** Volumen con signo: positivo si las caras miran hacia afuera (el bug de «solo se ven las caras internas»). */
  const volume = (m: ReturnType<typeof buildMesh>): number => {
    let v = 0; const P = m.positions, I = m.indices;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3;
      v += (P[a]! * (P[b + 1]! * P[c + 2]! - P[b + 2]! * P[c + 1]!) - P[a + 1]! * (P[b]! * P[c + 2]! - P[b + 2]! * P[c]!) + P[a + 2]! * (P[b]! * P[c + 1]! - P[b + 1]! * P[c]!)) / 6;
    }
    return v;
  };
  it.each(['low', 'medium', 'high'] as Lod[])('LOD %s: las caras miran hacia afuera (volumen positivo)', (lod) => {
    expect(volume(buildMesh(sphere(), defs, gauge, palette, lod))).toBeGreaterThan(0);
  });
  it('el relleno infla: con relleno la esfera es más redonda y más voluminosa que sin relleno', () => {
    const none = buildMesh(sphere(), defs, gauge, palette, 'medium', 0);
    const full = buildMesh(sphere(), defs, gauge, palette, 'medium', 1);
    expect(volume(full)).toBeGreaterThan(volume(none));
    const ext = (m: typeof full) => [0, 1, 2].map((k) => m.bounds.max[k]! - m.bounds.min[k]!);
    const [w, h, d] = ext(full);
    expect(Math.abs(w! - d!) / w!).toBeLessThan(0.05);   // simétrica en el plano horizontal
    expect(h! / w!).toBeGreaterThan(0.85);                // ya no es un disco ni una lata plana
    expect(h! / w!).toBeLessThan(1.15);
  });
  it('una pieza plana es un cojín: tiene grosor y las dos caras se unen en el borde', () => {
    const flat = newPiece('f', 'c'); flat.workType = 'rows';
    flat.rounds = sphere().rounds.slice(0, 6).map((r) => ({ ...r, instructions: [{ kind: 'stitch', stitchId: 'sc', count: 12, placement: 'next', loop: 'both' }] }));
    const m = buildMesh(flat, defs, gauge, palette, 'medium', 1);
    expect(m.bounds.max[2]! - m.bounds.min[2]!).toBeGreaterThan(0.5 * (gauge.stitches ? 10 / gauge.stitches : 5));
    expect(volume(m)).toBeGreaterThan(0);
    // sin costura abierta: toda arista pertenece a dos triángulos como mínimo (cerrada en el contorno)
    const edges = new Map<string, number>(); const I = m.indices;
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = I[t + k]!, b = I[t + (k + 1) % 3]!; const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const boundary = [...edges.values()].filter((c) => c === 1).length;
    expect(boundary).toBeLessThan(edges.size * 0.02);
  });
  it('es determinista: la misma pieza da la misma malla', () => {
    const a = buildMesh(sphere(), defs, gauge, palette, 'medium');
    const b = buildMesh(sphere(), defs, gauge, palette, 'medium');
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
  });
  it('los anclajes caen sobre la superficie', () => {
    const m = buildMesh(sphere(), defs, gauge, palette, 'low');
    const mid = m.rings[Math.floor(m.rings.length / 2)]!;
    const { p, n } = anchorPoint(m, mid.roundNumber, 90, 0);
    expect(Math.hypot(p[0], p[2])).toBeCloseTo(mid.radius, 3);
    expect(Math.hypot(...n)).toBeCloseTo(1, 5);
  });
});
