# Matriz de cumplimiento (honesta)

Estado frente a las listas finales de la documentación. Leyenda: ✅ hecho y verificado aquí · 🟡 hecho pero sin poder verificarlo en este entorno · ⏳ pendiente / requiere acción humana.

## 19.4 Requisitos originales
| Requisito | Sección | Estado | Dónde / evidencia |
|---|---|---|---|
| Registro cómodo desde el teléfono, todos los puntos | 5, 6 | ✅ | Editor de vueltas (`PiecesTab`), modo texto, catálogo con 4 terminologías; capturas 03 |
| Registro de todas las piezas | 6.2, 7 | ✅ | Piezas, plantillas, uniones; `tests/unit/core.test.ts` |
| Simulación visual y unión de piezas | 10, 6.8 | ✅ | `src/render3d`, captura 04, `tests/e2e/view3d.spec.ts` |
| Botones, ojos de seguridad, accesorios | 6.7, 6.8 | ✅ | Anclajes y accesorios; aviso infantil en preflight |
| Materiales, texturas y patrones | 6.7, 10.4 | ✅ | `core/materials.ts`, texturas de punto en LOD alto |
| Ligero y optimizado | 14 | 🟡 | JS inicial 148 KB gz (<200), visor 134 (<250), worker PDF 192 (<350). El APK ≤25 MB no se pudo medir (sin SDK) |
| Exportar e importar todo | 8, 14.4 | ✅ | `.crostep`, plantillas, biblioteca, identidad, CSV/TXT/JSON |
| Comercialización, sesión en tiendas, opción gratuita | 12 | 🟡 | Modos gratis/pago/donación, paquete de venta, calculadora, registro de ventas. Conector Etsy: flujo OAuth PKCE implementado y conector de demostración probado; **no** se probó contra la API real |
| Formato propio cifrado y seguro | 8, 9 | ✅ | Argon2id + AES-256-GCM + Ed25519; banco hostil + fuzz |
| PDF desde cero o con plantillas | 11 | ✅ | 3 plantillas, editor de páginas, bloques, marca; captura 05–06 |
| Autor, paleta, herramientas, listón, adhesivos y silicón en PDF | 11.2 | ✅ | Bloques `cover/spec/palette/materials`; verificado con `pdftotext` |
| Entorno 3D con rotar, escalar, cambiar hilo/color | 10.5, 10.6 | ✅ | Controles táctiles y de botones |
| Ideas y herramientas adicionales | 13 | 🟡 | Taller: contadores, calculadoras, inventario, catálogo, plantillas, muestras, verificador, modo Tejiendo y, nuevo, **Color, tapiz y precio** (armonías, daltonismo, colores desde foto, imagen a tapiz, precio). No se implementó cada una de las 34 propuestas; ver límites |
| Vista 3D rellena, por fuera y girable en todos los ejes | 10 | ✅ | Membrana inflada con volumen objetivo, orientación consistente, pose recordada; pruebas de volumen positivo, redondez de la esfera y grosor de piezas planas; captura `3d-serpiente-acostada` |
| Proyecto de ejemplo + lecciones | 5, 13 | ✅ | *Serpiente simple* instalada al primer uso; 9 lecciones en 4 idiomas |
| Felicitaciones, XP, racha y sonidos | 13 | ✅ | Celebración modal, sonidos sintetizados con reemplazo opcional; haptics. **Sin probar en teléfono** |
| Íconos propios (sin emojis) | 5 | ✅ | ~45 íconos de trazo de pincel en `src/ui/icons`; los ☐ del PDF se mantienen a propósito |
| Vista previa de plantilla PDF y Mis plantillas | 11 | ✅ | Representación con datos de muestra (no es el PDF real); guardar y editar desde Mis plantillas |
| Mejorar entorno y pestañas | 5 | ✅ | 5 pestañas, tutorial guiado, 4 idiomas desde el inicio |
| Nombre y datos del desarrollador | 1.7, 19.3 | ✅ | Taller › Acerca de (captura 12), README |
| Herramientas y entorno recomendados | 3, 4 | ✅ | TS estricto, Svelte, Vite, Capacitor, Vitest, Playwright |
| Orientación para usar la documentación con Claude | 18 | ✅ | `CLAUDE.md`, docs divididos por capítulos |
| Sin costos de suscripción, publicación ni nube | 14.4, 15 | ✅ | Sin servicios de pago; CI en GitHub gratis |
| Protección contra archivos con ataques inyectados | 8.10, 9.2, 16.4 | ✅ | `tests/hostile`, `tests/fuzz`, sanitizado de imágenes, CSV anti-fórmulas |

## 9.12 Seguridad antes de cada versión
| Punto | Estado | Nota |
|---|---|---|
| Pruebas unitarias, de propiedades y banco hostil en verde | ✅ | `pnpm test` (118) |
| Fuzzing del lector sin fallos | ✅ | `pnpm fuzz` en el tiempo acordado local; ampliar en CI |
| Escaneos de dependencias, estático y secretos | 🟡 | `pnpm audit`, Semgrep, CodeQL y gitleaks están en `ci.yml`; **no se ejecutaron aquí** (se ejecutan al subir a GitHub) |
| Manifiesto de Android: permisos, exportaciones, copias | ✅ | Solo INTERNET, `allowBackup=false`, sin cleartext (revisado por lectura; no compilado) |
| CSP validada en la compilación final | ✅ | Inyectada en build; e2e sin errores de consola con la CSP activa |
| Sin funciones prohibidas | ✅ | `scripts/check-forbidden.mjs` |
| Verificación manual de importación (firma válida/alterada, contraseña errónea, truncado) | ✅ | Cubierto por pruebas automáticas; repetir a mano en dispositivo |

## 12.10 Antes de publicar un patrón
Cada punto está en el *preflight* del PDF y de venta (`pdf/preflight.ts`, `services/sale.ts`): errores de validación, conteo, autor/licencia/versión, paleta, materiales, terminología, texto alternativo de imágenes y aviso infantil. ✅

## 4.9 Definición de terminado
Criterios de aceptación ✅ · pruebas y CI ✅ (CI sin ejecutar aún en GitHub) · validación y límites ✅ · sin conexión ✅ (PWA con service worker) · una mano/texto grande/lector de pantalla ✅ (axe sin infracciones WCAG 2.1 AA en las pantallas auditadas) · presupuesto ✅ salvo APK 🟡 · textos en todos los idiomas ✅ (`i18n.test.ts`) · documentado ✅.

## 16.7 Criterios de calidad para publicar
Pruebas automáticas 100 % en verde ✅ · fallos conocidos de gravedad alta: 0 conocidos ✅ · lista 9.12 completa 🟡 (ver arriba).

## Límites conocidos (no ocultos)
- **Pendiente de la lista del 20 de diciembre:** unir piezas sin cerrar y vista 3D en vivo dentro de la unión (5 y 6), galería de accesorios con imágenes (9), **olanes sobre hebras libres** y el relieve de la hebra trasera/delantera en el 3D (el lado del punto ya se registra, se escribe y se cuenta, pero el 3D aún no dibuja la cresta), símbolo de lado en la gráfica del PDF, y el registro de tapiz más corto (solo punto y color).
- **Herramientas de las versiones 1.5 y 2.0 solo en parte:** sí están color/daltonismo/foto, imagen a tapiz y precio; **no** están importación por OCR de patrones en papel, firma PAdES de PDF, catálogo comunitario, técnicas C2C/filet/tunecino, ni el catálogo animado de puntos. Etsy real sigue sin probarse.
- **Sin verificar en un teléfono:** modo pantalla completa, botón Atrás nativo, vibración, el selector de archivos de Android, el audio y el rendimiento del 3D. El código de `MainActivity.java` se revisó solo por sintaxis.
- El relleno del 3D es una simulación visual; no equivale al peso real de relleno. El estimado de gramos de las calculadoras es aproximado.
- La imagen a tapiz es de un punto bajo por celda con colores planos; no hace dithering ni optimiza arrastres de hilo.
- **El APK no se compiló aquí**: el entorno no puede descargar el SDK de Android ni Gradle. El proyecto `android/`, el plugin nativo (Java) y el workflow de release están listos, pero **solo se revisó sintaxis**. Haz la primera compilación siguiendo la guía y prueba en un teléfono real.
- No se probó en dispositivos reales (gama baja/media/alta, 5″, Android 8–14).
- Etsy real, publicación en tiendas y la firma con tu keystore: pendientes (acciones tuyas).
- PDF sin etiquetas PDF/UA (11.8); fuentes incrustadas completas, sin kerning ni ligaduras (ADR02).
- La vista previa del editor de páginas es estructural, no un render pixel-perfect.
- Cobertura: núcleo 97 %, formato 99 %, cripto 98 % de líneas; UI cubierta por e2e, no por unitarias.

## 19.2 Decisiones pendientes (tuyas)
Licencia (puesta GPL-3.0-or-later, confírmala) · datos públicos de la ficha · correo de soporte · cuenta GitHub con 2FA · dónde alojar la PWA (el workflow usa GitHub Pages) · logotipo definitivo · almacén de claves Android respaldado en dos lugares · 5–10 personas que tejen para probar.
