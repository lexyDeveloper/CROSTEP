/** Constantes de página sin dependencias pesadas: las usan la interfaz y el motor. */
export const PAGE_SIZES = {
  A4: [595.28, 841.89], letter: [612, 792], A5: [419.53, 595.28], 'half-letter': [396, 612],
} as const;
export const MM = 72 / 25.4;
export type ColorMode = 'color' | 'gray' | 'ink';
