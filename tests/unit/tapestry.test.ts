import { describe, expect, it } from 'vitest';
import { countInstructions } from '../../src/core/count.ts';
import { STITCHES } from '../../src/core/catalog.ts';
import { buildTapestry, planTapestry, rowInstructions } from '../../src/core/tapestry.ts';
import { validatePattern } from '../../src/core/validate.ts';
import { newPattern, emptyAuthor } from '../../src/core/project.ts';

/** Bandera 4×3: rojo arriba, blanco en medio, azul abajo, con un cuadro negro en la esquina. */
function flag(): Uint8ClampedArray {
  const W = 4, H = 3;
  const rows: [number, number, number][] = [[220, 20, 20], [250, 250, 250], [20, 40, 220]];
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c: [number, number, number] = x === 0 && y === 2 ? [0, 0, 0] : rows[y]!;
    d.set([...c, 255], (y * W + x) * 4);
  }
  return d;
}

describe('imagen → tapiz', () => {
  const plan = planTapestry({ rgba: flag(), width: 4, height: 3, colors: 4 });
  it('reduce a los colores que aparecen y conserva todas las celdas', () => {
    expect(plan.cells).toHaveLength(12);
    expect(plan.palette.length).toBeGreaterThanOrEqual(3);
    expect(plan.palette.length).toBeLessThanOrEqual(4);
  });
  it('cada fila produce exactamente el ancho y alterna el sentido de lectura', () => {
    const { piece, palette } = buildTapestry(plan, 'Bandera', 0, (n) => `C${n}`);
    expect(piece.workType).toBe('rows');
    expect(piece.rounds).toHaveLength(3);
    expect(piece.rounds.map((r) => r.direction)).toEqual(['rs', 'ws', 'rs']);
    const defs = new Map(STITCHES.map((s) => [s.id, s]));
    for (const r of piece.rounds) expect(countInstructions(r.instructions, defs as never).produced).toBe(4);
    expect(new Set(palette.map((p) => p.id)).size).toBe(palette.length);
    // La fila de abajo de la imagen (azul con negro) es la primera que se teje.
    const first = piece.rounds[0]!.instructions.filter((i) => i.kind === 'action');
    expect(first.length).toBeGreaterThanOrEqual(1);
  });
  it('el patrón resultante no tiene errores de validación', () => {
    const p = newPattern({ title: 'Tapiz', author: emptyAuthor('Lexy') });
    const { piece, palette } = buildTapestry(plan, 'Bandera', p.palette.length, (n) => `T${n}`);
    p.palette.push(...palette);
    p.pieces.push(piece);
    expect(validatePattern(p).filter((i) => i.severity === 'error')).toEqual([]);
  });
  it('agrupa tramos del mismo color y no repite el cambio de color', () => {
    const { items, last } = rowInstructions([1, 1, 1, 2, 2], ['a', 'b', 'c'], 1);
    expect(items.map((i) => (i.kind === 'stitch' ? `s${i.count}` : 'c'))).toEqual(['s3', 'c', 's2']);
    expect(last).toBe(2);
  });
  it('rechaza tamaños fuera de límite y paletas que no caben', () => {
    expect(() => planTapestry({ rgba: [], width: 500, height: 2, colors: 3 })).toThrow(RangeError);
    expect(() => planTapestry({ rgba: [0], width: 2, height: 2, colors: 3 })).toThrow(RangeError);
    expect(() => buildTapestry(plan, 'x', 23, (n) => `${n}`)).toThrow(RangeError);
  });
  it('lo transparente se vuelve blanco', () => {
    const t = planTapestry({ rgba: [0, 0, 0, 0, 0, 0, 0, 0], width: 2, height: 1, colors: 2 });
    expect(t.palette.every((c) => c === 0xffffff)).toBe(true);
  });
});
