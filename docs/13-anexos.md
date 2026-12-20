<!-- Secciones 18 y 19 de la documentación. -->

# 18. Guía para construir el proyecto con Claude
Para que un asistente de programación construya CROSTEP sin perder el hilo, esta
documentación se divide en archivos por módulo, se añade un archivo de reglas
permanentes y cada fase se pide con un prompt corto que cita secciones concretas y sus
Riesgo Probabilidad Impacto Respuesta
Alcance excesivo para una
persona
Alta Alto Respetar las puertas; recortar
herramientas de 1.5 y 2.0 antes que
seguridad o núcleo
Rendimiento del 3D en
gama baja
Media Alto Niveles de detalle, alternativa 2D y
pruebas tempranas
Complejidad del ensamble Media Medio Versión básica en 1.0 y mejoras en
1.5
Errores criptográficos Baja Muy
alto
Solo bibliotecas auditadas,
vectores de prueba, revisión
externa voluntaria
Cambios en APIs de
tiendas
Alta Medio Nivel 0 siempre disponible
Pérdida de la clave de
firma del APK
Baja Alto Respaldo doble desde el día uno
Limitaciones de PWA en
iOS
Alta Medio Documentarlas y recomendar
respaldos
Dependencia
comprometida
Baja Alto Política de dependencias y
escaneos
Falta de tiempo Alta Medio Fases pequeñas, versiones usables
en cada puerta
94 / 101

criterios de aceptación.
18.1 Preparación del repositorio
Exportar este documento a Markdown y dividirlo por secciones es suficiente.
18.2 Reglas permanentes para el asistente (contenido de CLAUDE.md)
1. El proyecto se llama CROSTEP; la fuente de verdad es la carpeta docs; ante conflicto,
manda la documentación y se propone un ADR.
2. Lenguaje: TypeScript estricto; interfaz en Svelte; empaquetado con Vite; aplicación
nativa con Capacitor.
3. Capas y reglas de dependencia de 3.2; el dominio no importa nada del DOM ni de la
red.
Archivo o carpeta Contenido
CLAUDE.md (raíz) Reglas permanentes de 18.2
docs/00-vision.md Secciones 1 y 2
docs/01-arquitectura.md Secciones 3 y 4
docs/02-ux.md Sección 5
docs/03-dominio.md Secciones 6 y 7
docs/04-formato.md Sección 8
docs/05-seguridad.md Sección 9
docs/06-3d.md Sección 10
docs/07-pdf.md Sección 11
docs/08-comercio.md Sección 12
docs/09-herramientas.md Sección 13
docs/10-rendimiento-distribucion.md Secciones 14 y 15
docs/11-calidad.md Sección 16
docs/12-hoja-de-ruta.md Sección 17
docs/decisiones/ Un archivo por cambio de decisión (ADR)
docs/prototipo/ Los tres archivos del prototipo como referencia
95 / 101

4. Prohibido lo listado en 9.3 (HTML crudo, eval, etc.); si una tarea lo exige, detenerse y
preguntar.
5. Toda entrada externa pasa por el módulo de formato o el analizador, con los límites de
7.3.
6. Criptografía solo según 8.6 y con las bibliotecas indicadas; no inventar algoritmos ni
formatos.
7. Cada cambio incluye pruebas; no se marca terminado sin cumplir 4.9.
8. Respetar los presupuestos de 14.1; avisar si una dependencia nueva los amenaza y
justificarla por escrito.
9. Sin servicios de pago, sin telemetría, sin dependencias que requieran cuentas.
10. Todo texto visible va en archivos de traducción (español e inglés).
11. Trabajar por fases (17.1): una fase a la vez, con commits pequeños en formato
convencional.
12. Al terminar una tarea, informar qué se hizo, qué se probó y qué quedó pendiente.
13. No guardar claves, tokens ni contraseñas en el repositorio ni en registros.
14. Si algo de la documentación es ambiguo o depende de una plataforma externa
(tiendas, políticas), preguntar o verificar en la fuente oficial en lugar de suponer.
18.3 Prompts por fase
Cada prompt se pega tal cual (ajustando la fase) al asistente con la documentación en el
repositorio.
Fase Prompt sugerido
0 “Lee CLAUDE.md y docs/01-arquitectura.md. Crea
el proyecto con Vite, Svelte, TypeScript estricto y
Capacitor para Android, la estructura de carpetas
de 3.4, ESLint con reglas de seguridad, Vitest,
Playwright y el flujo de GitHub Actions de 4.6. No
implementes funciones todavía. Entrega una lista
de lo creado y de los comandos disponibles.”
1 “Implementa el dominio según docs/03-dominio.md
(secciones 6 y 7): catálogo con consumo y
producción, conteo, validaciones V01 a V10,
analizador de notación con los límites de 6.4,
sugerencias y formas. Escribe primero las pruebas
de 16.2. Sin interfaz.”
96 / 101

18.4 Buenas prácticas al trabajar con el asistente
Pedir una fase o módulo por conversación y cerrar con un commit y un resumen.
Entregar siempre las secciones citadas; no pedir “haz toda la app”.
Exigir pruebas junto al código y ejecutar los comandos de 4.5 antes de aceptar
cambios.
Revisar manualmente todo lo relacionado con criptografía, formato y seguridad.
Probar en el teléfono real al terminar cada pantalla.
Guardar las decisiones que cambien la documentación como ADR en docs/decisiones.
Hacer una revisión independiente (otra conversación) del código de seguridad antes
de cada versión.
Fase Prompt sugerido
2 “Implementa la navegación y las pantallas P02, P03,
P05, P06, P07 y P09 de docs/02-ux.md usando los
servicios del dominio. Guardado automático en
IndexedDB según 14.3. Cumple 5.1 y los criterios del
flujo F01 y F02.”
3 “Implementa el formato .crostep según docs/04-
formato.md y las defensas de docs/05-
seguridad.md: contenedor, suite 1, identidad,
importación por etapas en worker, pantalla P04,
migración del JSON del prototipo y el banco de
archivos hostiles de 16.4. Incluye vectores de
prueba.”
4 “Implementa el visor 3D y el ensamble según
docs/06-3d.md con los tres niveles de detalle, hilos,
colores, uniones y accesorios. Verifica los criterios
de 10.11 y mide el rendimiento en dispositivo.”
5 “Implementa el motor de PDF, tres plantillas, el
editor básico, el paquete de venta nivel 0, el modo
gratuito, el modo Tejiendo y las herramientas de la
versión 1.0 según docs/07-pdf.md, docs/08-
comercio.md y docs/09-herramientas.md. Verifica
11.9 y 14.1.”
Revisión “Revisa el código contra la lista de 9.12 y las reglas
de 9.3; reporta incumplimientos con archivo y línea,
sin corregir aún.”
97 / 101

19. Apéndices: glosario, checklists, información del desarrollador
Este cierre reúne el glosario del documento, la lista de decisiones que el desarrollador
debe tomar antes de empezar y la ficha de desarrollador que debe aparecer en la pantalla
Acerca de, en el PDF de créditos y en el repositorio.
19.1 Glosario
Término Significado
AAD Datos asociados que se autentican junto con un
bloque cifrado sin cifrarlos
Anclaje Punto de una pieza donde se une otra pieza o se
coloca un accesorio
Argon2id Función para derivar claves desde contraseñas,
resistente a ataques por hardware
CBOR Formato binario de datos estructurados, compacto
y con codificación determinista
Capacitor Herramienta que empaqueta una app web como
app Android
CSP Política que limita qué recursos puede cargar o
ejecutar la página
Ed25519 Algoritmo de firma digital rápido y compacto
Fuzzing Prueba con entradas aleatorias o mutadas para
encontrar fallos
Huella (fingerprint) Resumen corto de una clave pública para
identificarla
IndexedDB Base de datos del navegador para datos grandes
Keystore Almacén de claves protegido por el sistema
Android
MASVS Estándar de OWASP para verificar la seguridad de
apps móviles
OAuth y PKCE Forma de dar acceso a una cuenta sin compartir la
contraseña, y su protección contra intercepción
del código
PWA Aplicación web instalable en el teléfono
98 / 101

19.2 Decisiones pendientes antes de empezar
19.3 Información del desarrollador
Esta ficha se muestra en Taller > Acerca de y desarrollador, en la página de créditos del
PDF (opcional) y en el README del repositorio.
Término Significado
SBOM Lista de todos los componentes de software de
una versión
Sellado Archivo .crostep cifrado con contraseña
Tensión (gauge) Puntos y vueltas que caben en 10 cm con un hilo y
un gancho
Web Worker Hilo secundario del navegador que no bloquea la
interfaz
XSS Ataque que inyecta código en la interfaz de una
aplicación
Zip-slip Ataque que usa rutas manipuladas dentro de un
archivo comprimido
Elegir la licencia del código (recomendada: GPL-3.0 o posterior; sección 15.7).
Decidir qué datos personales se muestran públicamente en la ficha de desarrollador y
en los patrones firmados.
Definir un correo de contacto de soporte para el proyecto.
Crear la cuenta de GitHub del proyecto con verificación en dos pasos.
Elegir si la PWA se aloja en GitHub Pages o en un servicio con cabeceras HTTP.
Decidir la terminología de puntos predeterminada (español de Latinoamérica).
Diseñar el logotipo y el icono de CROSTEP.
Elegir las fuentes de licencia abierta para la interfaz y el PDF.
Crear y respaldar en dos lugares el almacén de claves de firma de Android.
Reunir 5 a 10 personas que tejen para probar la versión 1.0.
Campo Valor
Producto CROSTEP, diseñador avanzado de patrones de
crochet
99 / 101

La pantalla Acerca de también incluye la versión de la app y del formato, las licencias de
terceros, el aviso de privacidad, el enlace al código fuente y el botón para copiar la
información de diagnóstico sin datos personales.
19.4 Resumen de cumplimiento de requisitos solicitados
Campo Valor
Desarrollador Alexis Gabriel Raya Guillén (alias LEXY)
Ubicación Moroleón, Guanajuato, México
Formación Estudiante de Sistemas Computacionales en el
ITSUR; bachillerato técnico en Informática
(Conalep)
Perfil Desarrollo de software y web, con experiencia
previa en proyectos propios
Idiomas Español (nativo) e inglés
Correo de contacto Por definir (ver 19.2)
Repositorio Por definir al crearlo
Huella de la clave de firma del autor Se genera con la primera firma (sección 8.7)
Versión de esta documentación 1.0, 13 de diciembre de 2026
Requisito original Sección
Registro cómodo desde el teléfono, con todas las
posibilidades de puntos
5, 6
Registro de todas las piezas 6.2, 7
Simulación visual y unión de piezas 10, 6.8
Botones, ojos de seguridad, accesorios 6.7, 6.8
Materiales, texturas y patrones 6.7, 10.4
Ligero y optimizado 14
Exportar e importar todo lo creado 8, 14.4
Comercialización, sesión en tiendas y opción
gratuita
12
100 / 101

Requisito original Sección
Formato propio cifrado y seguro con normativas de
ciberseguridad
8, 9
PDF desde cero o con plantillas, con modelos
visuales
11
Autor, paleta con tipo de hilo, herramientas,
centímetros de listón, adhesivos y silicón en el PDF
11.2
Entorno 3D con rotar, escalar y cambiar hilo o color 10.5, 10.6
Ideas y herramientas adicionales 13
Mejorar entorno y pestañas para distribuir la
aplicación
5
Nombre conservado y datos del desarrollador 1.7, 19.3
Herramientas de desarrollo, entorno y lenguajes
recomendados
3, 4
Orientación para usar la documentación con
Claude
18
Sin costos de suscripción, publicación ni nube 14.4, 15
Protección contra archivos con ataques inyectados 8.10, 9.2, 16.4
101 / 101
