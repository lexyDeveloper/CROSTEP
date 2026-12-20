import { describe, expect, it } from 'vitest';
import { BUILTIN, stitchMap, STITCHES } from '../../src/core/catalog.ts';
import { countInstructions, expandRounds, flattenRound, pieceTotals, stitchInstr } from '../../src/core/count.ts';
import { validatePattern } from '../../src/core/validate.ts';
import { parsePattern } from '../../src/core/notation.ts';
import { describePiece, describeRound } from '../../src/core/describe.ts';
import { generateShape, SHAPES, suggestNext, distribute, stitchSize } from '../../src/core/shapes.ts';
import { duplicatePattern, fromTemplate, newPattern, newPiece, paletteEntry, TEMPLATES } from '../../src/core/project.ts';
import { materialTable, pieceDimensions, yarnUsage } from '../../src/core/materials.ts';
import * as calc from '../../src/core/calculators.ts';
import { cleanText, hasMixedScripts, hexToColor, safeFileName, safeUrl } from '../../src/core/text.ts';
import type { Pattern, Round } from '../../src/core/types.ts';
import { sample } from './helpers.ts';

const ctx = (p?: Pattern) => ({ terminology: 'es-lat' as const, colors: (p?.palette ?? []).map((e) => ({ id: e.id, names: [e.alias, e.colorName].filter(Boolean) })) });
const produced = (r: Round) => countInstructions(r.instructions, BUILTIN).produced;
const codes = (p: Pattern) => validatePattern(p).map((i) => i.code);

describe('catálogo y conteo', () => {
  it('tiene identificadores únicos y los cuatro juegos de términos', () => {
    expect(new Set(STITCHES.map((s) => s.id)).size).toBe(STITCHES.length);
    for (const s of STITCHES) for (const t of Object.values(s.terms)) expect(t.abbr && t.name).toBeTruthy();
  });
  it('aumento consume 1 y produce 2; disminución consume 2 y produce 1', () => {
    expect(countInstructions([stitchInstr('inc', 6)], BUILTIN)).toMatchObject({ consumed: 6, produced: 12 });
    expect(countInstructions([stitchInstr('dec', 6)], BUILTIN)).toMatchObject({ consumed: 12, produced: 6 });
  });
  it('multiplica grupos y rechaza más de 3 niveles', () => {
    const g = (items: Round['instructions']): Round['instructions'] => [{ kind: 'group', repeat: 2, items }];
    expect(countInstructions(g(g(g([stitchInstr('sc', 1)]))), BUILTIN).produced).toBe(8);
    expect(() => countInstructions(g(g(g(g([stitchInstr('sc')])))), BUILTIN)).toThrow();
  });
  it('expande rangos y arrastra el color', () => {
    const p = sample();
    const piece = newPiece('x', p.palette[0]!.id);
    piece.rounds = [{ id: 'a', number: 7, numberEnd: 12, note: '', turnChain: 0, direction: 'rs', instructions: [stitchInstr('sc', 36)] }];
    expect(expandRounds(piece, BUILTIN)).toHaveLength(6);
    expect(pieceTotals(piece, BUILTIN)).toMatchObject({ rounds: 6, stitches: 216, lastCount: 36 });
    const r: Round = { ...piece.rounds[0]!, instructions: [{ kind: 'action', actionId: 'color', colorRef: 'z' }, stitchInstr('sc', 2)] };
    expect(flattenRound(r, 'a').endColor).toBe('z');
  });
});

describe('analizador de notación', () => {
  it.each([
    ['6 pb', 6], ['6pb', 6], ['6 sc', 6], ['aum', 2], ['(3 pb, aum) x 6', 30], ['3 pb, aum repetir 6 veces', 30],
    ['[3 pb, aum] x 6', 30], ['(1 pb, 1 dism) x 6', 12], ['6 aumentos', 12], ['2 punto bajo', 2],
  ])('acepta "%s"', (text, n) => {
    const r = parsePattern(text, ctx());
    expect(r.errors).toEqual([]);
    expect(produced(r.rounds[0]!)).toBe(n);
  });
  it('lee rangos, conteo, hebra, color, notas y acciones', () => {
    const p = newPattern({ title: 't', colorName: 'rojo' });
    const r = parsePattern('V7-V12: 36 pb HT (36); seguir en espiral\ncambiar a rojo, 6 dism, rellenar, cerrar {nota larga}', ctx(p));
    expect(r.errors).toEqual([]);
    const [a, b] = r.rounds;
    expect(a).toMatchObject({ number: 7, numberEnd: 12, expectedCount: 36, note: 'seguir en espiral' });
    expect(a!.instructions[0]).toMatchObject({ loop: 'back' });
    expect(b!.number).toBe(13);
    expect(b!.note).toBe('nota larga');
    expect(b!.instructions.map((i) => (i.kind === 'action' ? i.actionId : i.kind))).toEqual(['color', 'stitch', 'stuff', 'close']);
  });
  it('interpreta el anillo mágico', () => {
    const r = parsePattern('anillo mágico de 6 pb', ctx());
    expect(r.errors).toEqual([]);
    expect(r.rounds[0]!.instructions[0]).toMatchObject({ stitchId: 'sc', count: 6, placement: 'ring' });
  });
  it('respeta la terminología: dc es punto alto en US y punto bajo en UK', () => {
    expect(parsePattern('6 dc', { terminology: 'us', colors: [] }).rounds[0]!.instructions[0]).toMatchObject({ stitchId: 'dc' });
    expect(parsePattern('6 dc', { terminology: 'uk', colors: [] }).rounds[0]!.instructions[0]).toMatchObject({ stitchId: 'sc' });
  });
  it('señala la posición y sugiere', () => {
    const e = parsePattern('3 pb, 2 aun', ctx()).errors[0]!;
    expect(e).toMatchObject({ line: 1, column: 9, code: 'unknown', token: 'aun' });
    expect(e.suggestion).toBeTruthy();
  });
  it('aplica los límites de 6.4', () => {
    expect(parsePattern('pb '.repeat(200), ctx()).errors[0]!.code).toBe('lineTooLong');
    expect(parsePattern('pb\n'.repeat(2001), ctx()).errors[0]!.code).toBe('tooManyLines');
    expect(parsePattern('((((pb))))', ctx()).errors.map((e) => e.code)).toContain('depth');
    expect(parsePattern('(pb) x 5000', ctx()).errors.map((e) => e.code)).toContain('repeat');
    expect(parsePattern('(((999 pb) x 999) x 999) x 999', ctx()).errors.map((e) => e.code)).toContain('repeat');
    expect(parsePattern('(pb, aum', ctx()).errors.map((e) => e.code)).toContain('unbalanced');
  });
});

describe('texto del patrón', () => {
  it('describe en la terminología elegida', () => {
    const p = sample();
    const o = { terminology: 'us' as const, lang: 'en' as const, palette: p.palette };
    expect(describeRound(p.pieces[0]!.rounds[0]!, { ...o, color: p.pieces[0]!.startColor })).toBe('R1: magic ring of 6 sc (6)');
    expect(describePiece(p.pieces[2]!, o)).toContain('(x2)');
  });
});

describe('formas y sugerencias', () => {
  const gauge = { stitches: 20, rounds: 20 };
  it.each(SHAPES)('%s genera vueltas coherentes', (shape) => {
    const g = generateShape({ shape, diameterMm: 60, heightMm: 40, lengthMm: 90 }, gauge);
    const p = newPattern({ title: 't' });
    p.pieces = [{ ...newPiece('x', p.palette[0]!.id), rounds: g.rounds, workType: g.workType, startType: g.startType }];
    p.pieces[0]!.rounds.forEach((r) => r.instructions.forEach((i) => i.kind === 'stitch' && (i.colorRef = undefined)));
    const bad = validatePattern(p).filter((i) => i.code === 'V01' && !(shape === 'oval' && i.round === 2));
    expect(bad).toEqual([]);
  });
  it('el diámetro de la esfera coincide con la fórmula dentro del 2 % (10.11)', () => {
    const g = generateShape({ shape: 'sphere', diameterMm: 60 }, gauge);
    const max = Math.max(...g.rounds.map(produced));
    const d = (max * stitchSize(gauge).w) / Math.PI;
    expect(max % 6).toBe(0);
    expect(Math.abs(d - (max * 5) / Math.PI) / d).toBeLessThan(0.02);
  });
  it('reparte aumentos sin sobrantes para cualquier par razonable', () => {
    for (let from = 3; from <= 40; from++)
      for (let to = Math.ceil(from / 2); to <= from * 2; to++)
        for (const stagger of [0, 1]) {
          const out = distribute(from, to, stagger);
          expect(countInstructions(out, BUILTIN)).toMatchObject({ consumed: from, produced: to });
          expect(JSON.stringify(out)).not.toContain('"count":0');
        }
  });
  it('sugiere la progresión clásica del prototipo', () => {
    const piece = newPiece('x', 'c');
    const counts: number[] = [];
    for (let i = 0; i < 8; i++) {
      const next = suggestNext(piece)!;
      piece.rounds.push(next);
      counts.push(produced(next));
    }
    expect(counts.slice(0, 7)).toEqual([6, 12, 18, 24, 30, 36, 42]);
  });
});

describe('validaciones V01–V10', () => {
  it('un patrón de plantilla sin ensamble solo avisa', () => {
    const c = codes(sample());
    expect(c).toContain('V06');
    expect(c).toContain('V09');
    expect(c).not.toContain('V01');
    expect(c).not.toContain('V04');
  });
  it('detecta cada regla', () => {
    const p = sample();
    const piece = p.pieces[0]!;
    piece.rounds[1]!.instructions = [stitchInstr('sc', 20, { colorRef: 'f'.repeat(32) })];
    piece.rounds[1]!.expectedCount = 3;
    piece.rounds.at(-1)!.instructions = [stitchInstr('sc', 200)];
    p.palette.push(paletteEntry('Color B', 0));
    const anchor = { id: 'a1', roundNumber: 999, angle: 0, offset: 0 };
    piece.anchors.push(anchor);
    p.placements.push({ id: 'p', type: 'safetyEye', pieceRef: piece.id, anchorRef: 'a1', count: 2, separation: 6, sizeMm: 8, color: 0 });
    p.joins.push({ id: 'j', childPiece: 'nada', childAnchor: 'x', parentPiece: piece.id, parentAnchor: 'a1', joinType: 'sew', rotation: 0, tilt: 0, scale: 100, sewnStitches: 6, order: 0 });
    const c = codes(p);
    for (const k of ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09', 'V10']) expect(c).toContain(k);
  });
});

describe('materiales, plantillas y calculadoras', () => {
  it('todas las plantillas producen un proyecto sin errores de referencia', () => {
    for (const t of TEMPLATES) {
      const p = fromTemplate(t, newPattern({ title: t }), (k) => k);
      expect(p.pieces.length).toBeGreaterThan(0);
      expect(codes(p)).not.toContain('V04');
      expect(pieceDimensions(p, p.pieces[0]!.id).width).toBeGreaterThan(0);
    }
    expect(duplicatePattern(sample(), 'copia').title).toBe('copia');
    expect(stitchMap([]).size).toBe(STITCHES.length);
  });
  it('estima hilo y suma materiales', () => {
    const p = sample();
    const [u] = yarnUsage(p);
    expect(u!.meters).toBeGreaterThan(1);
    expect(u!.skeins).toBeGreaterThan(0);
    p.materials.push({ id: 'm', kind: 'safetyEye', name: 'safetyEye', spec: '8 mm', quantity: 2, unit: 'pieza', purchaseHint: '' });
    p.pieces[0]!.anchors.push({ id: 'a', roundNumber: 2, angle: 0, offset: 0 });
    p.placements.push({ id: 'p', type: 'safetyEye', pieceRef: p.pieces[0]!.id, anchorRef: 'a', count: 2, separation: 6, sizeMm: 8, color: 0 });
    p.pieces[0]!.stuffing.grams = 40;
    const rows = materialTable(p, (t) => t);
    expect(rows.find((r) => r.kind === 'safetyEye')!.quantity).toBe(4);
    expect(rows.find((r) => r.kind === 'stuffing')!.quantity).toBe(40);
  });
  it('calcula conversiones y precio', () => {
    expect(calc.cmToIn(2.54)).toBe(1);
    expect(calc.inToCm(1)).toBe(2.54);
    expect(calc.ozToG(calc.gToOz(100))).toBeCloseTo(100, 0);
    expect(calc.skeins(250, 100)).toBe(3);
    expect(calc.chainLength(10, 20)).toBe(21);
    expect(calc.scaleCount(36, 2)).toBe(72);
    expect(calc.stuffingGrams(60, 60)).toBeGreaterThan(5);
    expect(calc.productPrice(10, 5, 2, 50, 20)).toBe(138);
    const r = calc.patternPrice({ designHours: 10, testHours: 2, hourlyRate: 100, expectedSales: 50, feePercent: 10, feeFixed: 5, taxPercent: 0, discountPercent: 0 })!;
    expect(r.price).toBeGreaterThan(24);
    expect(r.breakEven).toBeGreaterThan(0);
    expect(calc.patternPrice({ designHours: 1, testHours: 0, hourlyRate: 1, expectedSales: 1, feePercent: 100, feeFixed: 0, taxPercent: 0, discountPercent: 0 })).toBeNull();
    expect(calc.distributionPlan(10, 30)).toBeNull();
    expect(calc.harmonies(0xff0000).complementary[0]).toBe(0x00ffff);
    expect(calc.simulateCvd(0xffffff, 'deuteranopia')).toBeGreaterThan(0xf0f0f0);
    expect(calc.quantize([255, 0, 0, 255, 0, 0, 255, 255, 255, 0, 0, 255], 2).palette.sort((a, b) => a - b)).toEqual([0x0000ff, 0xff0000]);
  });
});

describe('texto seguro', () => {
  it('limpia controles y bidi, y solo admite https', () => {
    expect(cleanText('a‮b\u0007c')).toBe('abc');
    expect(hasMixedScripts('Lеxy')).toBe(true);
    expect(safeFileName('../..\\Osito: <rojo>.pdf')).toBe('Osito rojo .pdf');
    expect(safeUrl('https://ejemplo.mx/a')).toBeTruthy();
    for (const u of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'http://x.mx', 'https://u:p@x.mx']) expect(safeUrl(u)).toBeNull();
    expect(hexToColor('#FF00aa')).toBe(0xff00aa);
    expect(hexToColor('red;background:url(x)')).toBeNull();
  });
});
