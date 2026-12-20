<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 9. Ciberseguridad: amenazas, defensas contra archivos maliciosos

y normativas
La regla central es que ningún dato que venga de fuera (archivo, texto pegado, imagen,
respuesta de una tienda) se confía, se inserta como HTML ni se ejecuta; todo pasa por una
puerta de entrada única con límites, validación estricta y aislamiento en un worker, y la
aplicación se endurece según OWASP MASVS, NIST y los RFC de criptografía y OAuth.
Aspecto JSON suelto ZIP con JSON Contenedor
.crostep
Confidencialidad No Cifrado ZIP débil o
no estándar
AES-256-GCM
Integridad No CRC, no
criptográfico
Etiquetas y firma
Autoría No No Ed25519
Riesgo de rutas
peligrosas (zip-slip)
No aplica Sí No hay rutas
Bombas de
descompresión
No Sí Topes por flujo y
por relación
Campos duplicados o
ambiguos
Interpretaciones
distintas
Igual CBOR canónico
estricto
Tamaño Grande Medio Compacto
48 / 101

9.1 Modelo de amenazas
Activo Por qué importa
Patrones del usuario Trabajo creativo y fuente de ingresos
Clave privada de firma Permite suplantar al autor
Contraseñas de sellado Protegen contenido de pago
Tokens de tiendas Dan acceso a la cuenta de venta
Dispositivo y datos personales La app no debe filtrar ubicación, fotos ni contactos
Reputación del autor Un archivo malicioso firmado con su nombre daña
su marca
Actor Capacidad Objetivo
Autor de un archivo
malicioso
Crea .crostep o PDF o
imágenes manipulados
Ejecutar código, robar
datos, bloquear la app
Comprador que
redistribuye
Tiene un archivo legítimo Copiar y revender
Suplantador Crea una identidad parecida Hacerse pasar por un autor
conocido
Atacante de red Intercepta tráfico en redes
públicas
Robar tokens o alterar
descargas
Atacante de cadena de
suministro
Compromete una
dependencia
Insertar código en la app
Persona con acceso físico
al teléfono
Desbloqueado o prestado Leer o exportar proyectos
Aplicación maliciosa en el
mismo teléfono
Envía intents o lee copias Abrir archivos falsos o
extraer datos
49 / 101

9.2 Catálogo de ataques por archivo y defensa
Ataque Cómo se manifestaría Defensa en
CROSTEP
Prueba
Inyección de script
(XSS almacenado)
Un nombre de hilo o
pieza con etiquetas o
atributos que se
insertan en la interfaz
Nunca se usa
innerHTML ni
inserción de HTML
crudo; el texto se
muestra como nodo
de texto; el
framework escapa
por defecto;
prohibido el HTML
crudo del
framework; reglas de
lint que lo bloquean
Casos con cargas
XSS conocidas en
cada campo
Inyección por estilos Un color como “red;
background:url(...)”
Los colores son
enteros de 24 bits;
se convierten a texto
hexadecimal fijo en
la interfaz
Pruebas de
propiedades
Contaminación de
prototipos
Claves como proto,
constructor o
prototype
Decodificador CBOR
que no crea objetos
con prototipo;
esquema con lista de
claves permitidas;
estructuras sin
prototipo
Banco hostil
Deserialización
insegura
Tipos que reviven
objetos o funciones
Solo tipos de datos
simples; ninguna
etiqueta CBOR salvo
las permitidas; no
hay eval, Function ni
importación
dinámica de datos
Auditoría de
código y lint
Bomba de
descompresión
Un archivo pequeño
que se expande a
gigabytes
Descompresión en
flujo con tope
absoluto y de
relación; cancelación
al superar
Archivo de 1 000 a
1
50 / 101

Ataque Cómo se manifestaría Defensa en
CROSTEP
Prueba
Agotamiento de
recursos
10 millones de puntos,
anidamiento extremo,
miles de piezas
Límites del modelo
(7.3) comprobados
antes de construir
nada; generación 3D
con tope de
instancias
Archivos al límite
y por encima
Agotamiento por
derivación de clave
Parámetros de Argon2
enormes en el
encabezado
Rango permitido;
tiempo máximo;
aviso al usuario
Encabezados
extremos
Denegación por
expresiones
regulares (ReDoS)
Texto que bloquea un
analizador
Analizador propio sin
retroceso;
longitudes máximas
Fuzzing del
analizador
Rutas peligrosas
(zip-slip)
Entradas con ../ No existen nombres
de archivo ni rutas
dentro del
contenedor
Diseño
Archivos políglotas Un archivo que es a la
vez imagen y otra cosa
Se identifica el tipo
por contenido; se
reencodifica toda
imagen; se
descartan datos
extra
Corpus de
políglotas
Imágenes
malformadas
Fallos en
decodificadores
Decodificación con
las API del
navegador dentro
del worker, límites de
dimensiones (por
ejemplo 8 000 px y
40 megapíxeles);
fallo = descarte
Corpus de
imágenes
dañadas
SVG con scripts Un SVG como imagen
o icono personalizado
No se aceptan SVG
de usuario; los
símbolos propios son
parte de la app
Prueba de
rechazo
Fuga de privacidad
en fotos
Coordenadas GPS y
datos de cámara
Reencodificación
que elimina
metadatos
Prueba con foto
geoetiquetada
51 / 101

Ataque Cómo se manifestaría Defensa en
CROSTEP
Prueba
URLs peligrosas Enlaces javascript:,
data:, file:
Solo https; mostrar
el dominio real antes
de abrir; abrir en el
navegador del
sistema
Banco de URLs
Suplantación con
caracteres Unicode
Nombres con
caracteres de
dirección inversa o
letras parecidas
Eliminación de
controles
bidireccionales;
aviso de caracteres
mezclados; la
identidad se muestra
siempre con su
huella
Casos de
homoglifos
Suplantación de
autor
Un archivo con el
nombre de otro autor
La confianza se basa
en la huella, no en el
nombre; aviso si el
nombre coincide con
un autor conocido
pero la clave no
Prueba de
escenario
Degradación de
suite
Forzar un algoritmo
antiguo
La suite va
autenticada; las
suites obsoletas se
rechazan
Prueba
Reutilización de una
versión antigua
Presentar una versión
vieja de un patrón
Número de revisión
y fecha firmados;
aviso si existe una
versión más nueva
en la biblioteca
Prueba
Truncamiento o
reordenamiento de
bloques
Cortar el final o mover
bloques
AAD con índice y
marca de bloque
final; pie con
longitud total
Pruebas de
mutación
Desbordamientos de
enteros
Longitudes enormes Lectura con límites
en cada longitud
antes de reservar
memoria
Fuzzing
52 / 101

Ataque Cómo se manifestaría Defensa en
CROSTEP
Prueba
Inyección en PDF Texto que se
interpreta como
acciones o enlaces
El generador nunca
emite JavaScript,
lanzamientos ni
acciones
automáticas; el texto
se codifica como
contenido, no como
estructura; los
enlaces son
anotaciones https
explícitas
Inspección del
PDF generado
Inyección de
fórmulas en CSV
Celdas que comienzan
con = + - @
Prefijo de
neutralización
Prueba
Inyección de intents
en Android
Otra app llama a
componentes internos
Componentes no
exportados salvo el
que abre archivos;
validación de acción,
tipo y esquema
Pruebas con adb
Secuestro de
redirección OAuth
Otra app intercepta el
código de autorización
PKCE, estado
aleatorio y enlaces
de aplicación
verificados (RFC
8252 y RFC 7636)
Pruebas de flujo
Robo de sesión por
XSS
Un script lee tokens
guardados
Los tokens no viven
en localStorage; van
al almacén seguro
del sistema; CSP
estricta
Revisión
Cadena de
suministro
Dependencia
comprometida
Política de pocas
dependencias,
archivos de bloqueo,
escaneo, sin scripts
de instalación,
atestación de
compilación
Auditoría en CI
53 / 101

9.3 Reglas de codificación segura (obligatorias)
1. Todo dato externo entra por el módulo de formato o por el analizador; ningún otro
módulo lee archivos ni texto externo directamente.
2. Prohibido: innerHTML, outerHTML, insertAdjacentHTML, document.write, el HTML
crudo del framework, eval, new Function, setTimeout con texto, importación dinámica
de rutas calculadas con datos.
3. Toda cadena visible se muestra como texto; los atributos se asignan porAPI, no por
concatenación.
4. Validación por lista de permitidos (allowlist) en esquema y semántica; los errores
rechazan, no corrigen en silencio.
5. Estructuras creadas desde datos externos sin prototipo y, cuando sea posible,
congeladas.
6. Cada límite numérico se comprueba antes de reservar memoria o iterar.
7. Nunca registrar contraseñas, claves, tokens ni contenido de patrones en consola o
reportes de error.
8. Mensajes de error al usuario sin rutas ni detalles internos.
9. Criptografía solo con las bibliotecas indicadas; prohibido implementar algoritmos
propios.
10. Comparación de secretos y firmas con rutinas de tiempo constante de la biblioteca.
11. Toda operación costosa con cancelación y tiempo máximo.
12. Toda dependencia nueva requiere justificación escrita: qué hace, tamaño, licencia,
mantenimiento y alternativa sin dependencia.
Ataque Cómo se manifestaría Defensa en
CROSTEP
Prueba
Copia de seguridad
extraíble
Respaldos de Android
que exponen datos
Respaldo automático
del sistema
desactivado para
datos sensibles
Revisión del
manifiesto
Intercepción de red Tráfico en Wi-Fi
pública
Solo HTTPS; sin
tráfico en claro; sin
autoridades
certificadoras de
usuario
Pruebas con
proxy
54 / 101

9.4 Política de seguridad de contenido (CSP)
La aplicación declara una CSP estricta: solo scripts propios (sin scripts en línea ni de
terceros), WebAssembly permitido solo para la derivación de claves, estilos propios,
imágenes propias, de blob y de datos, conexiones de red únicamente a la lista explícita de
dominios de las integraciones, sin objetos incrustados, sin etiqueta base, formularios solo
hacia sí misma, sin marcos incrustantes, y Trusted Types exigidos para cualquier
asignación a destinos de script. En la app Capacitor se aplica por etiqueta meta; para la
PWA conviene alojarla donde se puedan definir cabeceras HTTP (por ejemplo, un servicio
de páginas estáticas con archivo de cabeceras), porque algunas directivas no funcionan
por etiqueta meta. Las librerías se empaquetan en la propia app; si alguna vez se usa un
recurso externo, se fija con integridad de subrecurso (SRI).
9.5 Endurecimiento de Android
Área Medida
Manifiesto Copias de seguridad automáticas desactivadas o
con reglas que excluyan datos sensibles; tráfico en
claro desactivado; configuración de seguridad de
red sin certificados de usuario; todos los
componentes no exportados salvo la actividad que
abre archivos
Permisos Solo internet. Sin acceso amplio al almacenamiento:
se usan el selector de archivos del sistema y el
selector de fotos. Sin ubicación, contactos ni
micrófono salvo el control por voz opcional
WebView Acceso a archivos desactivado, acceso universal
desactivado, navegación restringida al origen de la
app, navegación segura activada, sin interfaces de
JavaScript propias salvo las de Capacitor
Pantallas sensibles Bandera de pantalla segura en introducción de
contraseñas y respaldo de claves (evita capturas y
vista previa en recientes)
Superposiciones Filtrado de toques cuando otra ventana cubre la
app (tapjacking) en acciones destructivas
Código Minificación y ofuscación con R8; no se guarda
ningún secreto en el APK
Actualizaciones Versión mínima del sistema aceptada y nivel de API
objetivo actual
55 / 101

9.6 Privacidad por diseño
Sin anuncios, sin SDK de seguimiento, sin identificadores de publicidad. Función “Borrar
todos mis datos” que elimina proyectos, claves, tokens y ajustes. Aviso de privacidad claro
y breve dentro de la app y en el repositorio.
9.7 Cuentas de tiendas y credenciales
CROSTEP no guarda nombres de usuario y contraseñas de tiendas. Usa OAuth 2.0 con
PKCE en el navegador del sistema (sección 12) y guarda solo tokens de acceso de corta
duración y de refresco en el almacén seguro. Si una tienda no ofrece interfaz de
programación, la app abre su sitio en el navegador del sistema, donde el navegador
administra su propia sesión y sus contraseñas.
Área Medida
Enlaces Enlaces de aplicación verificados para la
redirección de OAuth
Dato Dónde vive Sale del dispositivo
Patrones,
imágenes, hilos
Almacenamiento local Solo si el usuario exporta o publica
Perfil de autor Local Solo dentro de los archivos que él
firma
Claves Almacén seguro Nunca (solo respaldo cifrado
elegido por el usuario)
Tokens de
tiendas
Almacén seguro Solo hacia la tienda
correspondiente
Uso de la app Ninguna telemetría por defecto No
Informes de fallos Archivo local que el usuario puede
enviar manualmente
Solo si lo decide
56 / 101

9.8 Almacenamiento de secretos
9.9 Seguridad de la cadena de suministro y de la compilación
1. Archivos de bloqueo con versiones y hashes; instalación con congelación del archivo
de bloqueo.
2. Scripts de instalación de dependencias desactivados, con una lista corta de
excepciones justificadas.
3. Análisis de dependencias con OSV-Scanner y alertas de GitHub; revisión de licencias.
4. Análisis estático con Semgrep y CodeQL (gratuito para repositorios públicos);
búsqueda de secretos con Gitleaks.
5. Verificación en dos pasos obligatoria en GitHub; protección de la rama principal;
commits firmados.
6. Lista de materiales de software (SBOM, formato CycloneDX) en cada versión.
7. Atestación de origen de la compilación con las funciones gratuitas de GitHub para
repositorios públicos, y suma SHA-256 publicada junto al APK.
8. Revisión manual de cada actualización de dependencia de seguridad crítica
(criptografía, PDF, 3D).
9.10 Normativas y estándares aplicados
Esta tabla es una guía de diseño y no constituye asesoría legal; las normas y leyes se
deben verificar en su versión vigente antes de publicar.
Plataforma Mecanismo Alternativa
Android Android Keystore a través de un
complemento de almacenamiento
seguro de Capacitor
Cifrado con clave del Keystore sobre
las preferencias
PWA Clave no extraíble de Web Crypto
guardada en IndexedDB para cifrar los
secretos locales
Contraseña del usuario como clave
de protección
Estándar o norma Ámbito Cómo se aplica
OWASP MASVS
(verificación de seguridad
de aplicaciones móviles)
Almacenamiento,
criptografía, autenticación,
red, plataforma, código,
privacidad
Meta: cumplir el nivel básico
completo y los controles
adicionales de
almacenamiento y
criptografía
57 / 101

Estándar o norma Ámbito Cómo se aplica
OWASP MASTG Guía de pruebas móviles Lista de pruebas antes de
cada versión
OWASP Mobile Top 10 y
OWASP Top 10
Riesgos más comunes Mapa de amenazas contra el
catálogo 9.2
OWASP ASVS Verificación de aplicaciones
web
Para la PWA y el manejo de
entrada
OWASP Cheat Sheets (XSS,
deserialización,
almacenamiento de
contraseñas, carga de
archivos)
Buenas prácticas puntuales Fuente de reglas de 9.3
CWE Top 25 Debilidades de software Lista de revisión del código
NIST SP 800-63B Guía de contraseñas Política de 8.6
NIST SP 800-38D y FIPS 197 AES-GCM yAES Cifrado de bloques
FIPS 180-4 y FIPS 186-5 SHA-256 y firmas de curva
de Edwards
Hash y firma
RFC 9106 Argon2 Derivación de claves
RFC 5869 HKDF Subclaves
RFC 8032 Ed25519 Firma
RFC 8949 CBOR (codificación
determinista)
Serialización
RFC 6749, RFC 7636, RFC
8252 y RFC 9700
OAuth 2.0, PKCE, OAuth para
aplicaciones nativas y
buenas prácticas actuales
Inicio de sesión en tiendas
WCAG 2.2 nivel AA Accesibilidad Sección 16
ISO/IEC 27001 y 27002 Gestión de seguridad de la
información
Solo como referencia de
controles; no se busca
certificación
Ley de protección de datos
personales vigente en
México (LFPDPPP)
Privacidad en México Aviso de privacidad,
minimización y derechos de
los titulares; verificar el
texto vigente
58 / 101

9.11 Divulgación de vulnerabilidades y respuesta a incidentes
1. El repositorio incluye SECURITY.md con un canal privado (el reporte privado de
vulnerabilidades de GitHub es gratuito).
2. Clasificación de gravedad con CVSS y plazo objetivo de corrección: crítica en 7 días,
alta en 30.
3. Publicación de una actualización y de una nota de seguridad con créditos si la persona
lo desea.
4. Si se compromete la clave de firma de una versión, se revoca y se publica una nueva
con aviso.
5. Plan de retirada: la PWA puede forzar actualización; el APK avisa de versiones
inseguras.
9.12 Lista de verificación de seguridad antes de cada versión
Estándar o norma Ámbito Cómo se aplica
RGPD (Unión Europea) y
leyes similares
Privacidad de usuarios
europeos
Portabilidad, borrado y
consentimiento si algún día
se recogen datos
Políticas de la tienda de
aplicaciones (por ejemplo,
Google Play)
Declaración de datos,
permisos, nivel de API
Revisar antes de publicar
Derechos de autor y
licencias de software de
terceros
Patrones y dependencias Sección 12.8 y apartado de
licencias
Pruebas unitarias, de propiedades y del banco de archivos hostiles en verde.
Fuzzing del lector de formato sin fallos durante el tiempo acordado.
Escaneos de dependencias, código estático y secretos sin hallazgos críticos o altos.
Revisión del manifiesto de Android: permisos, exportaciones, copias de seguridad.
CSP validada en la compilación final.
Ningún uso de las funciones prohibidas (búsqueda automática).
Verificación manual de importación: archivo firmado válido, firma alterada, contraseña
errónea, archivo truncado.
Verificación de que no se registran secretos en la consola.
APK firmado, suma SHA-256 y SBOM publicados.
Aviso de privacidad y licencias actualizados.
59 / 101
