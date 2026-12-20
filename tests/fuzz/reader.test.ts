/** 8.16: fuzzing del lector y del analizador con entradas aleatorias y mutadas. */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parsePattern } from '../../src/core/notation.ts';
import { decodeCbor } from '../../src/format/cbor.ts';
import { exportProject, importProject } from '../../src/format/crostep.ts';
import { FormatError } from '../../src/format/errors.ts';
import { importLegacyJson } from '../../src/format/legacy.ts';
import { sanitizeImage } from '../../src/format/media.ts';
import { jpegWithExif, pngBytes } from '../hostile/fixtures.ts';
import { sample } from '../unit/helpers.ts';

const RUNS = Number(process.env['FUZZ_RUNS'] ?? 400);
/** Solo se admiten rechazos controlados. */
async function safe(fn: () => unknown): Promise<void> {
  try {
    await fn();
  } catch (e) {
    if (!(e instanceof FormatError)) throw e;
  }
}
const mutate = (base: Uint8Array) =>
  fc.array(fc.tuple(fc.nat(base.length - 1), fc.integer({ min: 0, max: 255 })), { minLength: 1, maxLength: 12 }).map((edits) => {
    const out = base.slice();
    for (const [i, v] of edits) out[i] = v;
    return out;
  });

describe('fuzzing', () => {
  it('lector .crostep mutado', async () => {
    const file = await exportProject(sample(), {});
    await fc.assert(fc.asyncProperty(mutate(file), (b) => safe(() => importProject(b))), { numRuns: RUNS });
  });
  it('bytes aleatorios como CBOR e imagen', async () => {
    await fc.assert(fc.asyncProperty(fc.uint8Array({ maxLength: 300 }), async (b) => {
      await safe(() => decodeCbor(b));
      await safe(() => sanitizeImage(b));
    }), { numRuns: RUNS * 3 });
    for (const base of [pngBytes(8, 8), jpegWithExif('x')])
      await fc.assert(fc.asyncProperty(mutate(base), (b) => safe(() => sanitizeImage(b))), { numRuns: RUNS });
  });
  it('analizador de notación nunca lanza ni se bloquea', () => {
    const piece = fc.constantFrom('(', ')', '[', ']', 'pb', 'aum', 'x', ' ', ',', '999', '1000', 'repetir', ';', '{', '}', 'V1-V9999:', '\n', 'cambiar a', '=', 'ñ', '🧶');
    fc.assert(
      fc.property(fc.array(piece, { maxLength: 80 }).map((a) => a.join('')), (s) => void parsePattern(s, { terminology: 'es-lat', colors: [] })),
      { numRuns: RUNS * 3 },
    );
    const t = performance.now();
    parsePattern('('.repeat(499) + '\n' + 'x '.repeat(249), { terminology: 'es-lat', colors: [] });
    expect(performance.now() - t).toBeLessThan(500);
  });
  it('importador heredado', async () => {
    await fc.assert(fc.asyncProperty(fc.json(), (s) => safe(() => importLegacyJson(s))), { numRuns: RUNS });
    await fc.assert(
      fc.asyncProperty(fc.record({ vueltas: fc.array(fc.anything({ maxDepth: 3 }), { maxLength: 4 }), piezas: fc.anything({ maxDepth: 3 }) }), (o) =>
        safe(() => importLegacyJson(JSON.stringify(o) ?? ''))),
      { numRuns: RUNS },
    );
  });
});
