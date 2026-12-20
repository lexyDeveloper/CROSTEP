# CROSTEP

Diseñador avanzado de patrones de crochet: registra vueltas con todos los puntos, ve cada pieza en 3D, une piezas, calcula materiales, genera PDF, firma y cifra tus proyectos `.crostep` y prepara paquetes de venta. **Local primero, sin nube, sin suscripciones.**

> Guía paso a paso para ejecutarlo en VS Code y generar el APK: **[GUIA-EJECUTAR-Y-EXPORTAR-APK.md](GUIA-EJECUTAR-Y-EXPORTAR-APK.md)**.
> Estado real frente a la documentación: **[docs/CUMPLIMIENTO.md](docs/CUMPLIMIENTO.md)**.

## Inicio rápido
```bash
corepack enable && pnpm install
pnpm dev            # http://localhost:5173
pnpm test && pnpm build
```

## Capturas
| | | |
|---|---|---|
| ![](docs/capturas/13-idioma-inicio.png) | ![](docs/capturas/03-editor.png) | ![](docs/capturas/04-vista-3d.png) |
| ![](docs/capturas/05-publicar-pdf.png) | ![](docs/capturas/10-modo-tejiendo.png) | ![](docs/capturas/14-tutorial-1-intro.png) |

## Arquitectura (docs/01-arquitectura.md)
`src/core` dominio puro · `src/format` contenedor `.crostep`, imágenes, exportaciones · `src/crypto` Argon2id/AES-GCM/Ed25519 · `src/render3d` Three.js · `src/pdf` pdf-lib + lector TTF propio · `src/services` casos de uso · `src/adapters` IndexedDB, archivos, OAuth, plugin nativo · `src/workers` trabajo pesado · `src/ui` Svelte 5 (4 idiomas).

## Calidad
Pruebas unitarias, de propiedades, banco de archivos hostiles, fuzzing, e2e con Playwright y auditoría de accesibilidad (axe). Presupuestos de tamaño en `pnpm budgets`.

## Desarrollador
| | |
|---|---|
| Desarrollador | Alexis Gabriel Raya Guillén (alias LEXY) |
| Ubicación | Moroleón, Guanajuato, México |
| Formación | Estudiante de Sistemas Computacionales en el ITSUR; bachillerato técnico en Informática (Conalep) |
| Idiomas | Español (nativo) e inglés |
| Contacto | Por definir (docs 19.2) |

## Licencia
GPL-3.0-or-later (ver `LICENSE`). Fuentes: Atkinson Hyperlegible (OFL-1.1). Terceros en Taller › Acerca de.
