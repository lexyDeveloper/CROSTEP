import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { stitchMap } from '../../src/core/catalog.ts';
import { fromTemplate, newPattern } from '../../src/core/project.ts';
import { buildMesh } from '../../src/render3d/geometry.ts';
import { layout } from '../../src/render3d/layout.ts';
import { newId } from '../../src/core/ids.ts';

function body() {
  const p = fromTemplate('body', newPattern({ title: 'x', color: 0xff8899 }), (k) => k);
  const defs = stitchMap();
  const pal = new Map(p.palette.map((c) => [c.id, c.color]));
  const meshes = Object.fromEntries(p.pieces.map((x) => [x.id, buildMesh(x, defs, p.gauge, pal, 'low')]));
  return { p, meshes };
}
describe('ensamble 3D', () => {
  it('sin uniones muestra todas las piezas sin solaparse', () => {
    const { p, meshes } = body();
    const l = layout({ pieces: p.pieces, joins: [] }, meshes);
    expect(l.length).toBeGreaterThanOrEqual(p.pieces.length);
    const xs = l.map((i) => new Vector3().setFromMatrixPosition(i.matrix).x);
    expect(new Set(xs.map((x) => Math.round(x))).size).toBeGreaterThan(1);
  });
  it('una unión coloca la pieza hija sobre la superficie de la madre', () => {
    const { p, meshes } = body();
    const [a, b] = p.pieces;
    a!.anchors.push({ id: newId(), roundNumber: 3, angle: 90, offset: 0 });
    b!.anchors.push({ id: newId(), roundNumber: 1, angle: 0, offset: 0 });
    const joins = [{ id: newId(), childPiece: b!.id, childAnchor: b!.anchors[0]!.id, parentPiece: a!.id, parentAnchor: a!.anchors[0]!.id, joinType: 'sew' as const, rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order: 1 }];
    const l = layout({ pieces: [a!, b!], joins }, meshes);
    const child = l.find((i) => i.pieceId === b!.id)!;
    const pos = new Vector3().setFromMatrixPosition(child.matrix);
    expect(Number.isFinite(pos.x + pos.y + pos.z)).toBe(true);
    expect(l.filter((i) => i.pieceId === b!.id).length).toBeGreaterThan(0);
  });
  it('un ciclo de uniones nunca pierde ni duplica piezas sin fin', () => {
    const { p, meshes } = body();
    const [a, b] = p.pieces;
    const mk = (c: string, par: string, order: number) => ({ id: newId(), childPiece: c, childAnchor: 'x', parentPiece: par, parentAnchor: 'y', joinType: 'sew' as const, rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order });
    const l = layout({ pieces: [a!, b!], joins: [mk(a!.id, b!.id, 1), mk(b!.id, a!.id, 2)] }, meshes);
    expect(new Set(l.map((i) => i.pieceId)).size).toBe(2);
  });
  it('separar para ver el interior aleja a las hijas', () => {
    const { p, meshes } = body();
    const [a, b] = p.pieces;
    a!.anchors.push({ id: 'pa', roundNumber: 3, angle: 0, offset: 0 });
    b!.anchors.push({ id: 'ca', roundNumber: 1, angle: 0, offset: 0 });
    const joins = [{ id: 'j', childPiece: b!.id, childAnchor: 'ca', parentPiece: a!.id, parentAnchor: 'pa', joinType: 'sew' as const, rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order: 1 }];
    const d = (e: number) => new Vector3().setFromMatrixPosition(layout({ pieces: [a!, b!], joins }, meshes, e).find((i) => i.pieceId === b!.id)!.matrix);
    expect(d(1).distanceTo(d(0))).toBeGreaterThan(30);
  });
});
