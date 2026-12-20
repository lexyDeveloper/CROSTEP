/** 7 y 8.10.9–10: esquema por lista de permitidos y comprobaciones semánticas. */
import * as v from 'valibot';
import { BUILTIN, STITCH_CATEGORIES, stitchMap } from '../core/catalog.ts';
import { countInstructions, roundSpan } from '../core/count.ts';
import { ID_RE } from '../core/ids.ts';
import { LIMITS } from '../core/limits.ts';
import { cleanText, safeUrl } from '../core/text.ts';
import { hasCycle } from '../core/validate.ts';
import * as T from '../core/types.ts';
import { fail } from './errors.ts';

const int = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const num = (min: number, max: number) => v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max));
const text = (max: number, min = 0) =>
  v.pipe(v.string(), v.maxLength(max * 2), v.transform(cleanText), v.minLength(min), v.maxLength(max));
const id = v.pipe(v.string(), v.regex(ID_RE));
const stitchId = v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,40}$/));
const color = int(0, 0xffffff);
const date = v.pipe(v.string(), v.maxLength(30), v.regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]{5,12}Z)?$/));
const list = <S extends v.GenericSchema>(s: S, max: number) => v.pipe(v.array(s), v.maxLength(max));
const url = v.pipe(v.string(), v.maxLength(500), v.check((s) => s === '' || safeUrl(s) !== null));

const Term = v.object({ name: text(60, 1), abbr: text(20, 1) });
export const StitchDefSchema = v.object({
  id: stitchId,
  terms: v.object({ 'es-lat': Term, 'es-es': Term, us: Term, uk: Term }),
  symbol: stitchId,
  consumes: int(0, 20),
  produces: int(0, 20),
  heightFactor: num(0, 10),
  widthFactor: num(0, 10),
  yarnFactor: num(0, 30),
  category: v.picklist(STITCH_CATEGORIES),
  builtin: v.literal(false),
});

export const InstructionSchema: v.GenericSchema<T.Instruction> = v.lazy(() =>
  v.variant('kind', [
    v.object({
      kind: v.literal('stitch'), stitchId, count: int(1, LIMITS.count), colorRef: v.optional(id),
      placement: v.picklist(T.PLACEMENTS_IN), loop: v.picklist(T.LOOPS),
    }),
    v.object({ kind: v.literal('group'), repeat: int(1, LIMITS.repeat), items: list(InstructionSchema, LIMITS.instructions) }),
    v.object({ kind: v.literal('action'), actionId: v.picklist(T.ACTIONS), colorRef: v.optional(id), text: v.optional(text(120)) }),
  ]),
) as v.GenericSchema<T.Instruction>;

const Round = v.object({
  id, number: int(1, 100_000), numberEnd: v.optional(int(1, 100_000)),
  instructions: list(InstructionSchema, LIMITS.instructions), expectedCount: v.optional(int(0, LIMITS.roundStitches)),
  note: text(300), turnChain: int(0, 10), direction: v.picklist(['rs', 'ws']),
});
const Anchor = v.object({ id, roundNumber: int(0, 100_000), angle: num(0, 360), offset: num(-200, 200) });
const Piece = v.object({
  id, name: text(60, 1), quantity: int(1, LIMITS.quantity), mirrored: v.boolean(),
  workType: v.picklist(T.WORK_TYPES), startType: v.picklist(T.START_TYPES), startColor: id,
  rounds: list(Round, LIMITS.rounds), anchors: list(Anchor, LIMITS.anchors), notes: text(1000),
  stuffing: v.object({ grams: int(0, 100_000), when: text(100) }),
});

export const YarnSchema = v.object({
  id, brand: text(60), name: text(60), fiber: v.picklist(T.FIBERS), weight: int(0, 7),
  metersPerSkein: num(0, 100_000), gramsPerSkein: num(0, 100_000), colorName: text(60), color,
  lot: text(40), stock: num(0, 100_000), location: text(60),
});
const Palette = v.object({
  id, alias: text(40, 1), colorName: text(60), color, role: v.picklist(T.ROLES), brand: text(60), yarnName: text(60),
  fiber: v.picklist(T.FIBERS), weight: int(0, 7), metersPerSkein: num(0, 100_000), yarnRef: v.optional(id),
});
const Material = v.object({
  id, kind: v.picklist(T.TOOL_KINDS), name: text(80, 1), spec: text(80), quantity: num(0, 100_000),
  unit: v.picklist(T.UNITS), color: v.optional(color), purchaseHint: text(200),
});
const Join = v.object({
  id, childPiece: id, childAnchor: id, parentPiece: id, parentAnchor: id, joinType: v.picklist(T.JOIN_TYPES),
  rotation: num(-180, 180), tilt: num(-180, 180), scale: num(25, 400), sewnStitches: int(0, 5000), order: int(0, 1000),
});
const Placement = v.object({
  id, type: v.picklist(T.ACCESSORY_TYPES), pieceRef: id, anchorRef: id, count: int(1, 99), separation: int(0, 999),
  sizeMm: num(0.5, 1000), color, materialRef: v.optional(id),
});
const Vec3 = v.strictTuple([num(-1e6, 1e6), num(-1e6, 1e6), num(-1e6, 1e6)]);
const Step = v.object({
  id, title: text(120), text: text(LIMITS.text), mediaRef: v.optional(id),
  camera: v.optional(v.object({ position: Vec3, target: Vec3, fov: num(5, 120) })),
  notice: v.picklist(T.NOTICE_TYPES),
});
const Media = v.object({
  id, type: v.picklist(['image', 'render']), format: v.picklist(T.MEDIA_FORMATS), width: int(1, LIMITS.imageSide),
  height: int(1, LIMITS.imageSide), bytes: int(1, LIMITS.mediaBytes), alt: text(300),
  sha256: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)),
});
export const PdfDesignSchema = v.object({
  template: v.pipe(v.string(), v.maxLength(30)), pageSize: v.picklist(['A4', 'letter', 'A5', 'half-letter']),
  margin: num(18, 90), textScale: num(0.7, 1.8), accent: color, header: text(120), footer: text(120),
  blocks: list(v.object({
    id, type: v.picklist(T.BLOCK_TYPES), hidden: v.boolean(), text: text(LIMITS.text), mediaRef: v.optional(id),
    align: v.picklist(['left', 'center']), size: v.picklist(['s', 'm', 'l']), border: v.boolean(),
  }), 80),
});
export const AuthorSchema = v.object({
  id, displayName: text(80), contact: text(120), website: url, bio: text(500),
  publicKey: v.pipe(v.string(), v.regex(/^([A-Za-z0-9_-]{43})?$/)),
});
const Commerce = v.object({
  mode: v.picklist(T.COMMERCE_MODES), price: num(0, 1e7), currency: v.pipe(v.string(), v.regex(/^[A-Z]{3}$/)),
  listingTitle: text(140), listingText: text(LIMITS.text), listingTags: list(text(30), 20), donationUrl: url,
  listings: list(v.object({ store: text(40), externalId: text(80), status: text(40), publishedAt: text(30) }), 30),
});

export const PatternSchema = v.object({
  id, schemaVersion: v.literal(T.SCHEMA_VERSION), title: text(120, 1), subtitle: text(160), description: text(LIMITS.text),
  category: v.picklist(T.CATEGORIES), difficulty: int(1, 5), status: v.picklist(T.STATUSES),
  language: v.picklist(['es', 'en', 'pt', 'fr']), terminology: v.picklist(['es-lat', 'es-es', 'us', 'uk']),
  author: AuthorSchema,
  license: v.object({ type: v.picklist(T.LICENSE_TYPES), text: text(LIMITS.text), year: int(1900, 3000), holder: text(80) }),
  gauge: v.object({ stitches: num(0, 100), rounds: num(0, 100), hookMm: num(0, 30), sampleYarn: text(80), metersPer20: num(0, 100) }),
  finishedSize: v.object({ heightMm: int(0, 100_000), widthMm: int(0, 100_000), depthMm: int(0, 100_000) }),
  tags: list(text(30, 1), LIMITS.tags), revision: int(1, 1_000_000), adaptedFrom: text(120),
  createdAt: date, updatedAt: date,
  palette: list(Palette, LIMITS.palette), pieces: list(Piece, LIMITS.pieces), materials: list(Material, LIMITS.materials),
  joins: list(Join, LIMITS.joins), placements: list(Placement, LIMITS.placements), steps: list(Step, LIMITS.steps),
  media: list(Media, LIMITS.media), customStitches: list(StitchDefSchema, LIMITS.customStitches),
  pdfDesign: v.optional(PdfDesignSchema), commerce: v.optional(Commerce),
});

/** Campos desconocidos: se descartan y se informan (7.1). */
function unknownKeys(input: unknown, output: unknown, path: string, out: string[], depth = 0): void {
  if (out.length >= 20 || depth > 12 || typeof input !== 'object' || !input || typeof output !== 'object' || !output) return;
  if (Array.isArray(input)) {
    input.forEach((x, i) => unknownKeys(x, (output as unknown[])[i], `${path}[]`, out, depth + 1));
    return;
  }
  for (const k of Object.keys(input)) {
    const name = path ? `${path}.${k}` : k;
    if (!Object.hasOwn(output, k)) {
      if (!out.includes(name)) out.push(name.slice(0, 60));
    } else unknownKeys((input as Record<string, unknown>)[k], (output as Record<string, unknown>)[k], name, out, depth + 1);
  }
}

export function parseWith<S extends v.GenericSchema>(schema: S, input: unknown, report?: string[]): v.InferOutput<S> {
  const r = v.safeParse(schema, input, { abortEarly: true });
  if (!r.success) {
    const where = r.issues[0].path?.map((p) => String(p.key)).join('.') ?? '';
    return fail('schema', where.slice(0, 80));
  }
  if (report) unknownKeys(input, r.output, '', report);
  return r.output;
}

/** Límites antes de iterar y referencias íntegras (8.10.10). */
export function checkSemantics(p: T.Pattern): void {
  const bad = (what: string): never => fail('semantic', what);
  const unique = (ids: string[], what: string) => {
    if (new Set(ids).size !== ids.length) bad(`dup:${what}`);
    return new Set(ids);
  };
  const colors = unique(p.palette.map((x) => x.id), 'palette');
  const media = unique(p.media.map((x) => x.id), 'media');
  const materials = unique(p.materials.map((x) => x.id), 'materials');
  const custom = unique(p.customStitches.map((x) => x.id), 'stitches');
  if ([...custom].some((s) => BUILTIN.has(s))) bad('stitches');
  const defs = stitchMap(p.customStitches);
  const pieces = new Map(p.pieces.map((x) => [x.id, x]));
  if (pieces.size !== p.pieces.length) bad('dup:pieces');
  let total = 0;
  const walk = (items: T.Instruction[], depth: number): void => {
    for (const it of items) {
      if (it.kind === 'group') {
        if (depth >= LIMITS.nesting) fail('limit', 'nesting');
        walk(it.items, depth + 1);
        continue;
      }
      if (it.kind === 'stitch' && !defs.has(it.stitchId)) bad('stitch');
      if (it.colorRef && !colors.has(it.colorRef)) bad('color');
    }
  };
  for (const piece of p.pieces) {
    if (!colors.has(piece.startColor)) bad('color');
    unique(piece.anchors.map((a) => a.id), 'anchors');
    unique(piece.rounds.map((r) => r.id), 'rounds');
    let span = 0;
    for (const r of piece.rounds) {
      if (r.numberEnd !== undefined && r.numberEnd < r.number) bad('range');
      span += roundSpan(r);
      if (span > LIMITS.rounds) fail('limit', 'rounds');
      walk(r.instructions, 0);
      let c;
      try {
        c = countInstructions(r.instructions, defs);
      } catch {
        return void fail('limit', 'stitches');
      }
      if (c.produced > LIMITS.roundStitches || c.stitches > LIMITS.roundStitches) fail('limit', 'roundStitches');
      total += c.stitches * roundSpan(r);
      if (total > LIMITS.projectStitches) fail('limit', 'projectStitches');
    }
  }
  const anchor = (pid: string, aid: string) => pieces.get(pid)?.anchors.some((a) => a.id === aid) || bad('anchor');
  for (const j of p.joins) {
    anchor(j.childPiece, j.childAnchor);
    anchor(j.parentPiece, j.parentAnchor);
  }
  if (hasCycle(p)) bad('cycle');
  for (const pl of p.placements) {
    anchor(pl.pieceRef, pl.anchorRef);
    if (pl.materialRef && !materials.has(pl.materialRef)) bad('material');
  }
  for (const s of p.steps) if (s.mediaRef && !media.has(s.mediaRef)) bad('media');
  for (const b of p.pdfDesign?.blocks ?? []) if (b.mediaRef && !media.has(b.mediaRef)) bad('media');
  if (p.media.reduce((n, m) => n + m.bytes, 0) > LIMITS.mediaTotalBytes) fail('limit', 'mediaTotalBytes');
}

export function parsePatternData(input: unknown, report?: string[]): T.Pattern {
  const p = parseWith(PatternSchema, input, report) as T.Pattern;
  checkSemantics(p);
  return p;
}
