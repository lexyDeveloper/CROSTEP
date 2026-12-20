/** 6.7: consumo de hilo (estimación) y tabla de materiales automática. */
import { stitchMap } from './catalog.ts';
import { flattenRound, roundSpan } from './count.ts';
import { LIMITS } from './limits.ts';
import { stitchSize } from './shapes.ts';
import type { Id, Material, Pattern, ToolKind } from './types.ts';

/** Metros por punto bajo sin calibrar, según gancho (referencia aproximada). */
export const metersPerStitch = (p: Pick<Pattern, 'gauge'>): number =>
  p.gauge.metersPer20 > 0 ? p.gauge.metersPer20 / 20 : 0.012 * Math.max(1, p.gauge.hookMm || 3);

export interface YarnUsage {
  colorRef: Id;
  stitches: number;
  meters: number;
  skeins: number;
}

export function yarnUsage(p: Pattern, margin = 0.1, pieceIds?: ReadonlySet<Id>): YarnUsage[] {
  const defs = stitchMap(p.customStitches);
  const units = new Map<Id, { n: number; f: number }>();
  for (const piece of p.pieces) {
    if (pieceIds && !pieceIds.has(piece.id)) continue;
    let color = piece.startColor;
    const copies = piece.quantity * (piece.mirrored ? 2 : 1);
    for (const r of piece.rounds) {
      const { list, endColor } = flattenRound(r, color, LIMITS.roundStitches);
      color = endColor;
      const times = roundSpan(r) * copies;
      for (const s of list) {
        const u = units.get(s.color) ?? { n: 0, f: 0 };
        u.n += times;
        u.f += (defs.get(s.stitchId)?.yarnFactor ?? 1) * times;
        units.set(s.color, u);
      }
    }
  }
  const per = metersPerStitch(p);
  return [...units].map(([colorRef, u]) => {
    const meters = Math.ceil(u.f * per * (1 + margin) * 10) / 10;
    const perSkein = p.palette.find((e) => e.id === colorRef)?.metersPerSkein || 0;
    return { colorRef, stitches: u.n, meters, skeins: perSkein ? Math.ceil(meters / perSkein) : 0 };
  });
}

export type MaterialRow = Pick<Material, 'kind' | 'name' | 'spec' | 'quantity' | 'unit'> & { auto: boolean };

const ACCESSORY_KIND: Record<string, ToolKind> = {
  safetyEye: 'safetyEye', button: 'button', nose: 'other', felt: 'felt', ribbon: 'ribbon',
  embroidery: 'other', fringe: 'other', bell: 'bell', custom: 'other',
};

/**
 * Suma materiales declarados, accesorios colocados en el ensamble (sin duplicar los ligados a un
 * material) y el relleno de las piezas. `accessoryName` traduce el tipo de accesorio.
 */
export function materialTable(p: Pattern, accessoryName: (t: string) => string): MaterialRow[] {
  const rows = new Map<string, MaterialRow>();
  const add = (r: MaterialRow) => {
    const key = `${r.kind}|${r.name.toLowerCase()}|${r.spec.toLowerCase()}|${r.unit}`;
    const found = rows.get(key);
    if (found) found.quantity += r.quantity;
    else rows.set(key, { ...r });
  };
  for (const m of p.materials) add({ ...m, auto: false });
  const pieces = new Map(p.pieces.map((x) => [x.id, x]));
  for (const pl of p.placements) {
    if (pl.materialRef && p.materials.some((m) => m.id === pl.materialRef)) continue;
    const piece = pieces.get(pl.pieceRef);
    const copies = piece ? piece.quantity * (piece.mirrored ? 2 : 1) : 1;
    const isLength = pl.type === 'ribbon';
    add({
      kind: ACCESSORY_KIND[pl.type] ?? 'other',
      name: accessoryName(pl.type),
      spec: `${pl.sizeMm} mm`,
      quantity: (isLength ? Math.ceil(pl.sizeMm / 10) : pl.count) * copies,
      unit: isLength ? 'cm' : 'pieza',
      auto: true,
    });
  }
  const grams = p.pieces.reduce((n, x) => n + x.stuffing.grams * x.quantity * (x.mirrored ? 2 : 1), 0);
  if (grams && !p.materials.some((m) => m.kind === 'stuffing'))
    add({ kind: 'stuffing', name: accessoryName('stuffing'), spec: '', quantity: grams, unit: 'g', auto: true });
  return [...rows.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}

/** Tamaño terminado estimado (mm) a partir de los conteos y la tensión. */
export function pieceDimensions(p: Pattern, pieceId: Id): { width: number; height: number } {
  const piece = p.pieces.find((x) => x.id === pieceId);
  if (!piece) return { width: 0, height: 0 };
  const defs = stitchMap(p.customStitches);
  const { w, a } = stitchSize(p.gauge);
  let width = 0;
  let height = 0;
  let prevR: number | null = null;
  for (const r of piece.rounds) {
    let produced = 0;
    let hf = 0;
    for (const s of flattenRound(r, piece.startColor).list) {
      produced += defs.get(s.stitchId)?.produces ?? 0;
      hf = Math.max(hf, defs.get(s.stitchId)?.heightFactor ?? 1);
    }
    for (let i = 0; i < roundSpan(r); i++) {
      const h = (hf || 1) * a;
      if (piece.workType === 'rows') {
        width = Math.max(width, produced * w);
        height += h;
        continue;
      }
      const radius = (produced * w) / (2 * Math.PI);
      const dr = prevR === null ? radius : Math.abs(radius - prevR);
      height += dr < h ? Math.sqrt(h * h - dr * dr) : 0;
      prevR = radius;
      width = Math.max(width, radius * 2);
    }
  }
  return { width: Math.round(width), height: Math.round(height) };
}
