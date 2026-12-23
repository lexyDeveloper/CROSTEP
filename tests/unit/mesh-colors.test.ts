import { describe, expect, it } from 'vitest';
import { stitchMap } from '../../src/core/catalog.ts';
import { buildTapestry, planTapestry } from '../../src/core/tapestry.ts';
import { generateShape } from '../../src/core/shapes.ts';
import { newPiece } from '../../src/core/project.ts';
import { buildMesh } from '../../src/render3d/geometry.ts';

const defs = stitchMap();
const gauge = { stitches: 18, rounds: 20 };
const hex = (c: number) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

/** Tablero de 8×6 con una "L" de color distinto: es asimétrico, así un espejo o una mezcla se notan. */
function board() {
  const w = 8, h = 6;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dark = x === 1 || (y === 4 && x < 5);
    rgba.set(dark ? [20, 20, 20, 255] : [245, 245, 245, 255], (y * w + x) * 4);
  }
  return { rgba, w, h };
}

describe('color sólido por punto en el 3D', () => {
  it('cada triángulo de una pieza de colores usa exactamente un color de la paleta (sin degradados)', () => {
    const p = newPiece('bicolor', 'a');
    const g = generateShape({ shape: 'sphere', diameterMm: 60, heightMm: 60 }, gauge, 'a');
    p.rounds = g.rounds.map((r, i) => ({ ...r, instructions: i % 2 ? [...r.instructions, { kind: 'action' as const, actionId: 'color', colorRef: 'b' }] : r.instructions }));
    p.workType = g.workType; p.startType = g.startType;
    const palette = new Map([['a', 0xff0000], ['b', 0x0000ff]]);
    const m = buildMesh(p, defs, gauge, palette, 'medium');
    const allowed = [hex(0xff0000), hex(0x0000ff)];
    for (let t = 0; t < m.faceColors.length / 3; t++) {
      const c = [m.faceColors[t * 3]!, m.faceColors[t * 3 + 1]!, m.faceColors[t * 3 + 2]!];
      expect(allowed.some((a) => a.every((v, k) => Math.abs(v - c[k]!) < 1e-6))).toBe(true);
    }
    expect(m.faceRounds.length).toBe(m.triangles);
  });

  it('el tapiz se ve igual que la imagen: cada celda del frente tiene su color y las filas de regreso no salen en espejo', () => {
    const { rgba, w, h } = board();
    const plan = planTapestry({ rgba, width: w, height: h, colors: 2 });
    const { piece, palette } = buildTapestry(plan, 'tablero', 0, (n) => `c${n}`);
    const pal = new Map(palette.map((c) => [c.id, c.color]));
    const m = buildMesh(piece, defs, { stitches: 10, rounds: 10 }, pal, 'high');
    // Para cada celda (x, y) de la imagen, el triángulo del frente más cercano a su centro debe tener el color esperado.
    const cw = (m.bounds.max[0] - m.bounds.min[0]) / w, ch = (m.bounds.max[1] - m.bounds.min[1]) / h;
    let bad = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const cx = m.bounds.min[0] + (x + 0.5) * cw, cy = m.bounds.max[1] - (y + 0.5) * ch;
      let best = -1, dist = Infinity;
      for (let t = 0; t < m.triangles; t++) {
        let sx = 0, sy = 0, sz = 0;
        for (let c = 0; c < 3; c++) { const i = m.indices[t * 3 + c]!; sx += m.positions[i * 3]! / 3; sy += m.positions[i * 3 + 1]! / 3; sz += m.positions[i * 3 + 2]! / 3; }
        if (sz <= 0) continue; // solo el frente
        const d = (sx - cx) ** 2 + (sy - cy) ** 2;
        if (d < dist) { dist = d; best = t; }
      }
      const want = hex(plan.palette[plan.cells[y * w + x]!]!);
      const got = [m.faceColors[best * 3]!, m.faceColors[best * 3 + 1]!, m.faceColors[best * 3 + 2]!];
      if (!want.every((v, k) => Math.abs(v - got[k]!) < 1e-6)) bad++;
    }
    expect(bad).toBe(0);
  });
});
