/** Fábricas del modelo y plantillas de proyecto (6.11). */
import { newId } from './ids.ts';
import { generateShape, type ShapeParams } from './shapes.ts';
import { stitchInstr } from './count.ts';
import { cleanText } from './text.ts';
import { SCHEMA_VERSION, type AuthorProfile, type Lang, type PaletteEntry, type Pattern, type Piece, type Round, type Terminology } from './types.ts';
import { deepClone } from './clone.ts';

export const nowIso = (): string => new Date().toISOString();

export const emptyAuthor = (displayName = ''): AuthorProfile => ({
  id: newId(), displayName: cleanText(displayName).slice(0, 80), contact: '', website: '', bio: '', publicKey: '',
});

export function paletteEntry(alias: string, color: number, colorName = ''): PaletteEntry {
  return {
    id: newId(), alias, colorName, color, role: 'principal', brand: '', yarnName: '', fiber: 'algodon',
    weight: 3, metersPerSkein: 100,
  };
}

export function newPiece(name: string, startColor: string): Piece {
  return {
    id: newId(), name, quantity: 1, mirrored: false, workType: 'spiral', startType: 'magicRing', startColor,
    rounds: [], anchors: [], notes: '', stuffing: { grams: 0, when: '' },
  };
}

export function newPattern(opts: { title: string; author?: AuthorProfile; language?: Lang; terminology?: Terminology; color?: number; colorName?: string }): Pattern {
  const at = nowIso();
  const main = paletteEntry('Color A', opts.color ?? 0xd9668c, opts.colorName ?? '');
  const author = opts.author ?? emptyAuthor();
  return {
    id: newId(), schemaVersion: SCHEMA_VERSION, title: cleanText(opts.title).slice(0, 120) || 'Patrón',
    subtitle: '', description: '', category: 'amigurumi', difficulty: 2, status: 'borrador',
    language: opts.language ?? 'es', terminology: opts.terminology ?? 'es-lat', author,
    license: { type: 'personal', text: '', year: new Date().getFullYear(), holder: author.displayName },
    gauge: { stitches: 0, rounds: 0, hookMm: 2.5, sampleYarn: '', metersPer20: 0 },
    finishedSize: { heightMm: 0, widthMm: 0, depthMm: 0 }, tags: [], revision: 1, adaptedFrom: '',
    createdAt: at, updatedAt: at, palette: [main], pieces: [], materials: [], joins: [], placements: [],
    steps: [], media: [], customStitches: [],
  };
}

export const TEMPLATES = ['sphere', 'body', 'granny', 'hat', 'flower', 'applique', 'keychain'] as const;
export type TemplateId = (typeof TEMPLATES)[number];

function shapePiece(p: Pattern, name: string, params: ShapeParams, patch: Partial<Piece> = {}): Piece {
  const color = p.palette[0]!.id;
  const g = generateShape(params, p.gauge, color);
  return { ...newPiece(name, color), rounds: g.rounds, workType: g.workType, startType: g.startType, ...patch };
}
const simple = (number: number, ...instructions: Round['instructions']): Round => ({
  id: newId(), number, instructions, note: '', turnChain: 0, direction: 'rs',
});

export function fromTemplate(id: TemplateId, p: Pattern, names: (key: string) => string): Pattern {
  const c = p.palette[0]!.id;
  switch (id) {
    case 'sphere':
      p.pieces = [shapePiece(p, names('sphere'), { shape: 'sphere', diameterMm: 60 })];
      break;
    case 'body': {
      const head = shapePiece(p, names('head'), { shape: 'sphere', diameterMm: 60 });
      const torso = shapePiece(p, names('torso'), { shape: 'teardrop', diameterMm: 50, lengthMm: 60 });
      const limb = shapePiece(p, names('limb'), { shape: 'cylinder', diameterMm: 16, heightMm: 30 }, { quantity: 2 });
      const top = torso.rounds.at(-1)!.number;
      const mid = Math.max(1, Math.round(top * 0.6));
      const neck = { id: newId(), roundNumber: top, angle: 0, offset: 0 };
      const shoulder = { id: newId(), roundNumber: mid, angle: 0, offset: 0 };
      const base = { id: newId(), roundNumber: 1, angle: 0, offset: 0 };
      const base2 = { id: newId(), roundNumber: 1, angle: 0, offset: 0 };
      torso.anchors = [neck, shoulder];
      head.anchors = [base];
      limb.anchors = [base2];
      const join = (child: Piece, ca: string, pa: string, order: number) => ({
        id: newId(), childPiece: child.id, childAnchor: ca, parentPiece: torso.id, parentAnchor: pa,
        joinType: 'sew' as const, rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order,
      });
      p.pieces = [head, torso, limb];
      p.joins = [join(head, base.id, neck.id, 1), join(limb, base2.id, shoulder.id, 2)];
      break;
    }
    case 'granny': {
      const round = (n: number, sides: number): Round =>
        simple(n, { kind: 'group', repeat: 4, items: [
          stitchInstr('dc', sides, { colorRef: c, placement: n === 1 ? 'ring' : 'chainSpace' }),
          stitchInstr('ch', 2, { colorRef: c }),
        ] });
      p.pieces = [{ ...newPiece(names('granny'), c), workType: 'motif', startType: 'chainRing', rounds: [round(1, 3), round(2, 6), round(3, 9)] }];
      p.category = 'hogar';
      break;
    }
    case 'hat':
      p.pieces = [shapePiece(p, names('hat'), { shape: 'cylinder', diameterMm: 170, heightMm: 90 }, { workType: 'tube' })];
      p.category = 'prenda';
      break;
    case 'flower':
      p.pieces = [{
        ...newPiece(names('flower'), c), workType: 'motif',
        rounds: [
          simple(1, stitchInstr('sc', 5, { placement: 'ring', colorRef: c })),
          simple(2, { kind: 'group', repeat: 5, items: [stitchInstr('shell', 1, { colorRef: c }), stitchInstr('slst', 1, { colorRef: c, placement: 'same' })] }),
        ],
      }];
      p.category = 'accesorio';
      break;
    case 'applique':
      p.pieces = [shapePiece(p, names('applique'), { shape: 'disc', diameterMm: 50 })];
      p.category = 'accesorio';
      break;
    case 'keychain':
      p.pieces = [shapePiece(p, names('keychain'), { shape: 'sphere', diameterMm: 30 })];
      p.category = 'accesorio';
      break;
  }
  return p;
}

/** Copia con identificadores nuevos (duplicar / resolver conflictos al importar). */
export function duplicatePattern(p: Pattern, title: string): Pattern {
  const copy = deepClone(p);
  copy.id = newId();
  copy.title = title.slice(0, 120);
  copy.createdAt = copy.updatedAt = nowIso();
  return copy;
}
