# CLAUDE.md — reglas permanentes (documentación, sección 18.2)

1. El proyecto se llama **CROSTEP**; la fuente de verdad es la carpeta `docs`. Ante conflicto manda la documentación y se propone un ADR en `docs/decisiones`.
2. TypeScript estricto; interfaz en Svelte 5 (runas); empaquetado con Vite; app nativa con Capacitor.
3. Capas y reglas de dependencia de `docs/01-arquitectura.md` (3.2): `core` no importa nada del DOM ni de la red; `ui` solo habla con `services`; el trabajo pesado va en `workers`.
4. Prohibido lo listado en 9.3 (HTML crudo, `eval`, `new Function`, etc.); `node scripts/check-forbidden.mjs` lo vigila. Si una tarea lo exige, detenerse y preguntar.
5. Toda entrada externa pasa por `src/format` (o el analizador de `src/core`) con los límites de `src/core/limits.ts` (7.3).
6. Criptografía solo según 8.6 y con las bibliotecas indicadas (Argon2id, AES-256-GCM, Ed25519); no inventar algoritmos ni formatos.
7. Cada cambio incluye pruebas; no se marca terminado sin cumplir 4.9.
8. Respetar los presupuestos de 14.1 (`pnpm budgets`); justificar por escrito cualquier dependencia nueva.
9. Sin servicios de pago, sin telemetría, sin dependencias que requieran cuentas.
10. Todo texto visible va en `src/ui/i18n/*` en los cuatro idiomas (es, en, pt, fr); `tests/unit/i18n.test.ts` lo comprueba.
11. Trabajar por fases (17.1), commits pequeños en formato convencional.
12. Al terminar una tarea, informar qué se hizo, qué se probó y qué quedó pendiente.
13. No guardar claves, tokens ni contraseñas en el repositorio ni en registros.
14. Si algo es ambiguo o depende de una plataforma externa (tiendas, políticas), preguntar o verificar en la fuente oficial.

## Comandos
`pnpm dev` · `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm test:coverage` · `pnpm fuzz` · `pnpm build` · `pnpm budgets` · `pnpm test:e2e` · `pnpm licenses` · `pnpm sbom`
