/** 10.7: la malla se genera fuera del hilo principal y vuelve con transferibles. */
import { stitchMap } from '../core/catalog.ts';
import { buildMesh, type Lod, type MeshData } from '../render3d/geometry.ts';
import type { Pattern } from '../core/types.ts';
import { serve } from './rpc.ts';

const api = {
  meshes(pattern: Pattern, lod: Lod, stuffing: number): Record<string, MeshData> {
    const defs = stitchMap(pattern.customStitches);
    const palette = new Map(pattern.palette.map((c) => [c.id, c.color]));
    const out: Record<string, MeshData> = {};
    for (const piece of pattern.pieces) out[piece.id] = buildMesh(piece, defs, pattern.gauge, palette, lod, stuffing);
    return out;
  },
};
export type MeshApi = typeof api;
serve(api as never, (r) => {
  const list: Transferable[] = [];
  for (const m of Object.values(r as Record<string, MeshData>)) list.push(m.positions.buffer, m.normals.buffer, m.colors.buffer, m.faceColors.buffer, m.faceRounds.buffer, m.rounds.buffer, m.indices.buffer);
  return list;
});
