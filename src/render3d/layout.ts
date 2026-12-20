/** 10.4: coloca las piezas en el espacio a partir de las uniones. Pura: se prueba sin WebGL. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { anchorPoint, type MeshData } from './geometry.ts';
import type { Pattern, Piece } from '../core/types.ts';

export interface Instance {
  pieceId: string;
  copy: number;
  matrix: Matrix4;
  mirrored: boolean;
  parent?: string;
}
const Y = new Vector3(0, 1, 0);

/** Ensamble en raíz o con uniones; `explode` separa cada pieza hija a lo largo de su normal (10.4.5). */
export function layout(p: Pick<Pattern, 'pieces' | 'joins'>, meshes: Record<string, MeshData>, explode = 0): Instance[] {
  const out: Instance[] = [];
  const children = new Set(p.joins.map((j) => j.childPiece));
  const pieceMap = new Map(p.pieces.map((x) => [x.id, x]));
  const roots = p.pieces.filter((x) => !children.has(x.id));
  const world = new Map<string, Matrix4>();
  const rootOf = new Map<string, Matrix4>();
  /** Espejo respecto al plano vertical que pasa por el centro de la pieza raíz (no por el origen del mundo). */
  const mirror = (id: string): Matrix4 => {
    const r = rootOf.get(id) ?? new Matrix4();
    return r.clone().multiply(new Matrix4().makeScale(-1, 1, 1)).multiply(r.clone().invert());
  };

  // Sin uniones, las piezas se colocan una junto a otra para poder verlas todas.
  let cursor = 0;
  for (const root of roots) {
    const m = meshes[root.id];
    const width = m ? m.bounds.max[0] - m.bounds.min[0] : 0;
    const m4 = new Matrix4().makeTranslation(cursor + width / 2, 0, 0);
    cursor += Math.max(width, 20) + 30;
    world.set(root.id, m4);
    rootOf.set(root.id, m4);
    addCopies(root, m4, undefined);
  }

  function addCopies(piece: Piece, base: Matrix4, parent?: string): void {
    const q = Math.max(1, piece.quantity);
    for (let k = 0; k < q; k++) {
      // Copias: un par se refleja a izquierda y derecha; más de dos se reparten alrededor del eje vertical.
      const m = k === 0 ? base.clone()
        : q === 2 ? mirror(piece.id).multiply(base)
          : new Matrix4().makeRotationY((2 * Math.PI * k) / q).multiply(base);
      out.push({ pieceId: piece.id, copy: k, matrix: m, mirrored: q === 2 && k === 1, parent });
    }
    if (piece.mirrored) out.push({ pieceId: piece.id, copy: q, matrix: mirror(piece.id).multiply(base), mirrored: true, parent });
  }

  const ordered = [...p.joins].sort((a, b) => a.order - b.order);
  const seen = new Set<string>();
  const place = (id: string, depth = 0): void => {
    if (seen.has(id) || depth > 50) return;
    seen.add(id);
    for (const j of ordered.filter((x) => x.parentPiece === id)) {
      const parent = pieceMap.get(j.parentPiece);
      const child = pieceMap.get(j.childPiece);
      const pm = meshes[j.parentPiece];
      const cm = meshes[j.childPiece];
      const pw = world.get(j.parentPiece);
      if (!parent || !child || !pm || !cm || !pw) continue;
      const pa = parent.anchors.find((a) => a.id === j.parentAnchor);
      const ca = child.anchors.find((a) => a.id === j.childAnchor);
      if (!pa || !ca) continue;
      const pp = anchorPoint(pm, pa.roundNumber, pa.angle, pa.offset);
      void ca;
      const normal = new Vector3(...pp.n).normalize();
      // El eje de crecimiento de la pieza hija (+Y) apunta hacia afuera de la superficie de la madre.
      const align = new Quaternion().setFromUnitVectors(Y, normal);
      const spin = new Quaternion().setFromAxisAngle(normal, (j.rotation * Math.PI) / 180);
      const side = new Vector3().crossVectors(normal, Y);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      const tilt = new Quaternion().setFromAxisAngle(side.normalize(), (j.tilt * Math.PI) / 180);
      const q = spin.multiply(tilt).multiply(align);
      const s = Math.min(4, Math.max(0.25, j.scale / 100));
      const exploded = new Vector3(...pp.p).addScaledVector(normal, explode * 40);
      // Parte de la base de la hija (su ancla) sobre el punto de la madre.
      const local = new Matrix4()
        .makeTranslation(exploded.x, exploded.y, exploded.z)
        .multiply(new Matrix4().makeRotationFromQuaternion(q))
        .multiply(new Matrix4().makeScale(s, s, s));
      const m4 = pw.clone().multiply(local);
      world.set(child.id, m4);
      rootOf.set(child.id, rootOf.get(id) ?? new Matrix4());
      addCopies(child, m4, j.parentPiece);
      place(child.id, depth + 1);
    }
  }
  for (const r of roots) place(r.id);
  // Piezas sin raíz alcanzable (ciclo o referencias rotas) se muestran sueltas, nunca se pierden.
  for (const piece of p.pieces)
    if (!out.some((o) => o.pieceId === piece.id)) {
      const m4 = new Matrix4().makeTranslation(cursor, 0, 0);
      cursor += 80;
      addCopies(piece, m4);
    }
  return out;
}
