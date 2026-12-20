/** Secciones 12.11 y 13: calculadoras y conversores (puros, sin red). */
import { stitchSize, distribute } from './shapes.ts';

export const round2 = (n: number): number => Math.round(n * 100) / 100;
const safe = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** H09 */
export function distributionPlan(from: number, to: number) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1 || from > 999 || to > 999) return null;
  if (to > from * 2 || to * 2 < from) return null;
  return distribute(from, to);
}
/** H10: escalar un patrón. */
export const scaleCount = (count: number, factor: number, base = 6): number =>
  Math.max(base, Math.round((count * safe(factor)) / base) * base);
/** H12 */
export const skeins = (meters: number, perSkein: number, margin = 0.1): number =>
  safe(perSkein) ? Math.ceil((safe(meters) * (1 + margin)) / perSkein) : 0;
/** H13: cadenas para un ancho dado. */
export const chainLength = (widthCm: number, stitchesPer10: number, turn = 1): number =>
  Math.round(safe(widthCm) * (safe(stitchesPer10) / 10)) + turn;
/** H15 */
export const cmToIn = (cm: number): number => round2(cm / 2.54);
export const inToCm = (i: number): number => round2(i * 2.54);
export const gToOz = (g: number): number => round2(g / 28.349523);
export const ozToG = (o: number): number => round2(o * 28.349523);
export const HOOKS: readonly [mm: number, us: string, uk: string][] = [
  [2.0, '-', '14'], [2.25, 'B-1', '13'], [2.5, '-', '12'], [2.75, 'C-2', '-'], [3.0, '-', '11'], [3.25, 'D-3', '10'],
  [3.5, 'E-4', '9'], [3.75, 'F-5', '-'], [4.0, 'G-6', '8'], [4.5, '7', '7'], [5.0, 'H-8', '6'], [5.5, 'I-9', '5'],
  [6.0, 'J-10', '4'], [6.5, 'K-10½', '3'], [8.0, 'L-11', '0'], [9.0, 'M-13', '00'], [10.0, 'N-15', '000'],
];
/** H16: gramos de relleno a partir de un volumen en mm (elipsoide) y densidad aparente 0.03 g/cm³. */
export const stuffingGrams = (widthMm: number, heightMm: number): number =>
  Math.ceil(((Math.PI / 6) * (safe(widthMm) / 10) ** 2 * (safe(heightMm) / 10)) * 0.08);
/** H17: guía de grosores (categorías 0 a 7). */
export const YARN_WEIGHTS: readonly { id: number; es: string; en: string; hook: string; per10: string }[] = [
  { id: 0, es: 'Encaje', en: 'Lace', hook: '1.5–2.25', per10: '32–42' },
  { id: 1, es: 'Superfino', en: 'Super fine', hook: '2.25–3.5', per10: '21–32' },
  { id: 2, es: 'Fino', en: 'Fine', hook: '3.5–4.5', per10: '16–20' },
  { id: 3, es: 'Ligero (DK)', en: 'Light', hook: '4.5–5.5', per10: '12–17' },
  { id: 4, es: 'Medio', en: 'Medium', hook: '5.5–6.5', per10: '11–14' },
  { id: 5, es: 'Grueso', en: 'Bulky', hook: '6.5–9', per10: '8–11' },
  { id: 6, es: 'Súper grueso', en: 'Super bulky', hook: '9–15', per10: '7–9' },
  { id: 7, es: 'Jumbo', en: 'Jumbo', hook: '15+', per10: '≤6' },
];

/** 12.11 y H27. */
export interface PriceInput {
  designHours: number;
  testHours: number;
  hourlyRate: number;
  expectedSales: number;
  feePercent: number;
  feeFixed: number;
  taxPercent: number;
  discountPercent: number;
}
export function patternPrice(i: PriceInput) {
  const cost = (safe(i.designHours) + safe(i.testHours)) * safe(i.hourlyRate);
  const sales = Math.max(1, Math.round(safe(i.expectedSales)));
  const keep = 1 - (safe(i.feePercent) + safe(i.taxPercent)) / 100;
  const discount = 1 - safe(i.discountPercent) / 100;
  if (keep <= 0 || discount <= 0) return null;
  const price = round2((cost / sales + safe(i.feeFixed)) / keep / discount);
  const net = round2(price * discount * keep - safe(i.feeFixed));
  return { price, net, breakEven: net > 0 ? Math.ceil(round2(cost / net)) : 0 };
}
/** H28: precio de un producto terminado. */
export const productPrice = (yarnCost: number, stuffingCost: number, hours: number, rate: number, marginPercent: number): number =>
  round2((safe(yarnCost) + safe(stuffingCost) + safe(hours) * safe(rate)) * (1 + safe(marginPercent) / 100));

/** H21: armonías de color a partir de un RGB. */
export function harmonies(rgb: number) {
  const [h, s, l] = toHsl(rgb);
  const at = (d: number) => fromHsl((h + d) % 360, s, l);
  return { complementary: [at(180)], analogous: [at(330), at(30)], triad: [at(120), at(240)] };
}
export function toHsl(rgb: number): [number, number, number] {
  const r = ((rgb >> 16) & 255) / 255, g = ((rgb >> 8) & 255) / 255, b = (rgb & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function fromHsl(h: number, s: number, l: number): number {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const v = (n: number) => Math.round((n + m) * 255);
  return (v(r) << 16) | (v(g) << 8) | v(b);
}
/** H22: simulación de daltonismo (matrices de Machado, severidad 1). */
export const CVD = {
  protanopia: [0.152, 1.053, -0.205, 0.115, 0.786, 0.099, -0.004, -0.048, 1.052],
  deuteranopia: [0.367, 0.861, -0.228, 0.28, 0.673, 0.047, -0.012, 0.043, 0.969],
  tritanopia: [1.256, -0.077, -0.179, -0.078, 0.931, 0.148, 0.005, 0.691, 0.304],
} as const;
export function simulateCvd(rgb: number, kind: keyof typeof CVD): number {
  const lin = [16, 8, 0].map((s) => (((rgb >> s) & 255) / 255) ** 2.2);
  const m = CVD[kind];
  const out = [0, 1, 2].map((i) => Math.min(1, Math.max(0, m[i * 3]! * lin[0]! + m[i * 3 + 1]! * lin[1]! + m[i * 3 + 2]! * lin[2]!)));
  const [r, g, b] = out.map((v) => Math.round(v ** (1 / 2.2) * 255));
  return (r! << 16) | (g! << 8) | b!;
}
export const colorDistance = (a: number, b: number): number =>
  Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));

/** H20 y H23: cuantiza píxeles RGBA a `k` colores (k-means determinista). */
export function quantize(rgba: ArrayLike<number>, k: number): { palette: number[]; index: number[] } {
  const px: number[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) px.push((rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!);
  if (!px.length) return { palette: [], index: [] };
  const uniq = [...new Set(px)];
  const centers = [uniq[0]!];
  while (centers.length < Math.min(k, uniq.length)) {
    let far = uniq[0]!, best = -1;
    for (const c of uniq) {
      const d = Math.min(...centers.map((x) => colorDistance(c, x)));
      if (d > best) [far, best] = [c, d];
    }
    centers.push(far);
  }
  const index = new Array<number>(px.length).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    const sum = centers.map(() => [0, 0, 0, 0]);
    px.forEach((c, i) => {
      let bi = 0, bd = Infinity;
      centers.forEach((x, j) => {
        const d = colorDistance(c, x);
        if (d < bd) [bi, bd] = [j, d];
      });
      index[i] = bi;
      const s = sum[bi]!;
      s[0]! += (c >> 16) & 255; s[1]! += (c >> 8) & 255; s[2]! += c & 255; s[3]!++;
    });
    sum.forEach((s, j) => {
      if (s[3]) centers[j] = (Math.round(s[0]! / s[3]) << 16) | (Math.round(s[1]! / s[3]) << 8) | Math.round(s[2]! / s[3]);
    });
  }
  return { palette: centers, index };
}
export { stitchSize };
