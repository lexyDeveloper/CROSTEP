/** 7.6: conversión del JSON del prototipo (v1 y v2). Todo texto pasa por limpieza y límites. */
import { PROTOTYPE_NAMES } from '../core/catalog.ts';
import { newId } from '../core/ids.ts';
import { LIMITS } from '../core/limits.ts';
import { emptyAuthor, newPattern, newPiece, paletteEntry } from '../core/project.ts';
import { cleanText, hexToColor } from '../core/text.ts';
import type { Instruction, Pattern, Round } from '../core/types.ts';
import { checkSemantics } from './schema.ts';
import { fail } from './errors.ts';

const MAX_JSON = 5 * 1024 * 1024;
const NEUTRAL = 0x9a9a9a;

export interface LegacyResult {
  pattern: Pattern;
  warnings: { code: 'legacy' | 'color' | 'stitch' | 'clamped'; detail: string }[];
}

function scanJson(s: string): void {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') {
      if (++depth > LIMITS.cborDepth) fail('limit', 'depth');
    } else if (c === '}' || c === ']') depth--;
  }
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v)) return [];
  if (v.length > max) fail('limit', 'items');
  return v;
};
const str = (v: unknown, max: number, fallback = ''): string => {
  if (typeof v !== 'string') return fallback;
  if (v.length > LIMITS.text) fail('limit', 'text');
  return cleanText(v).slice(0, max) || fallback;
};
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function importLegacyJson(source: string): LegacyResult {
  if (source.length > MAX_JSON) fail('tooLarge');
  scanJson(source);
  let data: Obj;
  try {
    data = obj(
      JSON.parse(source, (k, v) => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') fail('forbiddenKey');
        return v;
      }),
    );
  } catch (e) {
    if ((e as { code?: string }).code) throw e;
    return fail('legacy');
  }
  const isV2 = Array.isArray(data['piezas']) && (data['piezas'] as unknown[]).length > 0;
  if (!isV2 && !Array.isArray(data['vueltas'])) fail('legacy');

  const warnings: LegacyResult['warnings'] = [{ code: 'legacy', detail: isV2 ? 'v2' : 'v1' }];
  const autoria = obj(data['autoria']);
  const author = emptyAuthor(str(autoria['autor'], 80));
  const p = newPattern({ title: str(autoria['titulo'], 120, 'Patrón importado'), author });
  p.description = str(autoria['notas'], LIMITS.text);
  const fecha = str(autoria['fecha'], 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) p.createdAt = fecha;
  const hook = str(autoria['ganchillo'], 80);
  if (hook) {
    const mm = /(\d+(?:[.,]\d+)?)\s*mm/i.exec(hook);
    if (mm) p.gauge.hookMm = Math.min(30, Number(mm[1]!.replace(',', '.')));
    p.materials.push({ id: newId(), kind: 'hook', name: hook, spec: mm ? `${mm[1]} mm` : '', quantity: 1, unit: 'pieza', purchaseHint: '' });
  }

  const colors = new Map<string, string>();
  p.palette = arr(data['paletaHilos'], LIMITS.palette).map((raw, i) => {
    const h = obj(raw);
    const name = str(h['nombre'], 40, `Color ${i + 1}`);
    let rgb = typeof h['hex'] === 'string' ? hexToColor(h['hex']) : null;
    if (rgb === null) {
      rgb = NEUTRAL;
      warnings.push({ code: 'color', detail: name });
    }
    const e = paletteEntry(name, rgb, name);
    e.yarnName = name;
    if (typeof h['id'] === 'string') colors.set(h['id'], e.id);
    return e;
  });
  if (!p.palette.length) p.palette = [paletteEntry('Color Base', NEUTRAL, 'Color Base')];
  const colorRef = (v: unknown, fallback: string) => (typeof v === 'string' && colors.get(v)) || fallback;

  const count = (v: unknown, max: number) => {
    const n = Math.trunc(Number(v));
    if (!Number.isFinite(n) || n < 1) return 1;
    if (n > max) fail('limit', 'count');
    return n;
  };

  const instruction = (raw: unknown, color: string, depth: number): Instruction | null => {
    const i = obj(raw);
    if (Array.isArray(i['elementos'])) {
      if (depth >= LIMITS.nesting) fail('limit', 'nesting');
      const items = arr(i['elementos'], LIMITS.instructions)
        .map((x) => instruction(x, color, depth + 1))
        .filter((x): x is Instruction => !!x);
      return { kind: 'group', repeat: count(i['repeticiones'], LIMITS.repeat), items };
    }
    const name = str(i['tipo_punto'], 60);
    const stitch = PROTOTYPE_NAMES.get(fold(name.replace(/\([^)]*\)/g, '').trim().replace(/\s*3 pa$/, '')));
    if (!stitch) {
      warnings.push({ code: 'stitch', detail: name });
      return null;
    }
    const ref = colorRef(i['colorId'], color);
    const n = count(i['cantidad'], LIMITS.count);
    // En el prototipo "anillo mágico de N" son N puntos bajos dentro del anillo.
    if (stitch === 'mr') return { kind: 'stitch', stitchId: 'sc', count: n, colorRef: ref, placement: 'ring', loop: 'both' };
    return { kind: 'stitch', stitchId: stitch, count: n, colorRef: ref, placement: 'next', loop: 'both' };
  };

  const sources = isV2 ? arr(data['piezas'], LIMITS.pieces) : [{ nombre: data['pieza'], vueltas: data['vueltas'] }];
  p.pieces = sources.map((raw, idx) => {
    const src = obj(raw);
    const start = colorRef(src['colorInicialId'], p.palette[0]!.id);
    const piece = newPiece(str(src['nombre'], 60, isV2 ? `Pieza ${idx + 1}` : 'Pieza importada'), start);
    piece.quantity = count(src['cantidad'], LIMITS.quantity);
    piece.rounds = arr(src['vueltas'], LIMITS.rounds).map((rawRound, n): Round => {
      const r = obj(rawRound);
      return {
        id: newId(),
        number: count(r['numero'] ?? n + 1, 100_000),
        note: str(r['nota'], 300),
        turnChain: 0,
        direction: 'rs',
        instructions: arr(r['instrucciones'], LIMITS.instructions)
          .map((x) => instruction(x, start, 0))
          .filter((x): x is Instruction => !!x),
      };
    });
    return piece;
  });
  checkSemantics(p);
  return { pattern: p, warnings };
}
