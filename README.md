<div align="center">

<img src="public/icon-512.png" alt="Logotipo de CROSTEP" width="120">

# CROSTEP

**Diseña, registra y comparte patrones de crochet. En tu teléfono, sin cuentas y sin nube.**

[![Licencia: GPL v3+](https://img.shields.io/badge/licencia-GPL--3.0--or--later-blue.svg)](LICENSE)
[![Versión](https://img.shields.io/badge/versi%C3%B3n-1.0.0--beta-orange.svg)](https://github.com/lexyDeveloper/CROSTEP/releases)
[![Estado](https://img.shields.io/badge/estado-beta-yellow.svg)](docs/CUMPLIMIENTO.md)
[![CI](https://github.com/lexyDeveloper/CROSTEP/actions/workflows/ci.yml/badge.svg)](https://github.com/lexyDeveloper/CROSTEP/actions/workflows/ci.yml)
[![Último release](https://img.shields.io/github/v/release/lexyDeveloper/CROSTEP?include_prereleases&label=release)](https://github.com/lexyDeveloper/CROSTEP/releases)
[![Issues](https://img.shields.io/github/issues/lexyDeveloper/CROSTEP)](https://github.com/lexyDeveloper/CROSTEP/issues)
[![Último commit](https://img.shields.io/github/last-commit/lexyDeveloper/CROSTEP)](https://github.com/lexyDeveloper/CROSTEP/commits/main)

![Android 8+](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-9-119EFF?logo=capacitor&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs&logoColor=white)
![Idiomas](https://img.shields.io/badge/idiomas-es%20%C2%B7%20en%20%C2%B7%20pt%20%C2%B7%20fr-informational)
![Local primero](https://img.shields.io/badge/datos-solo%20en%20tu%20dispositivo-success)
![Sin telemetría](https://img.shields.io/badge/telemetr%C3%ADa-ninguna-success)

[Descargar APK de prueba](https://github.com/lexyDeveloper/CROSTEP/releases) ·
[Guía para ejecutarlo y generar el APK](GUIA-EJECUTAR-Y-EXPORTAR-APK.md) ·
[Estado real del proyecto](docs/CUMPLIMIENTO.md) ·
[Reportar un error](https://github.com/lexyDeveloper/CROSTEP/issues/new/choose)

</div>

---

## ¿Qué es CROSTEP?

Escribir un patrón de crochet suele significar notas sueltas, hojas a mano y PDFs difíciles de seguir. **CROSTEP simplifica el registro y el compartido de patrones**: anotas cada vuelta con sus puntos, ves la pieza terminada en 3D, calculas los materiales y exportas un PDF listo para compartir o vender. Después, teje con el **Modo Tejiendo**, que te lleva punto por punto.

Todo se guarda **en tu dispositivo**. No hay cuentas, anuncios, suscripciones ni telemetría.

> **Estado:** beta. Funciona de principio a fin, pero faltan funciones y hay cosas por probar en más teléfonos. Lo hecho y lo pendiente está en [docs/CUMPLIMIENTO.md](docs/CUMPLIMIENTO.md), sin maquillaje.

## Capturas

<table>
  <tr>
    <td align="center"><img src="docs/capturas/01-bienvenida.png" width="200"><br><sub><b>Elige tu idioma</b><br>y empieza</sub></td>
    <td align="center"><img src="docs/capturas/02-biblioteca-con-ejemplo.png" width="200"><br><sub><b>Biblioteca</b><br>con un patrón de ejemplo</sub></td>
    <td align="center"><img src="docs/capturas/03-editor.png" width="200"><br><sub><b>Editor de vueltas</b><br>con atajos y sugerencias</sub></td>
    <td align="center"><img src="docs/capturas/04-vista-3d.png" width="200"><br><sub><b>Vista 3D</b><br>con tamaño real aproximado</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/capturas/05-publicar-pdf.png" width="200"><br><sub><b>PDF</b><br>con revisión previa</sub></td>
    <td align="center"><img src="docs/capturas/06-editor-paginas.png" width="200"><br><sub><b>Editor de páginas</b><br>plantillas propias</sub></td>
    <td align="center"><img src="docs/capturas/09-taller.png" width="200"><br><sub><b>Taller</b><br>herramientas del tejedor</sub></td>
    <td align="center"><img src="docs/capturas/10-modo-tejiendo.png" width="200"><br><sub><b>Modo Tejiendo</b><br>punto por punto</sub></td>
  </tr>
</table>

<details>
<summary><b>Ver más capturas</b></summary>
<br>

<table>
  <tr>
    <td align="center"><img src="docs/capturas/recorrido/tapiz-qr-3d.png" width="200"><br><sub><b>Tapiz desde una imagen</b><br>un QR en 3D, color por punto</sub></td>
    <td align="center"><img src="docs/capturas/recorrido/atajos-completar-lado.png" width="200"><br><sub><b>Atajos del editor</b><br>completar vuelta y lado del punto</sub></td>
    <td align="center"><img src="docs/capturas/recorrido/tejiendo-punto-actual-2.png" width="200"><br><sub><b>Punto actual</b><br>avance a tu ritmo</sub></td>
    <td align="center"><img src="docs/capturas/recorrido/muneco-3d.png" width="200"><br><sub><b>Figura multicolor</b><br>muñeco de nieve en 3D</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/capturas/recorrido/progreso.png" width="200"><br><sub><b>Tu progreso</b><br>niveles, racha e insignias</sub></td>
    <td align="center"><img src="docs/capturas/recorrido/felicitacion-pieza.png" width="200"><br><sub><b>Celebración</b><br>al terminar una pieza</sub></td>
    <td align="center"><img src="docs/capturas/07-publicar-archivo.png" width="200"><br><sub><b>Archivo .crostep</b><br>firma y cifrado</sub></td>
    <td align="center"><img src="docs/capturas/08-publicar-venta.png" width="200"><br><sub><b>Paquete de venta</b><br>listo para publicar</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/capturas/11-calculadoras.png" width="200"><br><sub><b>Calculadoras</b><br>aumentos, hilo y más</sub></td>
    <td align="center"><img src="docs/capturas/14-tutorial-1-intro.png" width="200"><br><sub><b>Tutorial</b><br>recorrido en el primer uso</sub></td>
    <td align="center"><img src="docs/capturas/recorrido/pantalla-de-carga.png" width="200"><br><sub><b>Pantalla de carga</b></sub></td>
    <td align="center"><img src="docs/capturas/12-acerca-de.png" width="200"><br><sub><b>Acerca de</b><br>créditos y licencias</sub></td>
  </tr>
</table>

</details>

## Qué puedes hacer

### Diseñar
- **Registrar vueltas** con todos los puntos: punto bajo, medio alto, alto, aumentos, disminuciones y más, con símbolos y texto.
- **Atajos**: anillo mágico de N puntos, ritmos como *(3 pb, 1 aum) × 6* y *completar hasta el total* si faltaron puntos.
- **Lado del punto**: normal, solo hebra trasera o solo hebra delantera, por punto o para toda la vuelta.
- **Patrones dentro de patrones**: grupos, repeticiones y plantillas de forma (esfera, cilindro, cono y otras).
- **Piezas, color y armado**: varias piezas por proyecto, cambios de color, accesorios (ojos, relleno) y orden de armado.
- **Materiales**: hilo, ganchos y cantidades calculadas a partir de tu patrón.

### Verlo
- **Vista 3D inflada**, con relleno, que gira en todas las direcciones y muestra **cada punto con su color**.
- **Tamaño real aproximado** (alto × ancho × fondo) a partir de la tensión de tu muestra.
- **Tapiz desde una imagen**: convierte un logotipo, un dibujo o un código QR en un patrón de color.

### Publicar
- **PDF** con editor de páginas, plantillas propias y revisión previa de lo que falta.
- **Archivo `.crostep`**: contenedor propio, con firma de autor (Ed25519) y cifrado opcional (Argon2id + AES-GCM).
- **Paquete de venta**: ficha, imágenes y archivos listos para publicar.

### Tejer
- **Modo Tejiendo**: muestra el punto que toca, avanza a tu ritmo (manual o automático) y recuerda dónde te quedaste en cada pieza.
- **Progreso**: XP, niveles, racha, insignias y una meta semanal. Son solo motivación y no cambian tus patrones.

### Taller
Contadores, calculadoras (aumentos y disminuciones, hilo, cadena base y conversor de terminología), inventario de hilos, muestras, catálogo de puntos, plantillas y verificador de patrones.

## Instalación

### En tu teléfono (APK de prueba)
1. Descarga el `.apk` de la página de [Releases](https://github.com/lexyDeveloper/CROSTEP/releases).
2. Ábrelo en tu Android (8.0 o superior) y permite instalar apps de origen desconocido si te lo pide.
3. Android puede avisar que la app no está verificada. Es normal: es un APK de prueba que no viene de la tienda.

### Para desarrolladores
Requisitos: Node 24 o superior y `pnpm` (`corepack enable`).

```bash
git clone https://github.com/lexyDeveloper/CROSTEP.git
cd CROSTEP
corepack enable
pnpm install
pnpm dev            # http://localhost:5173
```

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm test` | Pruebas unitarias y de propiedades |
| `pnpm build` | Compilación de producción en `dist/` |
| `pnpm budgets` | Verifica los presupuestos de tamaño |
| `pnpm android:build` | Compila y genera el APK de depuración |

Para generar el APK necesitas el JDK 21 (con compilador, no solo el JRE) y el SDK de Android. Todo está explicado paso a paso en **[GUIA-EJECUTAR-Y-EXPORTAR-APK.md](GUIA-EJECUTAR-Y-EXPORTAR-APK.md)**.

## Arquitectura

La app está dividida en capas, y cada capa solo puede hablar con la de abajo:

| Carpeta | Responsabilidad |
| --- | --- |
| `src/core` | Dominio puro: puntos, vueltas, conteos, validación. Sin DOM ni red |
| `src/format` | Contenedor `.crostep`, imágenes y exportaciones |
| `src/crypto` | Argon2id, AES-GCM y firmas Ed25519 |
| `src/render3d` | Mallas infladas y visor Three.js |
| `src/pdf` | Generación de PDF con pdf-lib y un lector TTF propio |
| `src/services` | Casos de uso que usa la interfaz |
| `src/adapters` | IndexedDB, archivos, plugin nativo de Android |
| `src/workers` | Trabajo pesado (3D, PDF, formato) fuera del hilo principal |
| `src/ui` | Interfaz en Svelte 5, en 4 idiomas |

Más detalle en [docs/01-arquitectura.md](docs/01-arquitectura.md). Las decisiones importantes están en [docs/decisiones](docs/decisiones).

## Calidad y seguridad

- **154 pruebas unitarias** y de propiedades, banco de archivos hostiles y fuzzing del formato.
- **25 pruebas de extremo a extremo** con Playwright en pantalla de teléfono, con auditoría de accesibilidad (axe).
- **TypeScript estricto**, ESLint sin avisos y una verificación que prohíbe `eval`, HTML crudo y otras prácticas riesgosas.
- **Presupuestos de tamaño** controlados con `pnpm budgets` (por ejemplo, 181 KB de JS inicial sobre un límite de 200 KB).
- **CSP estricta** y *Trusted Types*. Sin telemetría, sin cuentas y sin servidores propios.
- Política de seguridad en [SECURITY.md](SECURITY.md) y de privacidad en [PRIVACIDAD.md](PRIVACIDAD.md).

## Qué falta

El proyecto avanza por etapas. Estas son las piezas más importantes que aún no están:

- Olanes sobre hebras libres y relieve de la hebra trasera/delantera dibujado en el 3D (hoy el lado se registra y se cuenta, pero no se dibuja).
- Unir piezas sin cerrar y ver el 3D en vivo dentro de la unión.
- Galería de accesorios con imágenes y un registro de tapiz más corto.
- Importar patrones en papel por OCR, firma PAdES de PDF y técnicas como C2C, filet y tunecino.
- Más pruebas en teléfonos reales de distintas gamas.

La lista completa, con su justificación, está en [docs/CUMPLIMIENTO.md](docs/CUMPLIMIENTO.md).

## Documentación

| Documento | Contenido |
| --- | --- |
| [00-vision](docs/00-vision.md) | Qué problema resuelve y para quién |
| [01-arquitectura](docs/01-arquitectura.md) | Capas y reglas de dependencia |
| [03-dominio](docs/03-dominio.md) | Puntos, vueltas, piezas y conteos |
| [04-formato](docs/04-formato.md) | El archivo `.crostep` |
| [05-seguridad](docs/05-seguridad.md) | Cifrado, firmas y amenazas |
| [06-3d](docs/06-3d.md) | Cómo se genera el modelo 3D |
| [07-pdf](docs/07-pdf.md) | Cómo se genera el PDF |
| [12-hoja-de-ruta](docs/12-hoja-de-ruta.md) | Lo que viene |

## Contribuir

Las ideas y los reportes son bienvenidos. Abre un [issue](https://github.com/lexyDeveloper/CROSTEP/issues/new/choose) para reportar un error o proponer una mejora. Si quieres programar algo, lee antes [CLAUDE.md](CLAUDE.md), que explica las reglas del proyecto (capas, estilo y pruebas).

## Desarrollador

| | |
| --- | --- |
| **Desarrollador** | Alexis Raya (alias LEXY) · [@lexyDeveloper](https://github.com/lexyDeveloper) |
| **Ubicación** | México |
| **Formación** | Estudiante de Sistemas Computacionales en el ITSUR |

## Licencia

[GPL-3.0-or-later](LICENSE). Fuente tipográfica: Atkinson Hyperlegible (OFL-1.1). Las demás dependencias y sus licencias están en Taller › Acerca de.
