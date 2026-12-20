import type { Pattern } from '../core/types.ts';

/** Datos mínimos para editar plantillas sin proyecto abierto (solo se usan para armar el diseño inicial). */
export const SAMPLE_PATTERN = {
  pieces: [], palette: [{ id: 'sample', alias: 'A', color: 0x4a3aa8 }], placements: [], joins: [], media: [], title: '',
} as unknown as Pattern;
