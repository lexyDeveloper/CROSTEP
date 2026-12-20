/**
 * Set de íconos propio de CROSTEP: trazos simples de pincel sobre una rejilla de 24 × 24.
 * Cada ícono son contornos redondeados (se dibujan dos veces: una pincelada ancha y translúcida debajo y el trazo fino encima).
 * `fill` marca los que llevan relleno. No se usa ningún emoji ni fuente de íconos.
 */
export interface IconDef { d: string[]; fill?: boolean }

export const ICONS = {
  undo: { d: ['M8 6 L4 10 L8 14', 'M4 10 H14 A5 5 0 0 1 14 20 H10'] },
  redo: { d: ['M16 6 L20 10 L16 14', 'M20 10 H10 A5 5 0 0 0 10 20 H14'] },
  close: { d: ['M6 6 L18 18', 'M18 6 L6 18'] },
  trash: { d: ['M5 7 H19', 'M9 7 V4.5 H15 V7', 'M7 7 L8 20 H16 L17 7', 'M10 11 V16', 'M14 11 V16'] },
  eye: { d: ['M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12 Z', 'M12 9.5 A2.5 2.5 0 1 0 12.01 9.5'] },
  grid: { d: ['M4 4 H20 V20 H4 Z', 'M4 12 H20', 'M12 4 V20'] },
  list: { d: ['M4 7 H20', 'M4 12 H20', 'M4 17 H20'] },
  star: { d: ['M12 3.5 L14.6 9 L20.5 9.6 L16 13.6 L17.4 19.5 L12 16.4 L6.6 19.5 L8 13.6 L3.5 9.6 L9.4 9 Z'] },
  starFill: { d: ['M12 3.5 L14.6 9 L20.5 9.6 L16 13.6 L17.4 19.5 L12 16.4 L6.6 19.5 L8 13.6 L3.5 9.6 L9.4 9 Z'], fill: true },
  lock: { d: ['M6 11 H18 V20 H6 Z', 'M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11'] },
  check: { d: ['M4 12.5 L9.5 18 L20 6.5'] },
  up: { d: ['M12 19 V5', 'M6 11 L12 5 L18 11'] },
  down: { d: ['M12 5 V19', 'M6 13 L12 19 L18 13'] },
  prev: { d: ['M15 5 L7 12 L15 19'] },
  next: { d: ['M9 5 L17 12 L9 19'] },
  play: { d: ['M8 5 L19 12 L8 19 Z'], fill: true },
  pause: { d: ['M8 5 V19', 'M16 5 V19'] },
  settings: { d: ['M4 7 H20', 'M4 17 H20', 'M9 7 A2 2 0 1 0 9.01 7', 'M15 17 A2 2 0 1 0 15.01 17'] },
  shapes: { d: ['M12 3 A9 9 0 1 0 12.01 3', 'M12 3 V21'] },
  warn: { d: ['M12 4 L21 19 H3 Z', 'M12 10 V14', 'M12 16.6 V16.7'] },
  center: { d: ['M12 3 V8', 'M12 16 V21', 'M3 12 H8', 'M16 12 H21', 'M12 12 V12.1'] },
  camera: { d: ['M3 8 H7 L9 5 H15 L17 8 H21 V19 H3 Z', 'M12 10.5 A3.5 3.5 0 1 0 12.01 10.5'] },
  palette: { d: ['M12 3 C6 3 3 7 3 11 C3 16 7 19 10 19 C12 19 12 17 11 16 C10 14 12 13 14 13 H17 C20 13 21 11 21 9 C21 6 17 3 12 3 Z', 'M8 9 V9.1', 'M12 7 V7.1', 'M16 9 V9.1'] },
  bear: { d: ['M7 5.5 A2.5 2.5 0 1 0 7.01 5.5', 'M17 5.5 A2.5 2.5 0 1 0 17.01 5.5', 'M12 7 A6.5 6 0 1 0 12.01 7', 'M9.5 12 V12.1', 'M14.5 12 V12.1', 'M11 15.2 H13'] },
  yarn: { d: ['M12 3 A9 9 0 1 0 12.01 3', 'M3.5 9 C9 12 15 12 20.5 9', 'M3.5 15 C9 12 15 12 20.5 15', 'M17 20 C20 20 22 21 22 22'] },
  counter: { d: ['M9.5 4 L7.5 20', 'M16.5 4 L14.5 20', 'M4 9 H20', 'M3.5 15 H19.5'] },
  calc: { d: ['M5 3 H19 V21 H5 Z', 'M8 7 H16', 'M8 12 V12.1', 'M12 12 V12.1', 'M16 12 V12.1', 'M8 16.5 V16.6', 'M12 16.5 V16.6', 'M16 16.5 V16.6'] },
  spool: { d: ['M6 4 H18', 'M6 20 H18', 'M8 4 V20', 'M16 4 V20', 'M8 8 L16 11', 'M8 12.5 L16 15.5'] },
  ruler: { d: ['M3 16 L16 3 L21 8 L8 21 Z', 'M7 12 L9 14', 'M10 9 L12 11', 'M13 6 L15 8'] },
  book: { d: ['M12 6 C9 4 6 4 3 5 V19 C6 18 9 18 12 20 C15 18 18 18 21 19 V5 C18 4 15 4 12 6 Z', 'M12 6 V20'] },
  folder: { d: ['M3 6 H10 L12 8.5 H21 V19 H3 Z'] },
  verify: { d: ['M12 3 L20 6 V12 C20 17 16 20 12 21.5 C8 20 4 17 4 12 V6 Z', 'M8.5 12 L11 14.5 L16 9.5'] },
  user: { d: ['M12 4 A4 4 0 1 0 12.01 4', 'M4 21 C4 16 8 14 12 14 C16 14 20 16 20 21'] },
  help: { d: ['M8.5 8.5 C8.5 4.5 15.5 4.5 15.5 8.5 C15.5 11.5 12 11.5 12 14.5', 'M12 18 V18.1'] },
  info: { d: ['M12 7 V7.1', 'M12 11 V17'] },
  timer: { d: ['M12 6 A8 8 0 1 0 12.01 6', 'M12 10 V14 L15 16', 'M9 2.5 H15'] },
  plus: { d: ['M12 5 V19', 'M5 12 H19'] },
  sparkle: { d: ['M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z'], fill: true },
  flame: { d: ['M12 3 C13 7 18 9 18 14 A6 6 0 0 1 6 14 C6 11 8 10 9 8 C10 10.5 11 10.5 11 9 C11 7 11 5 12 3 Z'], fill: true },
  trophy: { d: ['M7 4 H17 V10 A5 5 0 0 1 7 10 Z', 'M7 6 H4 C4 9 5 10 7 10', 'M17 6 H20 C20 9 19 10 17 10', 'M12 15 V19', 'M8 20 H16'] },
  turnV: { d: ['M12 3 V21', 'M7 8 L12 3 L17 8', 'M7 16 L12 21 L17 16'] },
  turnH: { d: ['M3 12 H21', 'M8 7 L3 12 L8 17', 'M16 7 L21 12 L16 17'] },
  turnR: { d: ['M19 12 A7 7 0 1 1 15 5.7', 'M15 2 L15 6 L19 6'] },
  volume: { d: ['M4 9 H8 L13 5 V19 L8 15 H4 Z', 'M16.5 9 C18 10.5 18 13.5 16.5 15', 'M19 6.5 C22 9.5 22 14.5 19 17.5'] },
  mute: { d: ['M4 9 H8 L13 5 V19 L8 15 H4 Z', 'M17 9 L22 15', 'M22 9 L17 15'] },
} as const satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;
