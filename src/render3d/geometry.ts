/** 10.2: malla generada a partir de los conteos de puntos. Función pura: corre igual en worker, prueba o hilo principal. */
import { flattenRound, type ExpandedRound, expandRounds } from '../core/count.ts';
import type { StitchDef } from '../core/catalog.ts';
import { stitchSize } from '../core/shapes.ts';
import type { Gauge, Piece } from '../core/types.ts';

export type Lod = 'low' | 'medium' | 'high';
export const LOD_LIMITS: Record<Lod, { triangles: number; segments: number }> = {
  low: { triangles: 30_000, segments: 32 },
  medium: { triangles: 120_000, segments: 96 },
  high: { triangles: 400_000, segments: 192 },
};

export interface RingInfo {
  roundNumber: number;
  /** Posición vertical del anillo y su radio en mm. */
  y: number;
  radius: number;
  stitches: number;
}
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Número de vuelta de cada vértice (0 = polo), para resaltar y marcar errores. */
  rounds: Uint16Array;
  indices: Uint32Array;
  triangles: number;
  rings: RingInfo[];
  bounds: { min: [number, number, number]; max: [number, number, number] };
  flat: boolean;
  /** Color sólido de cada triángulo (RGB): cada punto se ve de un solo color, sin degradados entre vecinos. */
  faceColors: Float32Array;
  /** Número de vuelta de cada triángulo (para resaltar y tocar). */
  faceRounds: Uint16Array;
  /** Hay un extremo sin cerrar: el interior puede verse y se dibuja por ambas caras. */
  open?: boolean;
  /** Altura del polo superior si la pieza está cerrada (tapa); permite anclar piezas encima. */
  top?: number;
}

const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

/** 10.2.1: r = S·w/2π  y  y₊₁ = y + √(h² − Δr²). */
export function profileOf(piece: Piece, defs: ReadonlyMap<string, StitchDef>, gauge: Pick<Gauge, 'stitches' | 'rounds'>): { rings: RingInfo[]; rounds: ExpandedRound[]; closed: boolean } {
  const { w, a } = stitchSize(gauge);
  const rounds = expandRounds(piece, defs).filter((r) => r.count.produced > 0);
  const aspect = piece.workType === 'oval' ? 1.5 : 1;
  const rings: RingInfo[] = [];
  let y = 0;
  let prevR = 0;
  rounds.forEach((e, i) => {
    const s = e.count.produced;
    const radius = (s * w) / (2 * Math.PI) * (aspect > 1 ? 0.85 : 1);
    const list = flattenRound(e.round, piece.startColor, 400).list;
    const hf = list.length ? list.reduce((m, x) => m + (defs.get(x.stitchId)?.heightFactor ?? 1), 0) / list.length : 1;
    const h = a * Math.max(0.5, hf);
    if (i > 0) {
      const dr = radius - prevR;
      y += Math.sqrt(Math.max(h * h - dr * dr, (0.15 * h) ** 2));
    } else y = h * 0.5;
    rings.push({ roundNumber: e.number, y, radius, stitches: s });
    prevR = radius;
  });
  const last = piece.rounds.at(-1);
  const closed = !!last && (last.instructions.some((i) => i.kind === 'action' && (i.actionId === 'close' || i.actionId === 'sew' || i.actionId === 'stuff')) || (rounds.at(-1)?.count.produced ?? 99) <= 8);
  return { rings, rounds, closed };
}


/** Relleno por defecto (0 = sin relleno, 1 = relleno normal, 1.5 = muy relleno). */
export const DEFAULT_STUFFING = 1;

/** Vértices por punto según el nivel de detalle: con ≥3 cada punto se ve como un abultamiento propio (10.2.2). */
const PER_STITCH: Record<Lod, number> = { low: 1, medium: 4, high: 6 };

/**
 * 10.2.3 (relleno): la pieza se trata como una membrana de crochet con aire dentro. Se minimiza la energía
 *   E = Σ ½·km·(L − L₀)²  +  Σ ½·kh·(r − r₀)²  −  P·V
 * donde L₀ es la altura del punto, r₀ el radio que corresponde al número de puntos y V el volumen encerrado.
 * Así un disco de aumentos se abomba hacia afuera y una esfera queda redonda sin trucos de suavizado.
 * Todo se calcula en unidades de ancho de punto para que la presión no dependa del hilo.
 */
/** Rigidez meridiana/aro, presión máxima y volumen objetivo (relativo a la esfera de igual área). Medidas en ancho de punto. */
const TUNING = { p: 0.02, km: 4, kh: 0.6, nu: 1.2, step: 0.04 } as const;

export function inflate(rings: RingInfo[], w: number, closedTop: boolean, stuffing: number): { rings: RingInfo[]; bottom: number; top?: number } {
  const n = rings.length;
  if (!n) return { rings: [], bottom: 0 };
  const N = n + 1 + (closedTop ? 1 : 0); // 0 = polo inferior, 1..n anillos, n+1 = polo superior
  const r = new Float64Array(N), y = new Float64Array(N), r0 = new Float64Array(N), L0 = new Float64Array(N - 1);
  for (let i = 0; i < n; i++) { r[i + 1] = r0[i + 1] = rings[i]!.radius / w; y[i + 1] = rings[i]!.y / w; }
  y[0] = Math.min(0, y[1]! - r0[1]! * 0.05);
  for (let i = 1; i < n; i++) L0[i] = Math.max(0.3, Math.hypot(Math.max(0, y[i + 1]! - y[i]!), r0[i + 1]! - r0[i]!));
  L0[0] = Math.max(0.3, r0[1]!);
  if (closedTop) { y[N - 1] = y[n]! + Math.max(0.2, r0[n]! * 0.2); L0[N - 2] = Math.max(0.3, r0[n]!); }
  let P = 0;
  let area = 0;
  for (let i = 0; i < N - 1; i++) area += Math.PI * (r0[i]! + r0[i + 1]!) * L0[i]!;
  const vTarget = Math.min(0.97, TUNING.nu * Math.max(0, stuffing) * (closedTop ? 1 : 0.8)) * area ** 1.5 / (6 * Math.sqrt(Math.PI));
  const pMax = TUNING.p * Math.max(0.2, stuffing);
  const km = TUNING.km, kh = TUNING.kh, third = Math.PI / 3;
  const vr = new Float64Array(N), vy = new Float64Array(N);
  const gr = new Float64Array(N), gy = new Float64Array(N);
  const iters = stuffing <= 0 ? 0 : 900;
  for (let it = 0; it < iters; it++) {
    let vol = 0;
    for (let i = 0; i < N - 1; i++) vol += (Math.PI / 3) * (r[i]! ** 2 + r[i]! * r[i + 1]! + r[i + 1]! ** 2) * (y[i + 1]! - y[i]!);
    P = Math.max(0, Math.min(pMax, P + 0.0004 * pMax * ((vTarget - vol) / Math.max(1, vTarget)) * 50));
    gr.fill(0); gy.fill(0);
    for (let i = 0; i < N - 1; i++) {
      const dr = r[i + 1]! - r[i]!, dy = y[i + 1]! - y[i]!;
      const L = Math.hypot(dr, dy) || 1e-9;
      const f = km * (L - L0[i]!) / L;
      gr[i] = gr[i]! - f * dr; gr[i + 1] = gr[i + 1]! + f * dr;
      gy[i] = gy[i]! - f * dy; gy[i + 1] = gy[i + 1]! + f * dy;
      // −P·V (los extremos abiertos no empujan en el eje: no hay tapa)
      const ra = r[i]!, rb = r[i + 1]!;
      gr[i] = gr[i]! - P * third * (2 * ra + rb) * dy;
      gr[i + 1] = gr[i + 1]! - P * third * (ra + 2 * rb) * dy;
      const dv = P * third * (ra * ra + ra * rb + rb * rb);
      gy[i + 1] = gy[i + 1]! - dv; gy[i] = gy[i]! + dv;
    }
    if (!closedTop) gy[N - 1] = gy[N - 1]! + P * third * (r[N - 1]! ** 2 + r[N - 1]! * r[N - 2]! + r[N - 2]! ** 2); // anula el empuje axial del extremo abierto
    for (let i = 1; i <= n; i++) gr[i] = gr[i]! + kh * (r[i]! - r0[i]!);
    gr[0] = 0;
    if (closedTop) gr[N - 1] = 0;
    for (let i = 0; i < N; i++) {
      vr[i] = 0.8 * vr[i]! - TUNING.step * gr[i]!;
      vy[i] = 0.8 * vy[i]! - TUNING.step * gy[i]!;
      r[i] = i === 0 || (closedTop && i === N - 1) ? 0 : Math.max(0.05, r[i]! + Math.max(-0.3, Math.min(0.3, vr[i]!)));
      y[i] = y[i]! + Math.max(-0.3, Math.min(0.3, vy[i]!));
    }
  }
  let min = Infinity;
  for (let i = 0; i < N; i++) min = Math.min(min, y[i]!);
  const out = rings.map((ring, i) => ({ ...ring, radius: r[i + 1]! * w, y: (y[i + 1]! - min) * w }));
  return { rings: out, bottom: (y[0]! - min) * w, top: closedTop ? (y[N - 1]! - min) * w : undefined };
}

/** Une dos anillos de distinta cantidad de vértices sin huecos (cremallera por ángulo). Los índices de A y B son vértices del mismo malla. */
function zip(tri: number[], A: number[], B: number[]): void {
  const nA = A.length, nB = B.length;
  let i = 0, j = 0;
  while (i < nA || j < nB) {
    const ua = i < nA ? (i + 1) / nA : Infinity;
    const ub = j < nB ? (j + 1) / nB : Infinity;
    const a0 = A[i % nA]!, b0 = B[j % nB]!;
    if (ua <= ub) {
      const a1 = A[(i + 1) % nA]!;
      if (a0 !== a1 && a0 !== b0 && a1 !== b0) tri.push(a0, b0, a1);
      i++;
    } else {
      const b1 = B[(j + 1) % nB]!;
      if (a0 !== b0 && b0 !== b1 && a0 !== b1) tri.push(a0, b0, b1);
      j++;
    }
  }
}

/** Orienta todas las caras hacia afuera comparando cada normal con la dirección desde el centro de su anillo. */
function orient(positions: Float32Array, centers: Float32Array, tri: number[]): number[] {
  let score = 0;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t]! * 3, b = tri[t + 1]! * 3, c = tri[t + 2]! * 3;
    const ux = positions[b]! - positions[a]!, uy = positions[b + 1]! - positions[a + 1]!, uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!, vy = positions[c + 1]! - positions[a + 1]!, vz = positions[c + 2]! - positions[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (positions[a]! + positions[b]! + positions[c]!) / 3 - (centers[a]! + centers[b]! + centers[c]!) / 3;
    const cy = (positions[a + 1]! + positions[b + 1]! + positions[c + 1]!) / 3 - (centers[a + 1]! + centers[b + 1]! + centers[c + 1]!) / 3;
    const cz = (positions[a + 2]! + positions[b + 2]! + positions[c + 2]!) / 3 - (centers[a + 2]! + centers[b + 2]! + centers[c + 2]!) / 3;
    const len = Math.hypot(nx, ny, nz) || 1;
    score += (nx * cx + ny * cy + nz * cz) / len;
  }
  if (score >= 0) return tri;
  const out = tri.slice();
  for (let t = 0; t < out.length; t += 3) { const k = out[t + 1]!; out[t + 1] = out[t + 2]!; out[t + 2] = k; }
  return out;
}

const bumpShape = (f: number): number => Math.sin(Math.PI * f) ** 0.7;

export function buildMesh(
  piece: Piece, defs: ReadonlyMap<string, StitchDef>, gauge: Pick<Gauge, 'stitches' | 'rounds'>,
  palette: ReadonlyMap<string, number>, lod: Lod, stuffing = DEFAULT_STUFFING,
): MeshData {
  return piece.workType === 'rows' ? flatMesh(piece, defs, gauge, palette, lod, stuffing) : roundMesh(piece, defs, gauge, palette, lod, stuffing);
}

function roundMesh(piece: Piece, defs: ReadonlyMap<string, StitchDef>, gauge: Pick<Gauge, 'stitches' | 'rounds'>, palette: ReadonlyMap<string, number>, lod: Lod, stuffing: number): MeshData {
  const raw = profileOf(piece, defs, gauge);
  const { rounds, closed } = raw;
  const { w, a } = stitchSize(gauge);
  const lim = LOD_LIMITS[lod];
  const empty = { min: [0, 0, 0] as [number, number, number], max: [0, 0, 0] as [number, number, number] };
  if (!raw.rings.length) return { positions: new Float32Array(), normals: new Float32Array(), colors: new Float32Array(), faceColors: new Float32Array(), faceRounds: new Uint16Array(), rounds: new Uint16Array(), indices: new Uint32Array(), triangles: 0, rings: [], bounds: empty, flat: false };
  const stuffed = inflate(raw.rings, w, closed, stuffing);
  const rings = stuffed.rings;

  // Presupuesto de triángulos: primero menos vértices por punto, luego menos vueltas.
  let k = PER_STITCH[lod];
  const total = (kk: number, list: RingInfo[]) => list.reduce((m, r) => m + 2 * Math.min(lim.segments * 3, Math.max(6, r.stitches * kk)), 0);
  while (k > 1 && total(k, rings) > lim.triangles) k--;
  const stride = Math.max(1, Math.ceil(total(k, rings) / lim.triangles));
  const used = rings.filter((_, i) => i % stride === 0 || i === rings.length - 1);
  const usedRounds = used.map((r) => rounds.find((x) => x.number === r.roundNumber)!);
  const counts = used.map((r) => (k === 1 ? Math.min(lim.segments, Math.max(8, r.stitches)) : Math.min(lim.segments * 3, Math.max(6, r.stitches * k))));

  const poleBottom = 1;
  const poleTop = closed ? 1 : 0;
  const V = counts.reduce((m, c) => m + c, 0) + poleBottom + poleTop;
  const positions = new Float32Array(V * 3), colors = new Float32Array(V * 3), centers = new Float32Array(V * 3);
  const vr = new Uint16Array(V);
  const frac = new Float32Array(V).fill(NaN), ringNo = new Int32Array(V);
  const rowColor: ((f: number) => [number, number, number])[] = [];
  const depth = (lod === 'low' ? 0 : lod === 'medium' ? 0.1 : 0.16) * w;
  const aspect = piece.workType === 'oval' ? 1.5 : 1;
  let color = piece.startColor;
  const starts: number[] = [];
  let cursor = 1;
  const ringIdx: number[][] = [];

  used.forEach((ring, i) => {
    const e = usedRounds[i]!;
    const flat = flattenRound(e.round, color, 5000);
    color = flat.endColor;
    const rowFallback = rgb(palette.get(color) ?? 0xcccccc);
    rowColor.push((f) => { const L = flat.list.length; const e = L ? flat.list[Math.min(L - 1, Math.floor(f * L))] : undefined; return e ? rgb(palette.get(e.color) ?? 0xcccccc) : rowFallback; });
    const n = counts[i]!;
    const h = a * 0.9;
    starts.push(cursor);
    const idx: number[] = [];
    for (let j = 0; j < n; j++) {
      const ang = (j / n) * Math.PI * 2;
      const stitchPos = k === 1 ? 0.5 : ((j % k) + 0.5) / k;
      const shape = depth ? bumpShape(stitchPos) : 0;
      const rr = ring.radius + depth * shape;
      const stitchNo = k === 1 ? Math.floor((j / n) * ring.stitches) : Math.floor(j / k);
      const li = flat.list.length ? Math.min(flat.list.length - 1, Math.floor((stitchNo / Math.max(1, ring.stitches)) * flat.list.length)) : 0;
      const v = cursor * 3;
      positions[v] = Math.cos(ang) * rr * aspect;
      positions[v + 1] = ring.y + (depth ? 0.12 * h * (Math.abs(2 * stitchPos - 1) - 0.5) : 0);
      positions[v + 2] = Math.sin(ang) * rr;
      centers[v] = 0; centers[v + 1] = ring.y; centers[v + 2] = 0;
      const [cr, cg, cb] = rgb(palette.get(flat.list[li]?.color ?? color) ?? 0xcccccc);
      colors[v] = cr; colors[v + 1] = cg; colors[v + 2] = cb;
      vr[cursor] = ring.roundNumber;
      frac[cursor] = j / n; ringNo[cursor] = i;
      idx.push(cursor);
      cursor++;
    }
    ringIdx.push(idx);
  });
  const first = rgb(palette.get(piece.startColor) ?? 0xcccccc);
  const lastColor = rgb(palette.get(color) ?? 0xcccccc);
  positions[1] = stuffed.bottom; centers[1] = stuffed.bottom; colors.set(first, 0);
  const top = V - 1;
  ringNo[0] = 0;
  if (closed) ringNo[top] = used.length - 1;
  if (closed) {
    positions[top * 3 + 1] = stuffed.top ?? used.at(-1)!.y; centers[top * 3 + 1] = positions[top * 3 + 1]!;
    colors.set(lastColor, top * 3);
  }

  let tri: number[] = [];
  zip(tri, [0], ringIdx[0]!);
  for (let i = 0; i < ringIdx.length - 1; i++) zip(tri, ringIdx[i]!, ringIdx[i + 1]!);
  if (closed) zip(tri, ringIdx.at(-1)!, [top]);
  tri = orient(positions, centers, tri);
  const done = finish(positions, colors, vr, new Uint32Array(tri), rings, false, { frac, ring: ringNo, color: (r, f) => rowColor[r]!(f) });
  done.open = !closed;
  const lastRing = used.at(-1)!;
  const maxRadius = Math.max(...rings.map((x) => x.radius));
  const tapering = rings.length > 2 && lastRing.radius < 0.6 * maxRadius && lastRing.radius < rings.at(-2)!.radius;
  if (closed) done.top = positions[top * 3 + 1]!;
  else if (tapering) done.top = lastRing.y;
  return done;
}

/** Pieza plana: un "tubo aplastado" cuyas dos caras se unen en el contorno y se inflan hacia el centro como un cojín. */
function flatMesh(piece: Piece, defs: ReadonlyMap<string, StitchDef>, gauge: Pick<Gauge, 'stitches' | 'rounds'>, palette: ReadonlyMap<string, number>, lod: Lod, stuffing: number): MeshData {
  const { w, a } = stitchSize(gauge);
  const rounds = expandRounds(piece, defs).filter((r) => r.count.produced > 0);
  const rows = rounds.length;
  const empty = { min: [0, 0, 0] as [number, number, number], max: [0, 0, 0] as [number, number, number] };
  if (!rows) return { positions: new Float32Array(), normals: new Float32Array(), colors: new Float32Array(), faceColors: new Float32Array(), faceRounds: new Uint16Array(), rounds: new Uint16Array(), indices: new Uint32Array(), triangles: 0, rings: [], bounds: empty, flat: true };
  const lim = LOD_LIMITS[lod];
  const hasStuff = piece.rounds.some((r) => r.instructions.some((i) => i.kind === 'action' && i.actionId === 'stuff'));
  const sf = Math.max(0, stuffing) * (hasStuff ? 1 : 0.45);
  const widths = rounds.map((r) => r.count.produced * w);
  const H = rows * a;
  const wMax = Math.max(...widths);
  const tMax = Math.max(0.4 * w, Math.min(4 * w, 0.3 * Math.min(wMax, H))) * sf + 0.25 * w;
  const d0 = Math.max(0.5 * w, Math.min(tMax * 1.1, 0.5 * Math.min(wMax, H)));
  let k = lod === 'low' ? 1 : lod === 'medium' ? 3 : 5;
  const colsOf = (kk: number) => rounds.map((r) => Math.max(2, Math.min(lim.segments * 2, r.count.produced * kk)));
  while (k > 1 && colsOf(k).reduce((m, c) => m + 8 * c, 0) > lim.triangles) k--;
  const cols = colsOf(k);
  const depth = (lod === 'low' ? 0 : lod === 'medium' ? 0.06 : 0.1) * w;

  // Anillos: costura inferior, y por cada hilera un anillo en su centro (relieve) y otro en su límite superior.
  // Así cada franja de triángulos cae dentro de UNA sola hilera y su color no se mezcla con la vecina.
  const ringsSpec: { y: number; W: number; c: number; round: number; flatIdx: number; edgeRing: boolean; center: boolean; seq: number }[] = [];
  ringsSpec.push({ y: 0, W: widths[0]!, c: cols[0]!, round: rounds[0]!.number, flatIdx: 0, edgeRing: true, center: false, seq: 0 });
  rounds.forEach((r, i) => {
    ringsSpec.push({ y: (i + 0.5) * a, W: widths[i]!, c: cols[i]!, round: r.number, flatIdx: i, edgeRing: false, center: true, seq: 2 * i + 1 });
    const last = i === rows - 1;
    const nextW = last ? widths[i]! : (widths[i]! + widths[i + 1]!) / 2;
    const nextC = last ? cols[i]! : Math.max(cols[i]!, cols[i + 1]!);
    ringsSpec.push({ y: (i + 1) * a, W: nextW, c: nextC, round: r.number, flatIdx: i, edgeRing: last, center: false, seq: 2 * i + 2 });
  });

  let color = piece.startColor;
  const rowFlat = rounds.map((r) => { const f = flattenRound(r.round, color, 5000); color = f.endColor; return f; });
  const V = ringsSpec.reduce((m, r) => m + (r.edgeRing ? r.c + 1 : 2 * r.c), 0);
  const positions = new Float32Array(V * 3), colors = new Float32Array(V * 3), centers = new Float32Array(V * 3);
  const vr = new Uint16Array(V);
  const fracAt = new Float32Array(V).fill(NaN), ringNo = new Int32Array(V);
  const ringIdx: number[][] = [];
  let cursor = 0;
  for (const ring of ringsSpec) {
    const flat = rowFlat[ring.flatIdx]!;
    const idx: number[] = [];
    const n = 2 * ring.c;
    for (let m = 0; m < n; m++) {
      if (ring.edgeRing && m > ring.c) { idx.push(idx[2 * ring.c - m]!); continue; }
      const front = m <= ring.c;
      const t = front ? m / ring.c : (m - ring.c) / ring.c; // 0..1 a lo largo de la cara
      const x = front ? -ring.W / 2 + t * ring.W : ring.W / 2 - t * ring.W;
      const dx = Math.min(x + ring.W / 2, ring.W / 2 - x);
      const dy = Math.min(ring.y, H - ring.y);
      const d = dx + dy > 0 ? (2 * dx * dy) / (dx + dy) : 0;
      const q = Math.min(1, d / d0);
      let z = tMax * Math.sqrt(Math.max(0, 1 - (1 - q) ** 2));
      const col = Math.min(ring.c - 1, Math.max(0, Math.floor((front ? t : 1 - t) * ring.c)));
      const frac = ((front ? t * ring.c : (1 - t) * ring.c) % 1);
      const stitchPos = k === 1 ? 0.5 : (col % 1 === 0 ? ((((front ? t : 1 - t) * ring.c) % k) + 0.5) / k : 0.5);
      void frac;
      if (depth && ring.center) z += depth * bumpShape(Math.min(0.999, Math.max(0.001, stitchPos))) * (z > 0.2 * w ? 1 : z / (0.2 * w));
      const sign = front ? 1 : -1;
      const v = cursor * 3;
      positions[v] = x;
      positions[v + 1] = ring.y + (depth && ring.center ? 0.1 * a * (Math.abs(2 * stitchPos - 1) - 0.5) : 0);
      positions[v + 2] = sign * z;
      centers[v] = 0; centers[v + 1] = ring.y; centers[v + 2] = 0;
      const along = rounds[ring.flatIdx]!.round.direction === 'ws' ? 1 - (front ? t : 1 - t) : (front ? t : 1 - t);
      const li = flat.list.length ? Math.min(flat.list.length - 1, Math.floor(along * flat.list.length)) : 0;
      const [cr, cg, cb] = rgb(palette.get(flat.list[li]?.color ?? color) ?? 0xcccccc);
      colors[v] = cr; colors[v + 1] = cg; colors[v + 2] = cb;
      vr[cursor] = ring.round;
      fracAt[cursor] = front ? t : 1 - t; ringNo[cursor] = ring.seq;
      idx.push(cursor);
      cursor++;
    }
    ringIdx.push(idx);
  }
  let tri: number[] = [];
  for (let i = 0; i < ringIdx.length - 1; i++) zip(tri, ringIdx[i]!, ringIdx[i + 1]!);
  tri = orient(positions, centers, tri);
  const rowFallback = rowFlat.map((f) => rgb(palette.get(f.endColor) ?? 0xcccccc));
  const done = finish(positions, colors, vr, new Uint32Array(tri), [], true, {
    frac: fracAt, ring: ringNo,
    color: (seq, f) => {
      const r = Math.min(rows - 1, Math.max(0, (seq - 1) >> 1));
      const fl = rowFlat[r]!.list, L = fl.length;
      // Las hileras tejidas de regreso (revés) se recorren de derecha a izquierda: el punto 1 queda a la derecha.
      const g = rounds[r]!.round.direction === 'ws' ? 1 - f : f;
      const e = L ? fl[Math.min(L - 1, Math.max(0, Math.floor(g * L)))] : undefined;
      return e ? rgb(palette.get(e.color) ?? 0xcccccc) : rowFallback[r]!;
    },
  });
  done.open = false;
  return done;
}

/** Datos para pintar cada triángulo con el color de SU punto: posición dentro de la vuelta y orden de la vuelta. */
interface Painter {
  /** Fracción 0..1 a lo largo de la vuelta (NaN en los polos). */
  frac: Float32Array;
  /** Orden de la vuelta (no el número de vuelta): decide qué fila "pertenece" a cada triángulo. */
  ring: Int32Array;
  /** Color de una celda: fila y fracción. */
  color: (ring: number, f: number) => [number, number, number];
}

function paintFaces(indices: Uint32Array, rounds: Uint16Array, pt: Painter): { faceColors: Float32Array; faceRounds: Uint16Array } {
  const T = indices.length / 3;
  const faceColors = new Float32Array(T * 3), faceRounds = new Uint16Array(T);
  for (let t = 0; t < T; t++) {
    const v = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
    let top = -1, round = 0;
    for (const i of v) top = Math.max(top, pt.ring[i]!);
    const fr: number[] = [];
    for (const i of v) {
      if (pt.ring[i] === top) round = Math.max(round, rounds[i]!);
      const f = pt.frac[i]!;
      if (Number.isFinite(f)) fr.push(f);
    }
    // Un triángulo que cruza la costura (fracciones cerca de 1 y de 0) se mide como si la vuelta continuara.
    if (fr.length && Math.max(...fr) - Math.min(...fr) > 0.6) for (let i = 0; i < fr.length; i++) if (fr[i]! < 0.5) fr[i] = fr[i]! + 1;
    let f = fr.length ? fr.reduce((m, x) => m + x, 0) / fr.length : 0;
    if (f >= 1) f -= 1;
    const [r, g, b] = pt.color(top, f);
    faceColors[t * 3] = r; faceColors[t * 3 + 1] = g; faceColors[t * 3 + 2] = b;
    faceRounds[t] = round;
  }
  return { faceColors, faceRounds };
}

function finish(positions: Float32Array, colors: Float32Array, rounds: Uint16Array, indices: Uint32Array, rings: RingInfo[], flat: boolean, paint: Painter): MeshData {
  const faces = paintFaces(indices, rounds, paint);
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]! * 3, ib = indices[i + 1]! * 3, ic = indices[i + 2]! * 3;
    const ux = positions[ib]! - positions[ia]!, uy = positions[ib + 1]! - positions[ia + 1]!, uz = positions[ib + 2]! - positions[ia + 2]!;
    const vx = positions[ic]! - positions[ia]!, vy = positions[ic + 1]! - positions[ia + 1]!, vz = positions[ic + 2]! - positions[ia + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [ia, ib, ic]) { normals[k]! += nx; normals[k + 1]! += ny; normals[k + 2]! += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
    normals[i] = normals[i]! / l; normals[i + 1] = normals[i + 1]! / l; normals[i + 2] = normals[i + 2]! / l;
  }
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3)
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k]!, positions[i + k]!); max[k] = Math.max(max[k]!, positions[i + k]!); }
  return { positions, normals, colors, ...faces, rounds, indices, triangles: indices.length / 3, rings, bounds: { min, max }, flat };
}

/** Punto de la superficie de una pieza para un anclaje (vuelta, ángulo, desplazamiento) y su normal. */
export function anchorPoint(mesh: MeshData, roundNumber: number, angleDeg: number, offset: number): { p: [number, number, number]; n: [number, number, number] } {
  const ring = mesh.rings.reduce<RingInfo | undefined>((b, r) => (!b || Math.abs(r.roundNumber - roundNumber) < Math.abs(b.roundNumber - roundNumber) ? r : b), undefined);
  if (!ring) {
    const c = mesh.bounds;
    return { p: [(c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, c.max[2]], n: [0, 0, 1] };
  }
  // La última vuelta de una pieza cerrada es la tapa: el punto es el polo y la normal apunta hacia arriba.
  if (mesh.top !== undefined && ring === mesh.rings.at(-1)) return { p: [0, mesh.top, 0], n: [0, 1, 0] };
  const a = (angleDeg * Math.PI) / 180;
  // Normal real de la superficie: perpendicular a la pendiente del perfil (arriba en la tapa, afuera en los lados).
  const i = mesh.rings.indexOf(ring);
  const lo = mesh.rings[Math.max(0, i - 1)]!;
  const hi = mesh.rings[Math.min(mesh.rings.length - 1, i + 1)]!;
  const dr = hi.radius - lo.radius;
  const dy = Math.max(1e-6, hi.y - lo.y);
  const len = Math.hypot(dy, dr) || 1;
  const radial = dy / len;
  const up = (-dr) / len;
  const n: [number, number, number] = [Math.cos(a) * radial, up, Math.sin(a) * radial];
  const nl = Math.hypot(...n) || 1;
  n[0] /= nl; n[1] /= nl; n[2] /= nl;
  const r = ring.radius + offset;
  return { p: [Math.cos(a) * r, ring.y, Math.sin(a) * r], n };
}
