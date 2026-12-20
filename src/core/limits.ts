/** 7.3: límites globales. Superar uno rechaza el archivo; nunca se recorta. */
export const LIMITS = {
  fileBytes: 50 * 1024 * 1024,
  inflatedBytes: 200 * 1024 * 1024,
  inflateRatio: 100,
  media: 60,
  mediaBytes: 5 * 1024 * 1024,
  mediaTotalBytes: 40 * 1024 * 1024,
  projectStitches: 2_000_000,
  roundStitches: 5_000,
  nesting: 3,
  text: 4_000,
  cborDepth: 12,
  palette: 24,
  pieces: 200,
  materials: 100,
  steps: 200,
  rounds: 2_000,
  anchors: 50,
  instructions: 200,
  quantity: 99,
  repeat: 999,
  count: 999,
  tags: 20,
  joins: 500,
  placements: 1_000,
  customStitches: 100,
  imagePixels: 40_000_000,
  imageSide: 8_000,
  logoBytes: 200 * 1024,
} as const;

export class LimitError extends Error {
  constructor(public readonly limit: keyof typeof LIMITS) {
    super(`limit:${limit}`);
  }
}
