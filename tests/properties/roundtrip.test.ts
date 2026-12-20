/** 16.2: propiedades que siempre deben cumplirse. */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BUILTIN, STITCHES } from '../../src/core/catalog.ts';
import { countInstructions, stitchInstr } from '../../src/core/count.ts';
import { describeInstructions } from '../../src/core/describe.ts';
import { parsePattern } from '../../src/core/notation.ts';
import { newPattern, newPiece } from '../../src/core/project.ts';
import type { Instruction, Pattern, Terminology } from '../../src/core/types.ts';
import { validatePattern } from '../../src/core/validate.ts';
import { exportProject, importProject } from '../../src/format/crostep.ts';
import { newSecretKey } from '../../src/crypto/suite.ts';

export const FAST_KDF = { memoryKiB: 19 * 1024, iterations: 1, parallelism: 1 };
const sewable = STITCHES.filter((s) => s.category !== 'inicio').map((s) => s.id);

const leaf = fc
  .record({ id: fc.constantFrom(...sewable), n: fc.integer({ min: 1, max: 12 }), loop: fc.constantFrom('both', 'front', 'back') })
  .map(({ id, n, loop }) => stitchInstr(id, n, { loop: loop as 'both' }));
const instr: fc.Arbitrary<Instruction> = fc.oneof(
  { weight: 4, arbitrary: leaf },
  { weight: 1, arbitrary: fc.record({ repeat: fc.integer({ min: 2, max: 6 }), items: fc.array(leaf, { minLength: 1, maxLength: 3 }) }).map((g): Instruction => ({ kind: 'group', ...g })) },
);
const rounds = fc.array(fc.array(instr, { minLength: 1, maxLength: 4 }), { minLength: 0, maxLength: 6 });
const title = fc.string({ minLength: 1, maxLength: 40 }).map((s) => s.replace(/[^\p{L}\p{N} ]/gu, 'a').normalize('NFC'));
export const patterns: fc.Arbitrary<Pattern> = fc.record({ title, pieces: fc.array(fc.record({ name: title, rounds }), { maxLength: 4 }) }).map((x) => {
  const p = newPattern({ title: 'x' });
  p.title = x.title.trim() || 'x';
  p.pieces = x.pieces.map((q) => {
    const piece = newPiece(q.name.trim() || 'p', p.palette[0]!.id);
    piece.rounds = q.rounds.map((instructions, i) => ({ id: newPiece('', '').id, number: i + 1, instructions, note: '', turnChain: 0, direction: 'rs' }));
    return piece;
  });
  return p;
});
const strip = (p: Pattern) => JSON.parse(JSON.stringify(p)) as unknown;

describe('propiedades', () => {
  it('1. importar(exportar(P)) = P en modo abierto, firmado y sellado', async () => {
    await fc.assert(
      fc.asyncProperty(patterns, fc.constantFrom('open', 'signed', 'sealed'), async (p, mode) => {
        const secretKey = mode === 'open' ? undefined : newSecretKey();
        const password = mode === 'sealed' ? 'frase de prueba larga' : undefined;
        const file = await exportProject(p, {}, { secretKey, password, kdf: FAST_KDF });
        const back = await importProject(file, password);
        const expected = structuredClone(p);
        if (secretKey) expected.author.publicKey = back.signature!.publicKey;
        expect(strip(back.pattern)).toEqual(strip(expected));
      }),
      { numRuns: 25 },
    );
  });

  it('2. un bit alterado en un archivo sellado impide ver el contenido', async () => {
    const p = fc.sample(patterns, { numRuns: 1, seed: 7 })[0]!;
    const file = await exportProject(p, {}, { password: 'frase de prueba larga', secretKey: newSecretKey(), kdf: FAST_KDF });
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: file.length * 8 - 1 }), async (bit) => {
        const bad = file.slice();
        bad[bit >> 3]! ^= 1 << (bit & 7);
        await expect(importProject(bad, 'frase de prueba larga')).rejects.toThrow();
      }),
      { numRuns: 60 },
    );
  });

  it('3. un bit alterado en un archivo abierto firmado nunca pasa como válido', async () => {
    const p = fc.sample(patterns, { numRuns: 1, seed: 11 })[0]!;
    const file = await exportProject(p, {}, { secretKey: newSecretKey() });
    for (let bit = 0; bit < file.length * 8; bit += 3) {
      const bad = file.slice();
      bad[bit >> 3]! ^= 1 << (bit & 7);
      let valid = false;
      try {
        valid = (await importProject(bad)).signature?.valid === true;
      } catch {
        /* rechazo: correcto */
      }
      expect(valid, `bit ${bit}`).toBe(false);
    }
  });

  it('4. si consumidos y producidos no coinciden se emite V01', () => {
    fc.assert(
      fc.property(patterns, (p) => {
        const issues = validatePattern(p);
        for (const piece of p.pieces)
          piece.rounds.forEach((r, i) => {
            if (!i) return;
            const prev = countInstructions(piece.rounds[i - 1]!.instructions, BUILTIN).produced;
            const c = countInstructions(r.instructions, BUILTIN);
            if (prev > 0 && c.consumed > 0 && c.consumed !== prev)
              expect(issues.some((x) => x.code === 'V01' && x.roundId === r.id)).toBe(true);
          });
      }),
    );
  });

  it('5 y 6. texto ↔ modelo, y la terminología no cambia el patrón', () => {
    const terms: Terminology[] = ['es-lat', 'es-es', 'us', 'uk'];
    fc.assert(
      fc.property(fc.array(instr, { minLength: 1, maxLength: 5 }), fc.constantFrom(...terms), (items, terminology) => {
        const text = describeInstructions(items, { terminology, lang: 'es', palette: [] });
        const parsed = parsePattern(text, { terminology, colors: [] });
        expect(parsed.errors, text).toEqual([]);
        expect(JSON.parse(JSON.stringify(parsed.rounds[0]!.instructions))).toEqual(JSON.parse(JSON.stringify(items)));
      }),
      { numRuns: 300 },
    );
  });
});
