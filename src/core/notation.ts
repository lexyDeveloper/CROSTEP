/** 6.4: analizador de notación propio, lineal y sin retroceso. Nunca ejecuta nada. */
import { stitchMap, type StitchDef } from './catalog.ts';
import { countInstructions } from './count.ts';
import { newId } from './ids.ts';
import { LIMITS } from './limits.ts';
import { cleanText } from './text.ts';
import type { ActionId, Id, Instruction, Loop, Round, Terminology } from './types.ts';

export const PARSE_LIMITS = { line: 500, lines: 2000, depth: 3, repeat: 1000 } as const;

export interface ParseError {
  line: number;
  column: number;
  code: 'lineTooLong' | 'tooManyLines' | 'unknown' | 'unbalanced' | 'depth' | 'repeat' | 'empty' | 'range';
  token?: string;
  suggestion?: string;
}
export interface ParseContext {
  terminology: Terminology;
  colors: { id: Id; names: string[] }[];
  custom?: readonly StitchDef[];
}
export interface ParseResult {
  rounds: Round[];
  errors: ParseError[];
}

const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Alias → id. La terminología elegida tiene prioridad sobre las demás (dc significa distinto en US y UK). */
export function aliasTable(t: Terminology, custom: readonly StitchDef[] = []): Map<string, string> {
  const map = new Map<string, string>();
  const order: Terminology[] = [t, 'es-lat', 'es-es', 'us', 'uk'];
  const defs = [...stitchMap(custom).values()].filter((d) => d.category !== 'inicio');
  for (const term of order)
    for (const d of defs)
      for (const alias of [d.terms[term].abbr, d.terms[term].name]) {
        const k = fold(alias);
        if (!map.has(k)) map.set(k, d.id);
        if (!map.has(k + 's')) map.set(k + 's', d.id);
      }
  const extra: [string, string][] = [
    ['aumentos', 'inc'], ['disminuciones', 'dec'], ['cadenas', 'ch'], ['puntos bajos', 'sc'],
    ['puntos altos', 'dc'], ['puntos deslizados', 'slst'], ['pbs', 'sc'], ['dis', 'dec'], ['pbj', ''],
  ];
  for (const [k, v] of extra) if (v && !map.has(k)) map.set(k, v);
  return map;
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return row[b.length]!;
}

interface Tok {
  t: 'word' | 'num' | '(' | ')' | ',' | 'x';
  v: string;
  col: number;
}

const ACTION_WORDS: [ActionId, string[]][] = [
  ['mark', ['marcar punto', 'marcar', 'mark', 'place marker']],
  ['stuff', ['rellenar', 'relleno', 'stuff']],
  ['cut', ['cortar hilo', 'cortar hebra', 'cortar', 'fasten off', 'cut yarn', 'cut']],
  ['close', ['cerrar pieza', 'cerrar', 'close']],
  ['sew', ['coser', 'sew']],
  ['embroider', ['bordar', 'embroider']],
];
const LOOP_WORDS: [Loop, string[]][] = [
  ['front', ['solo hebra delantera', 'hebra delantera', 'hd', 'flo']],
  ['back', ['solo hebra trasera', 'hebra trasera', 'ht', 'blo']],
];

function tokenize(s: string, offset: number): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const isLetter = (c: string) => /[\p{L}-]/u.test(c);
  const isDigit = (c: string) => c >= '0' && c <= '9';
  while (i < s.length) {
    const c = s[i]!;
    const col = offset + i + 1;
    if (c === '(' || c === '[') out.push({ t: '(', v: c, col });
    else if (c === ')' || c === ']') out.push({ t: ')', v: c, col });
    else if (c === ',' || c === '+') out.push({ t: ',', v: c, col });
    else if (c === '×' || c === '*') out.push({ t: 'x', v: c, col });
    else if (isDigit(c)) {
      let j = i;
      while (j < s.length && isDigit(s[j]!)) j++;
      out.push({ t: 'num', v: s.slice(i, j), col });
      i = j;
      continue;
    } else if (isLetter(c)) {
      let j = i;
      while (j < s.length && isLetter(s[j]!)) j++;
      const v = s.slice(i, j);
      out.push({ t: v.toLowerCase() === 'x' ? 'x' : 'word', v, col });
      i = j;
      continue;
    }
    i++;
  }
  return out;
}

class Parser {
  i = 0;
  color: Id | undefined;
  constructor(
    private toks: Tok[],
    private line: number,
    private aliases: Map<string, string>,
    private errors: ParseError[],
  ) {}
  /** Hebra declarada sola (sin punto delante): vale para toda la línea. */
  lineLoop: Loop | null = null;

  loopAhead(): Loop | null {
    for (const [loop, phrases] of LOOP_WORDS)
      for (const phrase of phrases) {
        const parts = phrase.split(' ');
        if (parts.every((w, k) => this.peek(k)?.t === 'word' && fold(this.peek(k)!.v) === w)) {
          this.i += parts.length;
          return loop;
        }
      }
    return null;
  }

  err(code: ParseError['code'], col: number, token?: string, suggestion?: string): void {
    this.errors.push({ line: this.line, column: col, code, token, suggestion });
  }
  peek(k = 0): Tok | undefined {
    return this.toks[this.i + k];
  }

  /** Busca el alias más largo (hasta 5 palabras) a partir de la posición actual. */
  stitch(): string | null {
    let text = '';
    let best: { id: string; len: number } | null = null;
    for (let k = 0; k < 5; k++) {
      const t = this.peek(k);
      if (!t || (t.t !== 'word' && !(t.t === 'num' && k > 0))) break;
      text = text ? `${text} ${fold(t.v)}` : fold(t.v);
      const id = this.aliases.get(text);
      if (id) best = { id, len: k + 1 };
    }
    if (!best) return null;
    this.i += best.len;
    return best.id;
  }

  times(): number | null {
    // "x 6", "repetir 6 veces", "rep 6"
    const t = this.peek();
    if (!t) return null;
    const word = fold(t.v);
    if (t.t === 'x' || word === 'repetir' || word === 'rep' || word === 'repeat' || word === 'por') {
      const n = this.peek(1);
      if (n?.t !== 'num') return null;
      this.i += 2;
      const tail = this.peek();
      if (tail && ['veces', 'vez', 'times'].includes(fold(tail.v))) this.i++;
      const value = Number(n.v);
      if (value < 1 || value > Math.min(PARSE_LIMITS.repeat, LIMITS.repeat)) {
        this.err('repeat', n.col, n.v);
        return 1;
      }
      return value;
    }
    return null;
  }

  sequence(depth: number): Instruction[] {
    const items: Instruction[] = [];
    let segment = 0;
    while (this.i < this.toks.length) {
      const t = this.peek()!;
      if (t.t === ')') {
        if (depth === 0) {
          this.err('unbalanced', t.col, t.v);
          this.i++;
          continue;
        }
        return items;
      }
      if (t.t === ',') {
        this.i++;
        segment = items.length;
        continue;
      }
      if (t.t === '(') {
        this.i++;
        if (depth >= PARSE_LIMITS.depth) {
          this.err('depth', t.col, t.v);
          this.i = this.toks.length;
          return items;
        }
        const inner = this.sequence(depth + 1);
        if (this.peek()?.t === ')') this.i++;
        else this.err('unbalanced', t.col, t.v);
        const n = this.times() ?? 1;
        if (inner.length) items.push({ kind: 'group', repeat: n, items: inner });
        continue;
      }
      const rep = this.times();
      if (rep !== null) {
        // "3 pb, aum repetir 6 veces": agrupa todo lo acumulado en este nivel.
        const prior = items.splice(0);
        if (!prior.length) this.err('empty', t.col, t.v);
        else if (depth >= PARSE_LIMITS.depth) this.err('depth', t.col, t.v);
        else items.push({ kind: 'group', repeat: rep, items: prior });
        segment = 0;
        continue;
      }
      const alone = this.loopAhead();
      if (alone) {
        this.lineLoop = alone;
        continue;
      }
      let count = 1;
      let hadCount = false;
      if (t.t === 'num') {
        count = Number(t.v);
        hadCount = true;
        this.i++;
        if (count < 1 || count > LIMITS.count) {
          this.err('range', t.col, t.v);
          count = 1;
        }
      }
      const at = this.peek();
      if (!at) {
        this.err('empty', t.col, t.v);
        break;
      }
      const id = this.stitch();
      if (id) {
        if (!hadCount && this.peek()?.t === 'num') {
          count = Math.min(Math.max(Number(this.peek()!.v), 1), LIMITS.count);
          this.i++;
        }
        const loop = this.loopAhead() ?? 'both';
        items.push({ kind: 'stitch', stitchId: id, count, placement: 'next', loop, colorRef: this.color });
        continue;
      }
      // Palabras de relleno frecuentes.
      if (['en', 'cada', 'punto', 'in', 'each', 'de'].includes(fold(at.v))) {
        this.i++;
        continue;
      }
      this.err('unknown', at.col, at.v, this.suggest(fold(at.v)));
      this.i++;
      items.length = Math.max(segment, items.length);
    }
    return items;
  }

  suggest(word: string): string | undefined {
    let best: string | undefined;
    let score = 3;
    for (const k of this.aliases.keys()) {
      if (Math.abs(k.length - word.length) > 2) continue;
      const d = distance(word, k);
      if (d < score) [best, score] = [k, d];
    }
    return best;
  }
}

/** Extrae el segmento que sigue a `word` (con límites de palabra) sin usar RegExp dinámicas. */
function takeWords(body: string, words: string[]): { rest: string; found: boolean } {
  const f = fold(body);
  for (const w of words) {
    let from = 0;
    for (;;) {
      const i = f.indexOf(w, from);
      if (i < 0) break;
      const before = f[i - 1] ?? ' ';
      const after = f[i + w.length] ?? ' ';
      if (!/\p{L}/u.test(before) && !/\p{L}/u.test(after))
        return { rest: body.slice(0, i) + ' '.repeat(w.length) + body.slice(i + w.length), found: true };
      from = i + 1;
    }
  }
  return { rest: body, found: false };
}

const withLoop = (items: Instruction[], loop: Loop): Instruction[] =>
  items.map((i) =>
    i.kind === 'stitch' ? { ...i, loop: i.loop === 'both' ? loop : i.loop } : i.kind === 'group' ? { ...i, items: withLoop(i.items, loop) } : i,
  );

const RANGE_RE = /^\s*(?:v|r|vuelta|vueltas|hilera|hileras|round|row|rnd)?\s*(\d{1,4})(?:\s*(?:-|–|a)\s*(?:v|r)?\s*(\d{1,4}))?\s*(?::|\.-|\.)\s*/i;
const EXPECT_RE = /(?:\((\d{1,4})\)|\[(\d{1,4})\]|=\s*(\d{1,4})(?:\s*(?:pts|puntos|sts))?)\s*$/i;

export function parsePattern(text: string, ctx: ParseContext, firstNumber = 1): ParseResult {
  const errors: ParseError[] = [];
  const rounds: Round[] = [];
  const aliases = aliasTable(ctx.terminology, ctx.custom);
  const lines = text.split('\n');
  if (lines.length > PARSE_LIMITS.lines)
    return { rounds, errors: [{ line: 1, column: 1, code: 'tooManyLines' }] };
  let number = firstNumber;
  let color: Id | undefined;

  for (let n = 0; n < lines.length; n++) {
    const raw = lines[n]!;
    if (raw.length > PARSE_LIMITS.line) {
      errors.push({ line: n + 1, column: PARSE_LIMITS.line, code: 'lineTooLong' });
      continue;
    }
    let body = cleanText(raw);
    if (!body.trim()) continue;
    const round: Round = { id: newId(), number, instructions: [], note: '', turnChain: 0, direction: 'rs' };

    const range = RANGE_RE.exec(body);
    if (range) {
      round.number = Number(range[1]);
      if (range[2]) {
        const end = Number(range[2]);
        if (end < round.number || end - round.number >= LIMITS.rounds)
          errors.push({ line: n + 1, column: 1, code: 'range', token: range[2] });
        else if (end > round.number) round.numberEnd = end;
      }
      body = ' '.repeat(range[0].length) + body.slice(range[0].length);
    }

    // Notas: después de ";" o entre llaves (salvo {color}).
    const notes: string[] = [];
    const semi = body.indexOf(';');
    if (semi >= 0) {
      notes.push(body.slice(semi + 1).trim());
      body = body.slice(0, semi);
    }
    const colorByName = (name: string) =>
      ctx.colors.find((c) => c.names.some((x) => fold(x) === fold(name.trim())))?.id;
    const actions: Instruction[] = [];
    for (let open = body.indexOf('{'); open >= 0; open = body.indexOf('{')) {
      const close = body.indexOf('}', open);
      if (close < 0) break;
      const inner = body.slice(open + 1, close);
      const id = colorByName(inner);
      if (id) {
        color = id;
        actions.push({ kind: 'action', actionId: 'color', colorRef: id });
      } else notes.push(inner.trim());
      body = body.slice(0, open) + ' ' + body.slice(close + 1);
    }
    const change = /(?:cambiar a|cambio a|change to)\s+([^,;()]+)/i.exec(body);
    if (change) {
      const id = colorByName(change[1]!);
      if (id) {
        color = id;
        actions.push({ kind: 'action', actionId: 'color', colorRef: id });
      } else errors.push({ line: n + 1, column: change.index + 1, code: 'unknown', token: change[1]!.trim() });
      body = body.slice(0, change.index) + body.slice(change.index + change[0].length);
    }

    body = body.trimEnd();
    const expect = EXPECT_RE.exec(body);
    // "(3 pb)" solo es conteo si no es el único contenido de la línea.
    if (expect && body.slice(0, expect.index).trim()) {
      round.expectedCount = Number(expect[1] ?? expect[2] ?? expect[3]);
      body = body.slice(0, expect.index);
    }

    const trailing: Instruction[] = [];
    for (const [actionId, words] of ACTION_WORDS) {
      const r = takeWords(body, words);
      if (r.found) {
        trailing.push({ kind: 'action', actionId });
        body = r.rest;
      }
    }

    // "anillo mágico de 6 pb" / "6 pb en anillo mágico"
    let inRing = false;
    for (const w of ['en el anillo magico', 'en anillo magico', 'anillo magico de', 'anillo magico', 'magic ring', 'in mr']) {
      const r = takeWords(body, [w]);
      if (r.found) {
        body = r.rest;
        inRing = true;
        break;
      }
    }

    const parser = new Parser(tokenize(body, 0), n + 1, aliases, errors);
    parser.color = color;
    let items = parser.sequence(0);
    if (inRing) {
      if (!items.length) items = [{ kind: 'stitch', stitchId: 'sc', count: 6, placement: 'ring', loop: 'both', colorRef: color }];
      items = items.map((i) => (i.kind === 'stitch' ? { ...i, placement: 'ring' as const } : i));
    }
    if (parser.lineLoop) items = withLoop(items, parser.lineLoop);
    round.instructions = [...actions, ...items, ...trailing];
    round.note = notes.filter(Boolean).join(' · ').slice(0, 300);
    if (!round.instructions.length && !round.note) {
      errors.push({ line: n + 1, column: 1, code: 'empty' });
      continue;
    }
    if (round.instructions.length > LIMITS.instructions) {
      errors.push({ line: n + 1, column: 1, code: 'range' });
      continue;
    }
    try {
      if (countInstructions(round.instructions, stitchMap(ctx.custom)).stitches > LIMITS.roundStitches) {
        errors.push({ line: n + 1, column: 1, code: 'repeat' });
        continue;
      }
    } catch {
      errors.push({ line: n + 1, column: 1, code: 'repeat' });
      continue;
    }
    rounds.push(round);
    number = (round.numberEnd ?? round.number) + 1;
  }
  return { rounds, errors };
}
