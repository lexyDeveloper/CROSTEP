import { fromTemplate, newPattern, emptyAuthor } from '../../src/core/project.ts';
/** Patrón de prueba: la plantilla de muñeco sin uniones ni anclajes, para probar cada regla por separado. */
export const sample = () => {
  const p = fromTemplate('body', newPattern({ title: 'Osito ñandú', author: emptyAuthor('Lexy') }), (k) => k);
  p.joins = [];
  p.pieces.forEach((x) => (x.anchors = []));
  return p;
};
