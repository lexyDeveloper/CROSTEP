<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 6. Módulos funcionales

Cada módulo se describe con su propósito, sus datos, sus reglas y sus criterios de
aceptación; el núcleo de todos es un registro de patrón en el que cada punto declara
cuántos puntos consume y cuántos produce, lo que permite comprobar el conteo de
forma automática.
6.1 Tipos de trabajo soportados
6.2 Registro de patrones
Jerarquía: Proyecto → Pieza → Sección (opcional) → Vuelta o hilera → Instrucción → Punto.
Reglas del registro:
Tipo de trabajo Descripción Versión
Espiral Vueltas continuas sin cerrar, típico del
amigurumi
1.0
Vueltas cerradas Cada vuelta termina con punto
deslizado y cadena de subida
1.0
Hileras planas Se gira la labor en cada hilera, con
cadena de giro
1.0
Motivo Cuadros, hexágonos, círculos y flores
en vueltas cerradas
1.0
Tubular o cilíndrico Gorros, mangas, tubos, calcetines 1.5
Cadena base y trabajo a
ambos lados
Óvalos, bases de bolsos, cuerpos
alargados
1.0
Esquemas de símbolos
(charts)
Lectura y edición de diagramas 1.5
Tapiz y cambio de color por
gráfico
Mosaico, jacquard, pixel art 1.5
Esquina a esquina (C2C), filet Patrones de cuadrícula 2.0
Tunecino Gancho tunecino con pasadas de ida y
vuelta
2.0
Combinación con otras
técnicas
Bordado, fieltro, tela, alambre 1.0 como
accesorios
25 / 101

1. Cada pieza tiene un tipo de trabajo, un inicio (anillo mágico, cadena base, anillo de
cadenas, cadena sin nudo) y un color inicial.
2. Cada vuelta puede contener instrucciones simples y grupos de repetición con
anidamiento limitado a 3 niveles.
3. Se admite un rango de vueltas iguales (por ejemplo, V7 a V12: 36 pb) guardado como
una sola entrada con número inicial y final; el visor 3D y el PDF la expanden.
4. Cada instrucción declara dónde se teje (en el siguiente punto, en el mismo punto, en el
anillo, en el espacio de cadenas, alrededor de un poste) y con qué hebra (ambas, solo
delantera, solo trasera).
5. Cada vuelta puede declarar su conteo final esperado, por ejemplo (36). El motor lo
compara con el calculado.
6. Cada vuelta admite acciones no tejidas: cambiar de color, cortar hilo, marcar punto,
rellenar, cerrar, coser, bordar.
7. Las piezas tienen cantidad (x N); las que forman pares pueden marcarse como
simétricas para que el ensamble genere la copia espejo.
Modelo de conteo (mejora sobre el prototipo): cada punto del catálogo declara dos
números, los puntos que consume de la vuelta anterior y los puntos que produce. Un
aumento consume 1 y produce 2; una disminución consume 2 y produce 1; un punto bajo
consume 1 y produce 1; una cadena de la vuelta consume 0 y produce 1. La suma de
consumidos debe coincidir con los producidos por la vuelta anterior. Así se detectan
vueltas que sobran o faltan puntos.
6.3 Catálogo de puntos y acciones
El catálogo es una tabla de datos versionada (no código), extensible por el usuario con
puntos personalizados. Cada entrada tiene: identificador estable, nombre en cada idioma,
abreviaturas en español, inglés US e inglés UK, símbolo SVG, consumidos, producidos,
altura relativa, anchura relativa, factor de consumo de hilo y categoría.
Categoría Puntos y acciones (versión 1.0) Ampliación (1.5 y 2.0)
Inicio Anillo mágico, anillo de cadenas,
cadena base, cadena sin nudo
Inicio tubular, inicio elástico
Base Cadena, punto deslizado, punto
bajo, punto medio alto, punto alto,
punto alto doble, punto alto triple
Alto cuádruple y superiores
Cambio de
cantidad
Aumento, disminución, disminución
invisible, aumento doble
Aumentos y disminuciones por
hebra
26 / 101

Equivalencias de terminología (se almacena el identificador, no el nombre):
La confusión entre terminología US y UK es una fuente común de errores; por eso el
proyecto declara su terminología y el PDF imprime una nota de equivalencias.
6.4 Analizador de notación (modo texto rápido)
Permite escribir o pegar un patrón como texto y convertirlo en instrucciones
estructuradas, sin ejecutar nada.
Categoría Puntos y acciones (versión 1.0) Ampliación (1.5 y 2.0)
Agrupados Abanico o concha, punto picot,
popcorn, racimo (cluster), punto
burbuja (puff), bobble
Cangrejo, trenzas, espigas
Texturas Hebra delantera, hebra trasera,
poste delantero, poste trasero,
punto musgo, punto lino
Relieve en waffle, bucle (loop
stitch), bullion
Color Cambio de color, llevar el hilo, cortar
y unir hilo
Intarsia, jacquard
Operaciones Marcar punto, rellenar, cerrar vuelta,
cerrar pieza, coser, bordar, pegar
Aplicar relleno por zonas
Identificador Español (LatAm) Español
(España)
Inglés US Inglés UK
sl punto deslizado
(pd)
punto raso slip stitch (sl st) slip stitch (sl
st)
sc punto bajo (pb) punto bajo single crochet (sc) double crochet
(dc)
hdc punto medio alto
(pma)
media vareta half double
crochet (hdc)
half treble
(htr)
dc punto alto (pa) vareta double crochet
(dc)
treble (tr)
tr punto alto doble
(pad)
vareta doble treble crochet (tr) double treble
(dtr)
dtr punto alto triple
(pat)
vareta triple double treble (dtr) triple treble
(ttr)
27 / 101

Reglas de seguridad del analizador: longitud máxima por línea de 500 caracteres, 2 000
líneas por pegado, profundidad de paréntesis 3, repeticiones máximas 1 000, sin
expresiones regulares con retroceso exponencial, y resultado siempre presentado como
vista previa editable antes de guardar. Los errores se muestran con la posición exacta y
una sugerencia (“no reconozco ‘pbj’; ¿quisiste decir ‘pb’?”).
6.5 Asistente de formas y sugerencias lógicas
Amplía la sugerencia del prototipo (esfera de base 6) a un generador de formas.
Construcción Ejemplos aceptados
Punto con cantidad 6 pb, 6pb, 6 sc, aum
Grupo con repetición (3 pb, aum) x 6, 3 pb, aum repetir 6 veces, [3 pb,
aum] x 6
Rango de vueltas V7-V12: 36 pb; R7-R12: 36 sc
Conteo final (36), [36], = 36 pts
Cambio de color cambiar a rojo, change to red, {rojo}
Hebra HD, HT, BLO, FLO
Notas texto entre llaves o después de un punto y coma
Acciones marcar, rellenar, cortar hilo, cerrar
Forma Parámetros Resultado
Esfera y
semiesfera
Diámetro, tensión Aumentos hasta el ecuador, vueltas
rectas, disminuciones
Cilindro Diámetro, altura Base en disco, vueltas rectas
Cono y cono
truncado
Diámetro mayor y menor,
altura
Aumentos o disminuciones distribuidos
Disco Diámetro Aumentos regulares en cada vuelta
Óvalo Largo, ancho Cadena base y trabajo a ambos lados
Gota u orejas Largo, ancho, punta Aumentos y disminuciones por tramos
Rectángulo plano Ancho, alto Cadena base y hileras
28 / 101

Fórmulas base, con la tensión del proyecto (anchura y altura de un punto medidas en una
muestra):
S = \frac{2\pi r}{w}, \qquad V = \frac{h}{a}
Donde S es el número de puntos de una vuelta, r el radio de esa vuelta, w la anchura de un
punto, V el número de vueltas, h la altura y a la altura de un punto. El asistente redondea al
múltiplo más cercano del número base de aumentos, distribuye los cambios de forma
uniforme y escalona su posición entre vueltas para evitar la forma de polígono. El
resultado siempre es una propuesta que el usuario puede editar.
6.6 Validaciones del patrón
Los errores no impiden guardar ni exportar a borrador, pero sí marcan el proyecto como
“con errores” y lo impiden al exportar un paquete de venta.
Código Severidad Regla
V01 Error Una vuelta consume más o menos puntos de los
que produjo la anterior
V02 Aviso El conteo final declarado no coincide con el
calculado
V03 Aviso Cambio brusco de tamaño entre vueltas contiguas
(más del doble)
V04 Error Un color usado no existe en la paleta
V05 Aviso Pieza sin cierre (no termina en cerrar, coser o
rellenar)
V06 Aviso Pieza que no se une a ninguna otra y no es el
cuerpo principal
V07 Error Accesorio colocado fuera de la superficie de una
pieza
V08 Info Hilos de la paleta no usados
V09 Aviso Tensión sin declarar; el 3D y los materiales usarán
valores por defecto
V10 Error Referencias rotas entre ensamble y piezas
29 / 101

6.7 Materiales, hilos y herramientas
Biblioteca de hilos (global del usuario): marca, nombre, fibra, categoría de grosor (0 a 7),
metros y gramos por madeja, nombre del color, código de color hexadecimal, lote, foto
opcional y existencias.
Paleta del proyecto: subconjunto de la biblioteca con un alias por hilo (“ColorA”, “Color
B”) y rol (principal, secundario, detalle, relleno). Un mismo color puede vincularse a un tipo
de hilo; el PDF imprime ambos.
Herramientas y accesorios:
Cálculo de consumo de hilo: se estima sumando los puntos de cada color multiplicados
por un factor de longitud según el tipo de punto y el gancho. Los factores iniciales son
valores aproximados de referencia (el punto bajo es 1.0; los altos consumen más) y se
calibran con una muestra: el usuario mide la longitud consumida por 20 puntos bajos y la
app ajusta todos los factores proporcionalmente. El resultado se redondea hacia arriba
con un margen configurable (10 % por defecto) y se convierte en madejas según los
metros por madeja. El resultado se etiqueta como estimación.
Tabla de materiales automática: suma por categoría todo lo declarado en piezas y
ensamble (por ejemplo, 2 ojos más 2 ojos de otra pieza dan 4), y la entrega ordenada para
el PDF.
Tipo Campos Ejemplos
Gancho Medida en mm, material, etiqueta 2.5 mm de acero
Ojos de
seguridad
Diámetro en mm, cantidad, color, tipo
(con traba, de pegar)
2 ojos de 8 mm
Botones Diámetro, cantidad, agujeros 2 botones de 15 mm
Relleno Tipo, gramos estimados Fibra de poliéster, 40 g
Listón o cinta Largo en cm, ancho, color 35 cm de listón de 6 mm
Adhesivos Tipo, uso Pegamento textil, silicón en
barra o líquido
Fieltro y tela Dimensiones, color 5 × 5 cm de fieltro negro
Alambre o
estructura
Longitud, calibre 20 cm de alambre
Otros Marcadores, aguja lanera, tijeras,
alfileres, cascabeles
Texto libre con cantidad y
unidad
30 / 101

6.8 Ensamble y accesorios
Puntos de anclaje: cada pieza define anclajes mediante la vuelta, el punto de esa vuelta (o
un ángulo alrededor de la pieza) y un desplazamiento. Cada anclaje tiene una normal que
indica hacia dónde sale la superficie.
Uniones: una unión relaciona un anclaje de una pieza hijo con un anclaje de una pieza
padre y define tipo (coser, tejer unido, pegar, encajar), rotación, inclinación, escala,
número de puntos que se cosen, y orden en la secuencia de armado. Las piezas con
cantidad mayor que uno o simétricas generan sus copias con espejo.
Accesorios: cada accesorio se coloca en un anclaje de una pieza con posición (vuelta y
punto), separación respecto a otro accesorio (por ejemplo, ojos separados 6 puntos),
orientación y tamaño. Tipos: ojos de seguridad, botones, nariz, fieltro, listón o lazo,
bordado (líneas y puntos), cabello o flecos, cascabel y piezas personalizadas.
Resultado en el patrón: el ensamble genera texto automático (“Coloca los ojos entre las
vueltas 12 y 13, separados por 6 puntos”), una lista ordenada de pasos y una vista
explosionada del conjunto.
6.9 Pasos y fotografías
Los pasos narrativos pueden contener texto, una captura 3D con la cámara guardada, una
foto del usuario y avisos (precaución, consejo, importante). Las fotos se reducen al
importarlas (máximo 1 600 px de lado largo, formato WebP o JPEG) y se almacenan dentro
del proyecto con su texto alternativo.
6.10 Esquemas de símbolos
Para piezas redondas se genera un esquema circular; para piezas planas, una
cuadrícula por hileras.
Cada símbolo proviene del catálogo y se dibuja en SVG; las repeticiones se agrupan
con corchetes.
Se exporta como imagen vectorial al PDF y se puede ampliar en pantalla con pellizco.
En la versión 1.5 el esquema es editable; en 1.0 es de lectura.
6.11 Historial, versiones y plantillas
Historial de acciones: deshacer y rehacer de 100 pasos por sesión.
Versiones: instantáneas automáticas al exportar y manuales con nombre; se puede
comparar dos versiones y restaurar una.
Plantillas de proyecto: esfera, cuerpo con cabeza y extremidades, cuadro de la
abuela, gorro, flor, aplique plano, llavero. Un proyecto puede guardarse como plantilla
propia.
31 / 101

Papelera: los proyectos eliminados se conservan 30 días.
6.12 Importación desde otras fuentes


# 7. Modelo de datos completo

Todo lo que la aplicación guarda, muestra, exporta o dibuja se deriva de un único modelo
versionado (esquema 3.0) con identificadores aleatorios, límites de tamaño en cada
campo y reglas de integridad referencial.
7.1 Convenciones generales
Fuente Estado
Archivo .crostep Versión 1.0
JSON del prototipo (v1 y v2) Versión 1.0, con conversión y
advertencia
Texto pegado Versión 1.0, con el analizador de
notación
Imagen o PDF de un patrón propio con
reconocimiento de texto en el dispositivo
Versión 2.0, opcional
Convención Regla
Identificadores Aleatorios de 128 bits generados con el generador
criptográfico del sistema, nunca derivados de la
hora ni de contadores
Fechas ISO 8601 en UTC, solo fecha o fecha y hora según el
campo
Texto Unicode normalizado en forma NFC; se eliminan
caracteres de control y de dirección bidireccional;
longitudes máximas por campo
Colores Entero de 24 bits (RGB), nunca texto libre
Unidades Longitudes en milímetros enteros y pesos en
gramos, convertidos en pantalla según preferencia
Enumeraciones Siempre por identificador estable (“sc”, “dc”) y no
por etiqueta traducida
32 / 101

7.2 Entidades principales
Proyecto (Pattern)
Convención Regla
Campos desconocidos Se descartan al importar y se registran en el
informe de importación
Referencias Por identificador; si una referencia no existe, el
archivo es inválido
Idioma Código BCP 47 por proyecto; textos libres con una
etiqueta de idioma opcional
Campo Tipo Límite o regla
id Identificador Obligatorio
schemaVersion Entero Obligatorio; solo hacia adelante
title Texto 1 a 120 caracteres
subtitle Texto Hasta 160
description Texto Hasta 4 000
category Enumeración amigurumi, prenda, hogar, accesorio,
juguete, otro
difficulty Entero 1 a 5
status Enumeración borrador, pruebas, terminado, publicado
language,
terminology
Código, enumeración es, en; us, uk, es-lat, es-es
authorId Referencia Al perfil de autor
license Referencia A la licencia
gauge Objeto Puntos y vueltas por 10 cm, gancho, hilo
de la muestra
finishedSize Objeto Alto, ancho, fondo en mm, con el hilo
indicado
tags Lista de texto Hasta 20 etiquetas de 30 caracteres
33 / 101

Perfil de autor (AuthorProfile)
La clave privada nunca forma parte del modelo exportable (sección 8.7).
Pieza (Piece)
Campo Tipo Límite o regla
createdAt,
updatedAt
Fecha y hora Obligatorios
palette Lista de entradas de
paleta
Hasta 24
pieces Lista de piezas Hasta 200
materials Lista de materiales Hasta 100
assembly Objeto de ensamble Uniones y colocaciones
steps Lista de pasos Hasta 200
media Lista de medios Hasta 60
pdfDesign Diseño de PDF Opcional
commerce Datos de venta Opcional
Campo Tipo Regla
id Identificador Estable entre proyectos
displayName Texto 1 a 80; nombre público o marca
contact Texto Opcional; correo o red social, 120
website URL Opcional, solo https
logo Medio Opcional, hasta 200 KB
publicKey 32 bytes Clave pública Ed25519 para verificar firmas
bio Texto Hasta 500
Campo Tipo Regla
id, name Identificador, texto Nombre de 1 a 60 caracteres
quantity Entero 1 a 99
34 / 101

Vuelta o hilera (Round)
Instrucción (Instruction) — tres variantes
Definición de punto (StitchDef)
Campo Tipo Regla
mirrored Booleano Genera copia en espejo
workType Enumeración spiral, joined, rows, motif, tube, oval
startType Enumeración magicRing, chainRing, foundationChain, chainless
startColor Referencia Entrada de paleta
rounds Lista de vueltas Hasta 2 000
anchors Lista de anclajes Hasta 50
shape Objeto opcional Parámetros del asistente de formas
notes Texto Hasta 1 000
stuffing Objeto Cantidad y momento
Campo Tipo Regla
number, numberEnd Enteros Rango de vueltas iguales; numberEnd opcional
instructions Lista Hasta 200 instrucciones
expectedCount Entero opcional Conteo declarado
note Texto Hasta 300
turnChain Entero Cadena de giro en hileras planas
direction Enumeración Derecha o revés, en hileras planas
Variante Campos
Punto stitchId, count (1 a 999), colorRef, placement, loop
(ambas, delantera, trasera)
Grupo repeat (1 a 999), items (lista de instrucciones,
anidamiento máximo de 3)
Acción actionId (cambiar color, cortar, marcar, rellenar,
cerrar, coser, bordar), parámetros acotados
35 / 101

Hilo (Yarn) y entrada de paleta (PaletteEntry)
Material (Tool y accesorios)
Campo Significado
id Identificador estable
names, abbreviations Por idioma y terminología
symbol Identificador de símbolo SVG
consumes, produces Puntos que consume y produce
heightFactor, widthFactor Proporciones relativas al punto bajo para el 3D
yarnFactor Consumo relativo de hilo
category Categoría del catálogo
builtin Verdadero si viene de la aplicación; los
personalizados son falsos
Entidad Campos
Hilo id, marca, nombre, fibra, categoría de grosor 0 a 7,
metros por madeja, gramos por madeja, nombre de
color, color RGB, lote, textura (identificador),
existencias, foto opcional
Entrada de paleta id, alias (“ColorA”), hiloRef, color RGB del proyecto
(puede diferir del hilo), rol, metros calculados
36 / 101

Ensamble: anclaje, unión y colocación
Paso, medio, licencia, venta y diseño de PDF
Campo Regla
kind Gancho, ojo de seguridad, botón, relleno, listón,
adhesivo, fieltro, alambre, marcador, aguja, otro
name, spec Texto corto con la especificación (mm, tipo)
quantity y unit Cantidad con unidad (pieza, cm, g, ml, par)
color Color RGB opcional
usedIn Lista de referencias a piezas o colocaciones
purchaseHint Texto opcional; nunca enlaces ejecutables, solo
texto
Entidad Campos
Anclaje (Anchor) id, pieceRef, roundNumber, stitchIndex o ángulo,
offset, normal calculada
Unión (Join) id, childAnchor, parentAnchor, joinType, rotación y
escala acotadas, puntos cosidos, orden
Colocación (Placement) id, materialRef, anchorRef o pieza y vuelta,
separación, orientación, tamaño en mm
Entidad Campos
Paso (Step) id, título, texto, medioRef, cámaraGuardada, tipo de
aviso, orden
Medio (Media) id, tipo (imagen, captura 3D), formato (webp, jpeg,
png), ancho y alto, bytes, texto alternativo, hash
SHA-256
Licencia (License) id, tipo (uso personal, personal y venta de
productos terminados, comercial con atribución,
CC BY, CC BY-NC, dominio público personalizado),
texto, año, titular
37 / 101

7.3 Límites globales del modelo
Superar un límite rechaza el archivo con un mensaje claro; no se intenta “recortar” el
contenido.
7.4 Almacenamiento local(IndexedDB)
Entidad Campos
Venta (Commerce) modo (gratuito, de pago, donación), precio
sugerido y moneda, listados por tienda (id externo,
estado, última publicación), texto de listado,
etiquetas
Diseño de PDF plantilla base, páginas, bloques, tamaño de página,
márgenes, fuentes, estilos (sección 11)
Límite Valor
Tamaño máximo de un archivo .crostep al abrir 50 MB
Tamaño máximo descomprimido 200 MB (y relación máxima de 100 a 1)
Medios por proyecto 60, con 5 MB cada uno y 40 MB en total
Puntos totales por proyecto 2 000 000
Puntos por vuelta 5 000
Profundidad de anidamiento 3 niveles de grupos
Cadena de texto más larga 4 000 caracteres
Profundidad máxima de la estructura binaria 12 niveles
Almacén Contenido Índices
projects Proyecto sin los medios binarios id, título, estado, actualizado,
etiquetas
media Blobs de imágenes con hash id, proyecto, hash
yarns Biblioteca de hilos id, marca, color
stitchdefs Puntos personalizados id
templates Plantillas de proyecto y de PDF id, tipo
38 / 101

Las claves privadas y los secretos van en el almacén seguro del sistema (sección 9.8), no
en IndexedDB.
7.5 Migraciones
Las migraciones son funciones puras de una versión a la siguiente, probadas con
archivos de ejemplo de cada versión.
Un archivo de una versión mayor a la que entiende la app se rechaza con el mensaje
“actualiza CROSTEP para abrir este archivo”.
Antes de migrar un proyecto existente se crea una instantánea de respaldo.
7.6 Correspondencia con el prototipo
Almacén Contenido Índices
snapshots Versiones de proyectos proyecto, fecha
trash Proyectos eliminados con fecha de
caducidad
id, caducidad
settings Preferencias clave
authors Perfiles de autor sin clave privada id
progress Seguimiento del modo Tejiendo proyecto, pieza
Campo del prototipo (JSON v1 y v2) Campo del modelo 3.0
autoria.titulo Proyecto.title
autoria.autor AuthorProfile.displayName
autoria.fecha Proyecto.createdAt
autoria.ganchillo Material de tipo gancho y gauge.hook
autoria.notas Proyecto.description
paletaHilos[id, nombre, hex] PaletteEntry y Yarn (el nombre pasa a alias y
nombre de hilo; hex a color RGB)
piezas[].nombre, cantidad Pieza.name, quantity
piezas[].colorInicialId Pieza.startColor
vueltas[].numero, nota Round.number, note
39 / 101

Durante la conversión todo texto del archivo heredado pasa por la validación y la
normalización de la sección 9; los colores que no sean hexadecimales válidos se
sustituyen por un color neutro y se reportan.
