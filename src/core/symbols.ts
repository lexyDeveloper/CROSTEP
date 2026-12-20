/** Símbolos propios como trazos (viewBox 28×28): la misma fuente sirve para la interfaz y el PDF. */
const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const oval = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const T = 'M8 5H20M14 5V23';
export const SYMBOLS: Record<string, string> = {
  ring: circle(14, 14, 8),
  chring: circle(14, 14, 8) + circle(14, 14, 4),
  ch: oval(14, 14, 8, 4.5),
  slst: circle(14, 14, 3.5) + circle(14, 14, 1.6),
  sc: 'M14 6V22M6 14H22',
  hdc: T,
  dc: T + 'M10 15L18 12',
  tr: T + 'M10 13L18 10M10 18L18 15',
  dtr: T + 'M10 11L18 8M10 15L18 12M10 19L18 16',
  qtr: T + 'M10 10L18 7M10 13.5L18 10.5M10 17L18 14M10 20.5L18 17.5',
  inc: 'M8 6L14 22L20 6M6 13H13M15 13H22',
  dec: 'M8 22L14 6L20 22M6 14H22',
  invdec: 'M8 22L14 6L20 22M10 25H18',
  inc3: 'M6 6L14 23L22 6M14 23V6',
  shell: 'M6 5H22M14 23L8 5M14 23V5M14 23L20 5M7 13L21 11',
  picot: circle(14, 10, 6) + circle(14, 20, 2.5),
  popcorn: oval(14, 14, 7, 9) + 'M14 5V23M7 14H21',
  cluster: 'M14 23C6 18 6 10 14 5C22 10 22 18 14 23M14 5V23',
  puff: oval(14, 14, 7, 9) + 'M14 5C10 10 10 18 14 23M14 5C18 10 18 18 14 23',
  bobble: oval(14, 14, 7, 9) + circle(14, 14, 3),
  fpdc: 'M8 4H20M14 4V17C14 25 5 25 7 19M10 13L18 10',
  bpdc: 'M8 4H20M14 4V17C14 25 23 25 21 19M10 13L18 10',
  moss: 'M5 9H13M9 5V13M15 19H23M19 15V23',
  linen: 'M5 10H12M16 10H23M8 18H15M19 18H23',
  crab: 'M8 8L20 20M20 8L8 20M5 24H23',
  loop: 'M14 6V16M6 11H22M14 16C6 18 9 26 14 23C19 26 22 18 14 16',
  bullion: 'M10 4V24M18 4V24M10 8L18 11M10 13L18 16M10 18L18 21',
  waffle: 'M5 5H23V23H5zM11 5V23M17 5V23M5 14H23',
  tss: 'M14 5V23M8 16H20',
  custom: 'M14 4L24 14L14 24L4 14z',
};
export const symbolPath = (id: string): string => (Object.hasOwn(SYMBOLS, id) ? SYMBOLS[id]! : SYMBOLS['custom']!);
