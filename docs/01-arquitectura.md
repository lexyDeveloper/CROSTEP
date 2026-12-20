<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 3. Arquitectura general y stack tecnológico recomendado

La recomendación es una aplicación web móvil escrita en TypeScript con Svelte y Vite,
empaquetada como APK con Capacitor y publicada también como PWA instalable; todo
corre en el dispositivo, sin servidor propio, con Three.js para el 3D y criptografía estándar
para el formato .crostep.
Capacidad v1.0 (MVP
vendible)
v1.5 v2.0
Ensamble con anclajes y
accesorios
Básico Completo Completo
Formato .crostep abierto firmado
y cifrado con contraseña
Sí Sí Sí
PDF con plantillas y editor visual 3 plantillas 8 plantillas y
editor
Plantillas
compartibles
Cálculo de materiales Sí Sí Sí
Sesiones de tienda por OAuth No Etsy y Ravelry Más tiendas
Esquemas de símbolos (charts) Lectura Edición Edición y PDF
Tunecino, tapiz, filet, C2C No Parcial Sí
Idiomas Español, inglés Portugués,
francés
Comunidad
7 / 101

3.1 Decisión de plataforma
Capacitor conserva la ventaja de la web (actualizaciones inmediatas de la PWA, código
único) y añade acceso nativo a archivos, compartir, almacenamiento seguro y navegador
del sistema.
3.2 Capas de la arquitectura
La regla de dependencias es hacia adentro: la interfaz conoce los servicios, los servicios
conocen el dominio, y el dominio no conoce nada externo.
Opción Ventajas Desventajas Decisión
Web + Capacitor
(TypeScript)
Un solo código para
Android, iOS (PWA) y
escritorio; Three.js,
pdf-lib y criptografía
disponibles; APK
pequeño; despliegue
gratuito
El rendimiento
depende del WebView
del sistema
Elegida
Flutter (Dart) Interfaz fluida, buen
rendimiento
3D inmaduro,
ecosistema PDF y
cripto menor, curva
nueva
Descartada
React Native Interfaz nativa 3D y PDF requieren
puentes nativos;
mayor complejidad
Descartada
Kotlin nativo Máximo rendimiento
y seguridad de
plataforma
Solo Android; todo el
3D y PDF desde cero
Descartada
Godot 4 Excelente 3D; ya hay
experiencia con él
Formularios, teclado,
texto largo, PDF y
accesibilidad son
débiles; APK más
pesado
Descartada para la
app; útil solo si se
hiciera un visor
aparte
Capa Responsabilidad Reglas
Interfaz (UI) Pantallas, pestañas, componentes,
temas, accesibilidad
Sin lógica de negocio; nunca
inserta HTML crudo
8 / 101

3.3 Pila tecnológica completa
Capa Responsabilidad Reglas
Servicios de
aplicación
Casos de uso: crear proyecto,
registrar vuelta, exportar,
importar, publicar
Orquestan; no calculan ni validan
reglas del dominio
Dominio (núcleo) Modelo de patrón, catálogo de
puntos, conteo, reglas,
sugerencias, cálculo de materiales
TypeScript puro, sin DOM, sin red,
100 % probado
Formato Lectura y escritura de .crostep,
migraciones, validación de
esquema
Corre en un Web Worker; trata
todo como hostil
Cripto Derivación de claves, cifrado,
firma, verificación, generación de
números aleatorios
Solo bibliotecas auditadas; sin
criptografía propia
Render 3D Genera mallas a partir del dominio
y las dibuja
Solo lee el modelo; nunca lo
modifica directamente
Motor PDF Compone páginas desde una
plantilla y el modelo
Corre en Web Worker; sin acceso
a red
Adaptadores IndexedDB, sistema de archivos,
compartir, navegador,
almacenamiento seguro, OAuth
Intercambiables por interfaz
Área Tecnología Licencia Motivo
Lenguaje TypeScript en modo
estricto
Apache2.0Tipos que evitan errores en
un modelo de datos grande
Interfaz Svelte 5 MIT Paquete pequeño, buen
rendimiento en móvil
Empaquetado Vite MIT Arranque rápido, división
de código, soporte de
workers
App nativa Capacitor MIT APK desde el mismo
código web
3D Three.js (importaciones
por módulo)
MIT Estándar, instancias,
WebGL 2
9 / 101

Las versiones exactas se fijan al iniciar el proyecto, tomando la versión estable vigente de
cada herramienta y bloque de dependencias con archivo de bloqueo (lockfile).
Área Tecnología Licencia Motivo
Almacenamiento IndexedDB con Dexie Apache2.0Esquema versionado,
consultas, mucho más
espacio que localStorage
Serialización
binaria
CBOR determinista
(biblioteca cborg)
Apache2.0Binario, compacto y
canónico para firmar
Compresión fflate con límites de salida MIT Pequeña, en flujo,
controlable contra bombas
de descompresión
Cifrado AES-256-GCM con Web
Crypto
Nativo Acelerado por hardware;
algoritmo aprobado por
NIST
Derivación de
clave
Argon2id con hash-wasm MIT Recomendado por OWASP
para contraseñas
Firma Ed25519 con la biblioteca
noble-curves
MIT Auditada, pequeña, sin
dependencias
Validación de
esquemas
Valibot más invariantes
propias
MIT Pequeña y tipada
PDF pdf-lib con fontkit MIT Control de fuentes,
imágenes y metadatos sin
conexión
Iconos y símbolos SVG propio de CROSTEP Propia Los símbolos de puntos
son parte de la identidad
Fuentes Fuentes con licencia OFL,
subconjuntos WOFF2
OFL Ligeras y legibles
Pruebas Vitest, Playwright, fastcheckMIT Unitarias, de interfaz y
basadas en propiedades
Calidad ESLint con reglas de
seguridad, Prettier,
Semgrep, Gitleaks
Varias Detección temprana de
fallos
Integración
continua
GitHub Actions
(repositorio público)
Gratis Compilación, pruebas y
APK firmado
10 / 101

3.4 Estructura del repositorio
3.5 Hilos de ejecución
Hilo principal: solo interfaz y dibujo 3D.
Worker de formato: descomprime, descifra, valida y migra archivos; si falla, el hilo
principal no se bloquea.
Worker de PDF: compone documentos grandes sin congelar la pantalla.
Worker de cálculo: recalcula conteos, materiales y mallas pesadas al editar piezas
grandes.
Los workers reciben copias de datos (no referencias) y no tienen acceso al DOM ni a
la red.
Carpeta Contenido
src/core Dominio puro: puntos, vueltas, piezas, conteo,
sugerencias, materiales
src/format Contenedor .crostep, esquemas, migraciones,
validadores
src/crypto Cifrado, firma, derivación de claves
src/render3d Generación de mallas, materiales, cámara,
ensamble
src/pdf Motor de plantillas, bloques de página, fuentes
src/services Casos de uso de aplicación
src/adapters Almacenamiento, archivos, compartir, OAuth,
navegador
src/ui Pantallas, componentes, temas, traducciones
src/workers Puntos de entrada de los Web Workers
assets Símbolos, texturas, fuentes, plantillas base
tests Unitarias, propiedades, fuzzing, corpus hostil,
pruebas de interfaz
docs Esta documentación dividida por módulos
android y public Proyecto Capacitor y recursos de la PWA
11 / 101

3.6 Decisiones de arquitectura registradas


# 4. Entorno de desarrollo, herramientas y flujo de trabajo con costo

cero
Todo el desarrollo, la compilación, las pruebas, la integración continua y la distribución
pueden hacerse con herramientas gratuitas en una laptop de gama media y un teléfono
Android real conectado por USB.
4.1 Equipo mínimo recomendado
N.º Decisión Alternativa
descartada
Razón
ADR01Local primero, sin backend Servidor propio Costo cero y máxima
privacidad
ADR02Modelo único de patrón
versionado
Un modelo por
módulo
Evita incoherencias entre 3D,
PDF y archivo
ADR03Mallas 3D generadas por
reglas
Importar modelos
3D
Ligero y siempre coherente
con el conteo de puntos
ADR04Contenedor binario propio
con CBOR
JSON o ZIP Seguridad, tamaño y control
de límites
ADR05Agilidad criptográfica por
identificador de suite
Algoritmos fijos Permite cambiar algoritmos
sin romper archivos
ADR06OAuth con PKCE y
navegador del sistema
Guardar usuario y
contraseña
Nunca se manejan
contraseñas de terceros
ADR07Validación en worker con
límites duros
Validación en la
interfaz
Aislamiento de archivos
hostiles
ADR08Sin HTML crudo; texto
siempre como nodos de
texto
Plantillas con
HTML
Elimina la clase de ataque
XSS
Recurso Mínimo Recomendado Nota
Procesador 4 núcleos 4 núcleos modernos o
más
Una laptop actual de
gama media basta
12 / 101

4.2 Herramientas de desarrollo
Recurso Mínimo Recomendado Nota
Memoria
RAM
8 GB 16 GB Android Studio y el
navegador consumen
mucha
Disco 30 GB libres 60 GB libres en SSD Android SDK, Gradle y
Node ocupan varios GB
Sistema Windows 10 o 11, o
Linux (por ejemplo
Fedora)
Cualquiera de los dos Las instrucciones
cubren ambos
Teléfono de
prueba
Android 8 o
superior
Un teléfono de gama
media y otro de gama
baja
Probar en un teléfono
real es más fiable que un
emulador
Cable USB Datos y carga Uno de buena calidad Para depuración por USB
Herramienta Para qué sirve Costo
Git y GitHub Control de versiones, repositorio
público, integración continua
Gratis
Visual Studio Code Editor principal, con extensiones
de Svelte, ESLint, Prettier y
TypeScript
Gratis
Node.js (versión LTS vigente) y
pnpm
Entorno de ejecución y gestor de
paquetes
Gratis
Android Studio SDK de Android, compilación del
APK, firma, depuración por USB
Gratis
JDK (versión que pida la
herramienta de Android vigente)
Compilar con Gradle Gratis
Chrome o Chromium Depuración remota del WebView
del teléfono, perfilado
Gratis
Claude Code Asistente que lee esta
documentación y construye por
módulos
Según el plan que
ya se use
Inkscape Diseño de los símbolos SVG y del
ícono
Gratis
13 / 101

4.3 Preparación del entorno, paso a paso
1. Instalar Git y crear una cuenta de GitHub con verificación en dos pasos activada.
2. Instalar Node.js LTS y activar pnpm con corepack.
3. Instalar Visual Studio Code y las extensiones: Svelte, ESLint, Prettier, Error Lens,
GitLens.
4. InstalarAndroid Studio, abrir el administrador de SDK y descargar la plataforma
estable más reciente, las herramientas de compilación y las herramientas de
plataforma (adb).
5. En el teléfono: activar opciones de desarrollador y depuración por USB; comprobar
que adb lo detecta.
6. Crear el repositorio público en GitHub con licencia, README, plantilla de incidencias
y política de seguridad (SECURITY.md).
7. Inicializar el proyecto con Vite y Svelte en TypeScript estricto, añadir Capacitor y
generar el proyecto Android.
8. Configurar ESLint, Prettier, Vitest y Playwright, y un flujo de GitHub Actions que corra
pruebas en cada subida.
9. Crear el almacén de claves de firma de Android (keystore) y respaldarlo (ver 4.7).
10. Copiar esta documentación a la carpeta docs y crear el archivo de instrucciones para
el asistente (sección 18).
En Fedora, Android Studio se instala desde el paquete oficial o Flatpak y requiere
virtualización KVM solo si se quiere usar el emulador; el teléfono físico evita esa
necesidad. En Windows, usar el controlador USB del fabricante si adb no detecta el
equipo.
Herramienta Para qué sirve Costo
Figma (plan gratuito) o Penpot Prototipos de pantallas antes de
programar
Gratis
Blender (opcional) Probar texturas y normal maps de
hilo
Gratis
Semgrep, Gitleaks, OSV-Scanner Análisis de seguridad local y en CI Gratis
Wireshark o mitmproxy
(opcional)
Verificar que la app no envía datos
que no debe
Gratis
14 / 101

4.4 Flujo de trabajo con Git
4.5 Tareas estándar del proyecto
Definir en el gestor de paquetes los comandos: dev (servidor local), build (compilación de
producción), test (unitarias y propiedades), test:e2e (interfaz), lint, typecheck, audit
(dependencias), fuzz (archivos hostiles), android:sync, android:build y release. Cada
comando debe funcionar igual en local y en la integración continua.
4.6 Integración y entrega continuas gratuitas
1. En cada subida: instalar dependencias desde el lockfile, tipos, lint, pruebas, fuzzing
corto, auditoría de dependencias y búsqueda de secretos.
2. En cada pull request: además, pruebas de interfaz en navegador sin cabeza y
comparación del tamaño del paquete con un presupuesto máximo.
3. En cada etiqueta de versión: compilar la PWA y publicarla en GitHub Pages; compilar y
firmar el APK; adjuntarlo a una publicación de GitHub con su suma de verificación
SHA-256 y su lista de componentes (SBOM).
4. Mensual: revisión automatizada de dependencias con las alertas gratuitas de GitHub.
4.7 Firma de la aplicación y custodia de claves
El keystore de Android identifica al autor para siempre; si se pierde, no se pueden
publicar actualizaciones del mismo paquete.
Elemento Convención
Ramas main (siempre estable), develop (integración),
feature/nombre, fix/nombre, release/x.y.z
Commits Conventional Commits: feat, fix, docs, refactor,
test, perf, security, chore
Versionado SemVer: mayor.menor.parche; el formato de archivo
tiene su propio número de versión
Revisión Aunque se trabaje solo, abrir pull request y esperar
a que pase la integración continua
Etiquetas Una etiqueta por versión publicada; la etiqueta
dispara la compilación del APK
Cambios de seguridad Rama privada si es una vulnerabilidad; ver
SECURITY.md
15 / 101

Guardar el keystore y sus contraseñas en dos lugares sin conexión (por ejemplo, una
memoria USB cifrada y un gestor de contraseñas local).
Nunca subir el keystore, las contraseñas ni claves de API al repositorio.
Los secretos de la integración continua se guardan en los secretos cifrados de
GitHub.
La clave de firma de patrones (Ed25519) es distinta de la del APK y vive en el
dispositivo (sección 8.7).
4.8 Matriz de dispositivos de prueba
4.9 Definición de terminado para cualquier función
Cumple los criterios de aceptación escritos en esta documentación.
Tiene pruebas unitarias o de propiedades y pasa la integración continua.
Valida toda entrada externa y limita tamaños.
Funciona sin conexión.
Es utilizable con una mano, con texto grande y con lector de pantalla.
No aumenta el paquete por encima del presupuesto (sección 14).
Tiene textos en todos los idiomas soportados.
Está documentada en la carpeta docs.
Perfil Ejemplo Qué se verifica
Gama baja Android 8 a 10, 2 a 3 GB de
RAM
Arranque, memoria, 3D con calidad
reducida
Gama media Android 12 a 14, 4 a 6 GB Rendimiento objetivo
Gama alta Android reciente Efectos en calidad alta
Pantalla pequeña 5 pulgadas, 360 px Disposición y botones
Tableta 8 a 10 pulgadas Diseño de dos paneles
iPhone con Safari
(PWA)
iOS reciente Limitaciones de PWA y
almacenamiento
Navegador de
escritorio
Chrome y Firefox Uso en computadora
16 / 101
