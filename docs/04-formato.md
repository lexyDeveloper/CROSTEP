<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 8. Formato de archivo propio .crostep: especificación, cifrado y

firma
.crostep es un contenedor binario con encabezado autenticado, bloques cifrados con
AES-256-GCM, datos en CBOR canónico, manifiesto con huellas SHA-256 y firma Ed25519
del autor; puede ser abierto y firmado (para patrones gratuitos) o sellado con contraseña
(para borradores y patrones de pago), y solo contiene datos, nunca código.
8.1 Objetivos del formato
Campo del prototipo (JSON v1 y v2) Campo del modelo 3.0
instrucciones[].tipo_punto (por ejemplo
“Punto Bajo (pb)”)
stitchId (por ejemplo “sc”), con una tabla de
equivalencias de los 13 nombres
instrucciones[].cantidad, colorId count, colorRef
instrucciones con elementos y repeticiones Instrucción de tipo Grupo
piezaActivaId Se descarta (estado de interfaz)
Formato v1 con “vueltas” en la raíz Una pieza “Pieza importada” con esas
vueltas
Objetivo Cómo se logra
Confidencialidad opcional Cifrado autenticado con clave derivada de una
contraseña
Integridad Etiqueta de autenticación por bloque, manifiesto
con hashes y firma global
Autoría verificable Firma Ed25519 y huella de la clave pública del autor
Resistencia a archivos hostiles Límites duros, formato binario estricto, validación
por etapas, sin rutas ni nombres de archivo
internos
Sin ejecución El contenedor solo admite tipos de entrada de una
lista cerrada de datos
Compacto y rápido CBOR, compresión y bloques de tamaño fijo
40 / 101

8.2 Familia de archivos
Todos comparten el mismo contenedor; solo cambia el tipo declarado en el encabezado.
Los tipos MIME no están registrados oficialmente; se usan como identificadores propios.
8.3 Modos de uso
Objetivo Cómo se logra
Evolución Número de versión, suite criptográfica por
identificador, extensiones marcadas como críticas
o ignorables
Portátil Mismo archivo en Android, PWA y escritorio
Extensión Contenido Tipo MIME propuesto
.crostep Un proyecto completo (patrón, medios,
ensamble, diseño de PDF)
application/vnd.crostep
.crostpl Plantilla de proyecto o de PDF application/vnd.crostep.template
.crostlib Biblioteca de hilos y puntos personalizados application/vnd.crostep.library
.crostid Identidad pública del autor (clave pública y
perfil); la versión con clave privada va
sellada con contraseña
application/vnd.crostep.identity
Modo Cifrado Firma Uso típico
A. Abierto
firmado
No Sí Patrón gratuito;
cualquiera lo abre y
puede comprobar quién
lo creó
B. Sellado Sí, con contraseña Sí, dentro del
contenido cifrado
Respaldo privado,
borrador, patrón de pago
entregado con su
contraseña
C. Copia de
comprador
Sí, con contraseña
única por comprador
Sí, con identificador
del comprador
Venta directa con
trazabilidad (sección 8.8)
D. Borrador
local
Opcional No Respaldo rápido del
propio usuario
41 / 101

8.4 Estructura del contenedor
Todos los números se guardan en orden de bytes fijo (big-endian).
8.5 Encabezado
Orden Campo Tamaño Descripción
1 Firma de tipo
(magic)
8 bytes Secuencia fija que identifica el
formato y detecta corrupción por
transferencias de texto
2 Versión del
contenedor
2 bytes Versión mayor y menor
3 Banderas 2 bytes Cifrado, firma, compresión; los
bits no definidos deben ser cero
4 Longitud del
encabezado
4 bytes Máximo 4 096
5 Encabezado Variable CBOR canónico con los campos
de 8.5
6 Bloques de datos Variable Secuencia de bloques; cada uno
con longitud de 4 bytes (máximo
1 MiB) y contenido cifrado o claro
con etiqueta
7 Bloque final Variable Marcado como final; permite
detectar truncamiento
8 Bloque de firma 64 bytes más
identificador de clave
Firma Ed25519 sobre el resumen
del encabezado y del manifiesto
(en modo abierto, en claro)
9 Pie 8 bytes Longitud total esperada
Campo Contenido Regla
type Proyecto, plantilla, biblioteca o
identidad
Lista cerrada
suite Identificador de suite criptográfica
(1 = Argon2id, AES-256-GCM, HKDFSHA-256, Ed25519, SHA-256)
Desconocida = rechazo
42 / 101

El encabezado completo se usa como datos autenticados adicionales (AAD) en el cifrado
de cada bloque; modificarlo invalida todo el archivo.
8.6 Suite criptográfica 1
Campo Contenido Regla
kdf Parámetros de Argon2id: memoria,
iteraciones, paralelismo, sal de 16
bytes
Rangos permitidos en 8.6
noncePrefix 4 bytes aleatorios Único por archivo
chunkSize Tamaño de bloque en bytes Entre 64 KiB y 1 MiB
compression Ninguna o deflate Lista cerrada
created Fecha y hora Informativo
meta Título, nombre del autor, huella de
clave, número de piezas, tamaño
estimado
Opcional en modo sellado (el autor
decide si es visible sin contraseña)
critical Lista de extensiones que el lector
debe entender
Desconocida = rechazo
ignorable Extensiones opcionales Desconocida = se ignora
Elemento Especificación
Derivación de clave desde contraseña Argon2id (RFC 9106). Valor por defecto: 64 MiB de
memoria, 3 iteraciones, paralelismo 1, sal aleatoria
de 16 bytes, salida de 32 bytes. Rango aceptado al
leer: de 19 a 256 MiB y de 1 a 10 iteraciones; fuera
del rango se rechaza para evitar agotamiento de
memoria
Subclaves HKDF-SHA-256 a partir de la clave maestra, con
etiquetas distintas para cifrado, autenticación del
encabezado y respaldo
Cifrado de bloques AES-256-GCM con etiqueta de 128 bits
Nonce 12 bytes: prefijo aleatorio de 4 bytes por archivo y
contador de 8 bytes por bloque; nunca se repite
con la misma clave porque cada archivo usa sal y
clave nuevas
43 / 101

La suite está identificada por número para poder añadir una suite 2 (por ejemplo, con
XChaCha20-Poly1305 o criptografía poscuántica) sin romper los archivos existentes.
8.7 Identidad del autor y claves de firma
1. La primera vez que se firma un patrón, la app genera un par de claves Ed25519 en el
dispositivo.
2. La clave privada se guarda en el almacén seguro del sistema (Android Keystore
mediante un complemento de Capacitor); en la PWA se guarda cifrada con una clave
no extraíble o, si el navegador no lo permite, protegida con contraseña.
3. La huella de la clave pública (SHA-256, mostrada en 8 grupos de 4 caracteres) aparece
en el perfil, en el PDF y en la pantalla de importación.
4. Respaldo de identidad: se exporta un .crostid sellado con contraseña que contiene la
clave privada; sin él, perder el teléfono significa perder la identidad.
5. Modelo de confianza: confianza en el primer uso, con lista de autores de confianza y
comparación manual de huellas. No se usa una autoridad certificadora porque implica
costos.
6. Rotación: una clave nueva se acompaña de una declaración firmada con la clave
anterior que la avala.
Elemento Especificación
Datos asociados (AAD) Resumen del encabezado, índice del bloque y
marca de bloque final; impiden reordenar, duplicar
o truncar
Hash SHA-256 para manifiesto, medios y huella de clave
Firma Ed25519 (RFC 8032)
Aleatoriedad Generador criptográfico del sistema operativo,
nunca Math.random
Política de contraseña Mínimo de 10 caracteres y máximo de 128, sin
reglas de composición, con comparación contra
una lista local de contraseñas comunes y
generador de frase de contraseña sin conexión,
siguiendo las recomendaciones de NIST SP 800-
63B
Recuperación No existe. Si se olvida la contraseña, el contenido
no se puede recuperar; la app lo advierte antes de
sellar
44 / 101

7. Revocación: si la clave se compromete, el autor publica un aviso firmado en sus
canales; los usuarios pueden marcar la clave como no confiable en su lista local.
Limitación honesta: la firma prueba que el archivo lo creó quien posee la clave y que no se
alteró; no prueba que esa persona sea quien dice ser fuera de la aplicación.
8.8 Venta y protección del contenido
Sin servidor, no es posible impedir que alguien que abrió un patrón lo copie. CROSTEP
ofrece medidas de disuasión y trazabilidad, no un candado absoluto.
8.9 Contenido del archivo (carga útil)
Medida Qué hace Límite
Sellado con contraseña
por comprador
La app genera una copia con
una contraseña única para
cada compra
El comprador puede compartir
contraseña y archivo
Identificador de
comprador firmado
El encabezado lleva un código
de compra firmado por el
autor
Un editor puede quitarlo si
abre y reexporta sin firma
Marca de agua en PDF Texto visible discreto y
metadatos con el código de
compra
No impide capturas
Licencia embebida La licencia aparece en el
archivo y en el PDF
Es contractual, no técnica
Clave de licencia de
plataforma
Se aprovecha la protección y
las descargas de la tienda de
venta
Depende de la tienda
Entrada Tipo Contenido
manifest Obligatoria Lista de entradas con identificador, tipo, tamaño,
SHA-256 y formato
pattern Obligatoria Proyecto en CBOR canónico según el modelo 3.0
media 0 a 60 Imágenes WebP, JPEG o PNG
thumbnail 0 o 1 Miniatura de hasta 256 px
pdfAssets 0 a 10 Logotipo y fuentes con licencia permitida
45 / 101

No existen nombres de archivo ni rutas dentro del contenedor: cada entrada se identifica
por un número. Se descartan por completo las entradas de tipos que no estén en esta lista
cerrada.
8.10 Proceso de importación
El proceso corre en un worker aislado; cualquier fallo en cualquier etapa descarta el
archivo y no deja datos parciales.
1. Comprobar el tamaño del archivo (máximo 50 MB) y que el contenido llegue por un
identificador de contenido, no por una ruta arbitraria.
2. Leer la firma de tipo, la versión y las banderas; rechazar bits desconocidos.
3. Leer y decodificar el encabezado con CBOR estricto: sin claves duplicadas, sin
etiquetas no permitidas, profundidad máxima de 12.
4. Comprobar la suite y que los parámetros de derivación estén dentro de rango.
5. Si está sellado, pedir la contraseña; derivar la clave con límite de tiempo y memoria.
6. Descifrar bloque por bloque, verificando la etiqueta de cada uno antes de usar su
contenido; llevar la cuenta total de bytes.
7. Descomprimir en flujo con tope de salida (200 MB y relación máxima 100 a 1).
8. Decodificar el manifiesto y comprobar que los hashes y tamaños coincidan con las
entradas.
9. Validar el proyecto contra el esquema: tipos, rangos, longitudes, enumeraciones,
campos desconocidos.
10. Validar la semántica: referencias existentes, sin ciclos en el ensamble, conteos dentro
de límites, colores válidos, URLs solo https.
11. Validar los medios: comprobar el formato real por su contenido (no por la extensión),
límites de dimensiones y de píxeles, decodificar con un decodificador seguro y
reencodificar para eliminar metadatos (ubicación, datos de cámara) y cualquier carga
incrustada.
12. Verificar la firma y calcular la huella; clasificarla como de confianza, desconocida,
cambiada respecto de un autor conocido, o inválida.
13. Mostrar la pantalla de vista previa de importación con el resumen y las advertencias.
14. Solo si el usuario acepta, escribir todo en una única transacción de base de datos, con
identificadores nuevos si hay conflicto.
Entrada Tipo Contenido
signatureInfo Opcional Datos del autor y de la clave
46 / 101

8.11 Proceso de exportación
1. Validar el modelo y mostrar errores pendientes.
2. Reencodificar medios y calcular hashes.
3. Serializar a CBOR canónico, construir el manifiesto y comprimir.
4. Si es sellado, derivar la clave y cifrar por bloques.
5. Firmar el resumen del encabezado y del manifiesto.
6. Escribir en un archivo temporal, releerlo, verificarlo por completo y solo entonces
moverlo al destino elegido.
7. Registrar la exportación en el historial del proyecto, sin guardar contraseñas.
8.12 Extensibilidad y compatibilidad
Versión mayor distinta: se rechaza con instrucción de actualizar. Versión menor mayor:
se abre si no hay extensiones críticas desconocidas.
Las nuevas funciones se añaden como extensiones ignorables o críticas.
Cada versión publicada conserva sus archivos de prueba para comprobar
compatibilidad hacia atrás.
8.13 Exportaciones legibles y portabilidad
Para el derecho de portabilidad y la interoperabilidad se ofrece, aparte, una exportación
legible de los datos del usuario (JSON y CSV) y las imágenes originales. No es el formato
principal. En las celdas CSV que empiecen por =, +, - o @ se antepone un carácter que
evita que las hojas de cálculo las interpreten como fórmulas (inyección de fórmulas).
8.14 Asociación de archivos
Plataforma Mecanismo
Android Filtro de intención para ver archivos .crostep por
tipo MIME y extensión; solo se acepta lectura por
identificador de contenido; la app no solicita
acceso amplio al almacenamiento
Escritorio (Chrome) Manejo de archivos de la PWA
iOS (PWA) No admite asociación; se usa el selector de
archivos
47 / 101

8.15 Por qué no JSON ni ZIP simple
8.16 Pruebas de conformidad del formato
Vectores de prueba oficiales: archivos válidos de cada modo y versión con sus
resultados esperados.
Banco de archivos hostiles: encabezados gigantes, parámetros de Argon2 extremos,
bloques truncados, etiquetas alteradas, manifiestos con hashes falsos, entradas
desconocidas, CBOR con claves duplicadas, medios disfrazados, relación de
compresión extrema.
Pruebas de propiedades: cualquier proyecto válido exportado e importado vuelve
idéntico; cualquier alteración de un solo bit se detecta.
Fuzzing continuo del lector con entradas aleatorias y mutadas.
