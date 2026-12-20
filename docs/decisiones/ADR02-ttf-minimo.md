# ADR 02 — Lector TrueType mínimo en lugar de @pdf-lib/fontkit

**Estado:** aceptada · **Contexto:** presupuesto del motor PDF (< 350 KB gzip, doc. 17).

- `@pdf-lib/fontkit` pesa ~1,2 MB sin comprimir y con él el worker de PDF salía en ~511 KB gzip (presupuesto: 350 KB).
- Solo incrustamos tres fuentes propias (Atkinson Hyperlegible Regular/Bold/Italic), ya reducidas a subconjuntos Latin con contornos TrueType.
- `src/pdf/ttf.ts` implementa solo lo que `pdf-lib` necesita de fontkit (cmap 4/12, hmtx, head, hhea, post, OS/2, name) y las incrusta completas (~21 KB cada una).
- **Coste aceptado:** sin kerning ni ligaduras y sin subconjunto por documento (+~40 KB por PDF). Si algún día se admiten fuentes del usuario habrá que volver a fontkit cargado bajo demanda.
- **Seguridad:** el parser valida rangos y rechaza CFF/colecciones; está cubierto por pruebas hostiles (`tests/unit/pdf.test.ts`, `tests/hostile`).
