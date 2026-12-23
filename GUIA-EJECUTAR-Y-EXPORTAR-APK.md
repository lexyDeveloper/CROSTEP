# CROSTEP — Cómo ejecutarlo en VS Code y exportarlo a APK

> **Aviso honesto:** el proyecto Android (`android/`), el plugin nativo y el workflow de firma están completos, pero **no pude compilar el APK en el entorno donde se generó el proyecto** (no tenía acceso al SDK de Android ni a Gradle). Todo lo demás (pruebas, build web/PWA, PDF, formato, accesibilidad) sí se ejecutó y está en verde. Si Gradle muestra algún error en tu primera compilación, es el punto esperado de ajuste; abre una incidencia con el mensaje.

## 1. Requisitos (una sola vez)
| Herramienta | Versión | Para qué |
|---|---|---|
| Git | cualquiera | control de versiones |
| **Node.js** | **24 LTS o superior** (Capacitor 9 lo exige) | build y herramientas |
| pnpm | 10.28 (vía `corepack enable`) | gestor de paquetes |
| VS Code | reciente | editor |
| JDK | **21** (Temurin) | Gradle |
| Android Studio | reciente (trae el SDK y el emulador) | SDK Android, firma, emulador |
| Teléfono Android | 8+ con *Depuración por USB* | pruebas reales (recomendado) |

Extensiones de VS Code recomendadas: **Svelte for VS Code**, ESLint, Prettier, Error Lens, Playwright Test, Vitest.

En Android Studio › SDK Manager instala **Android SDK Platform 37** (o la que pida `android/variables.gradle`) y **Build-Tools** correspondiente. Define `ANDROID_HOME` (Windows: `%LOCALAPPDATA%\Android\Sdk`; macOS: `~/Library/Android/sdk`; Linux: `~/Android/Sdk`) y `JAVA_HOME` (carpeta del JDK 21).

## 2. Abrir y ejecutar en VS Code
```bash
unzip CROSTEP-proyecto.zip && cd crostep
code .
corepack enable
pnpm install
pnpm dev            # abre http://localhost:5173 (usa el modo móvil de las DevTools: 360 px)
```
Comandos útiles (terminal integrada de VS Code):
| Comando | Qué hace |
|---|---|
| `pnpm dev` | servidor de desarrollo con recarga |
| `pnpm typecheck` | `svelte-check` estricto |
| `pnpm lint` | ESLint + comprobación de funciones prohibidas |
| `pnpm test` / `pnpm test:coverage` | pruebas unitarias, de propiedades y archivos hostiles |
| `pnpm fuzz` | fuzzing del lector (`FUZZ_RUNS=5000 pnpm fuzz` para más tiempo) |
| `pnpm build` | compila la PWA en `dist/` y genera el service worker |
| `pnpm budgets` | verifica presupuestos de tamaño |
| `pnpm exec playwright install chromium` y `pnpm test:e2e` | pruebas de extremo a extremo |
| `pnpm licenses` / `pnpm sbom` | licencias y SBOM CycloneDX (`dist/sbom.cdx.json`) |

Primer uso: la app pide el **idioma** (es/en/pt/fr) y muestra un **recorrido guiado** (Taller › Ayuda lo repite).

## 3. APK de depuración (para probar)
```bash
pnpm android:build          # = build web + cap sync + gradlew assembleDebug
```
Resultado: `android/app/build/outputs/apk/debug/app-debug.apk`.
- Instalar por USB: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`
- O abrir en Android Studio: `pnpm android:open` y pulsar ▶ (emulador o teléfono).
- Tras cambiar código web: `pnpm android:sync` y vuelve a ejecutar.

## 4. APK de producción firmado
1. **Crea el almacén de claves una vez y respáldalo en dos lugares** (si lo pierdes no podrás actualizar la app):
   ```bash
   keytool -genkeypair -v -keystore crostep.jks -alias crostep -keyalg RSA -keysize 4096 -validity 10000
   ```
2. Crea `android/keystore.properties` (ya está en `.gitignore`, **nunca lo subas**):
   ```properties
   storeFile=/ruta/segura/crostep.jks
   storePassword=...
   keyAlias=crostep
   keyPassword=...
   ```
   (o usa las variables `CROSTEP_KEYSTORE`, `CROSTEP_KEYSTORE_PASSWORD`, `CROSTEP_KEY_ALIAS`, `CROSTEP_KEY_PASSWORD`).
3. Compila:
   ```bash
   pnpm release        # typecheck + lint + tests + sync + presupuestos + assembleRelease + SBOM
   ```
   Salida: `android/app/build/outputs/apk/release/app-release.apk`. Verifica la firma con `apksigner verify --print-certs app-release.apk` y calcula `sha256sum`.
4. Presupuesto: el instalador debe pesar **menos de 25 MB** (documentación 14.1). Revísalo y anótalo en `docs/CUMPLIMIENTO.md`.

## 5. Sin instalar nada: GitHub Actions
Sube el proyecto a un repositorio y agrega estos *secrets* (Settings › Secrets and variables › Actions):
`CROSTEP_KEYSTORE_B64` (el `.jks` en base64: `base64 -w0 crostep.jks`), `CROSTEP_KEYSTORE_PASSWORD`, `CROSTEP_KEY_ALIAS`, `CROSTEP_KEY_PASSWORD`.
- Cada *push* ejecuta `ci.yml` (tipos, lint, pruebas, fuzz, licencias, auditoría, build, presupuestos, e2e, gitleaks, Semgrep, CodeQL).
- Al crear una etiqueta `git tag v1.0.0 && git push --tags`, `release.yml` genera el **APK firmado**, `SHA256SUMS.txt`, el SBOM, una atestación de procedencia y publica la PWA en GitHub Pages.

## 6. Publicar la PWA (opcional)
`dist/` es un sitio estático. En GitHub Pages el workflow lo despliega; en otro hosting basta subir `dist/`. Ver 15 en `docs/10-rendimiento-distribucion.md` para cabeceras HTTP recomendadas (CSP real).

## 7. Qué probar en tu teléfono (lo que yo no pude)
- Abrir un `.crostep` desde el administrador de archivos (filtros de intención) y desde “Compartir”.
- Respaldo en carpeta (`pickFolder`), pantalla segura (`FLAG_SECURE`), botones de volumen en modo Tejiendo, pantalla encendida.
- Guardado de la clave en el Keystore y exportación de identidad sellada.
- Rendimiento 3D en gama baja (Android 8–10, 2–3 GB) y en 360 px.

## 7b. Novedades de esta versión (y cómo probarlas)
- **Vista 3D rellena:** las piezas se "inflan" desde el centro como si tuvieran relleno; se ven por fuera. Con **Posición** puedes acostar la figura, girarla en cualquier eje y restablecerla; con dos dedos giras sobre el eje de la pantalla. Una figura larga y delgada (la serpiente) se acuesta sola al abrirla. El deslizador **Relleno** cambia qué tan inflada se ve (solo es una simulación visual).
- **Proyecto de ejemplo y lecciones:** al abrir la app por primera vez ya está instalada la *Serpiente simple*. En **Taller › Ayuda › Lecciones** cada herramienta tiene un botón "Probar" que abre el ejemplo en el lugar correcto.
- **Felicitaciones y sonidos:** al terminar una vuelta, una pieza o el proyecto en Modo Tejiendo, y al guardar o publicar, aparece una celebración con XP, nivel y racha (todo local, sin cuentas). En **Taller › Ajustes** puedes apagar el sonido, la vibración o las celebraciones, y subir o bajar el volumen.
- **Tus propios sonidos (opcional):** los sonidos por defecto se sintetizan, pero puedes reemplazarlos copiando archivos a `public/sonidos/` con estos nombres exactos: `tap`, `confirm`, `round`, `piece`, `project`, `error`, en formato `.ogg` (recomendado), `.mp3` o `.wav` (se prueba en ese orden). Ejemplo: `public/sonidos/piece.ogg`. Después ejecuta `pnpm android:build`. Mejor que duren menos de 2 segundos.
- **Barras del sistema y botón Atrás:** la app oculta la barra de estado y los botones de navegación (se muestran deslizando desde el borde). El botón **Atrás** del teléfono cierra primero hojas y menús, luego vuelve a la Biblioteca, y ahí pide pulsarlo otra vez para salir. Se apaga en **Taller › Ajustes › Pantalla completa**. *No pude probarlo en un teléfono.*
- **Vueltas plegables:** en **Diseñar › Piezas** la flecha junto al resumen oculta la lista de vueltas registradas para dejar todo el espacio a los puntos; queda una barra con la última vuelta. La preferencia se recuerda.
- **Avisos claros:** bajo el resumen, "1 aviso: toca para ver cuál es" muestra el motivo en palabras (por ejemplo, que la pieza termina sin cerrar).
- **Cambio de color en un toque:** en el editor de vueltas, toca el color y se agrega "Cambiar a …" a la vuelta; ya no hay que repetirlo.
- **Plantillas de PDF con vista previa:** al personalizar una plantilla ves cómo quedará (con datos de muestra) y puedes guardarla en **Mis plantillas**, y editarla desde ahí.
- **Autores:** al importar un `.crostep`, un autor bloqueado por error se desbloquea desde la misma pantalla o desde **Taller › Seguridad**.
- **Color, tapiz y precio** (Taller): armonías y simulación de daltonismo de tu paleta, colores desde una foto, **imagen a tapiz** (crea una pieza de filas con el cambio de color escrito) y precio sugerido de un producto.
- **Ícono y pantalla de carga:** ícono propio (ovillo y gancho sobre índigo, con versión monocroma para Android 13+) y pantalla de carga de 2 segundos con el mismo dibujo. Para verlos en el teléfono hay que **recompilar el APK** (`pnpm android:build`) y reinstalarlo; si el ícono viejo sigue, desinstala la app antes.
- **Color sólido por punto en el 3D:** cada punto se ve de un solo color con cortes limpios (sin manchas ni mezclas). Las hileras de tapiz tejidas de regreso ya no salen en espejo. Prueba: abre un tapiz y mira la vista 3D de frente.
- **Tamaño real en el 3D:** abajo a la izquierda, "Tamaño real aprox. X × Y × Z cm". Se calcula con la tensión de tu muestra (**Diseñar › Ficha**); si no la has medido se supone 20 puntos y 20 vueltas en 10 cm y la app te lo avisa (el triángulo de advertencia). Cada cuadro de la regla mide 1 cm. Por eso tu muñeco no coincidía: faltaba medir la muestra.
- **Atajos del editor:** anillo mágico de N puntos, ritmo "a pb + 1 aum/dism × k" y "completar hasta el total" con el punto que elijas; además el **lado del punto** (ambas hebras, solo trasera o solo delantera) por punto o para toda la vuelta.
- **Modo Tejiendo con ritmo:** muestra el **punto actual** (símbolo, nombre, lado y color) y avanza solo a tu ritmo (manual, muy lento, lento, medio, rápido, avanzado o personalizado). Empieza en pausa: toca ▶ cuando estés lista.
- **Taller:** cada sección explica qué es y cómo usarla; **Imagen a tapiz** tiene su botón y funciona aun sin proyecto abierto. Con "Bordes nítidos" un QR o un logotipo conserva sus cuadritos.
- **PDF:** la gráfica de símbolos ya no sale en blanco con hilo claro y continúa en otra línea si la vuelta es larga; los tapices llevan una cuadrícula de color con letras. Los nombres de accesorios salen traducidos.
- **Progreso:** desde la Biblioteca (nivel, rango, insignias, meta semanal y protectores de racha). La felicitación ya no se cierra sola y su botón se activa tras un instante para evitar toques accidentales.
- **Etiquetas renombradas** para evitar confusiones: *Ensamble* → **Armado** (se confundía con *estambre*), *Datos* → **Ficha**, *puntos de anclaje* → **puntos de costura**.

## 8. Problemas frecuentes
| Síntoma | Solución |
|---|---|
| `cap` dice “requires Node ≥24” | Instala Node 24 (nvm/fnm/volta) |
| “SDK location not found” | Define `ANDROID_HOME` o crea `android/local.properties` con `sdk.dir=...` |
| “No se encontró Java” | Instala JDK 21 y define `JAVA_HOME` |
| Gradle no descarga dependencias | Revisa proxy/red; la primera vez baja ~1 GB |
| Pantalla en blanco en el APK | Ejecuta `pnpm android:sync` tras `pnpm build`; revisa `chrome://inspect` solo en la compilación de depuración |
| Playwright no abre Chromium | `pnpm exec playwright install chromium` |

## 9. Mapa del proyecto
`docs/` (documentación por capítulos, ADR, prototipo, `capturas/`) · `src/` (capas de 3.2) · `tests/` (unit, properties, hostile, fuzz, e2e) · `scripts/` · `android/` · `.github/workflows/`.
Capturas de todas las secciones: `docs/capturas/recorrido/` (y hojas resumen en `docs/capturas/hojas/`).

## 10. Modo claro / oscuro
Por defecto el tema es **Automático** y sigue el del teléfono (si tu Android está en oscuro, la app sale oscura). Para cambiarlo: en la pantalla de bienvenida usa **Tema**, o después en **Taller › Ajustes › Tema** (Automático, Claro, Oscuro, Alto contraste). Se guarda en el dispositivo.
