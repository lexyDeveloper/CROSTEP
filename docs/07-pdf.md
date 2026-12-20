<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 11. Exportación a PDF y editor de plantillas

El PDF se compone en el dispositivo a partir de bloques ligados a los datos del patrón
(autor, paleta, materiales, piezas, ensamble, renders 3D), sobre una plantilla base o un
diseño propio hecho con un editor visual de páginas pensado para el teléfono.
11.1 Dos caminos de diseño
En ambos casos el resultado puede guardarse como plantilla propia (.crostpl) para
reutilizarla en otros proyectos.
11.2 Información obligatoria y recomendada en el PDF
Criterio Medida
Rendimiento 30 fotogramas por segundo en un teléfono de
gama media con un conjunto de 5 piezas y 8 000
puntos
Memoria Menos de 150 MB de memoria del proceso en el
visor
Interacción Cambio de color reflejado en menos de 100 ms
Robustez Prueba con piezas de 0, 1 y 2 000 vueltas sin fallo
Coherencia El mismo proyecto produce el mismo modelo en
cada apertura
Camino Para quién Cómo funciona
Plantilla
base
Quien quiere un resultado
rápido
Se elige una plantilla, se ajusta color, fuentes
y páginas con unos toques y se exporta
Desde cero Quien quiere identidad
propia
Se parte de páginas vacías y se añaden
bloques de la biblioteca con ayudas de
diseño
Elemento Obligatorio Detalle
Título y portada Sí Nombre, imagen principal (foto o render
3D), subtítulo
65 / 101

Elemento Obligatorio Detalle
Autor Sí Nombre del diseñador o marca, contacto,
sitio web y huella de la clave de firma
Fecha y versión Sí Fecha de publicación y número de
revisión
Licencia y derechos Sí Qué puede hacer quien compra o
descarga (uso personal, venta de
productos terminados con atribución,
etc.)
Paleta de hilos Sí Muestra del color, alias (“ColorA”),
nombre del color, código hexadecimal,
tipo de hilo vinculado (marca, fibra,
grosor), metros estimados y madejas
Materiales y
herramientas
Sí Gancho, ojos de seguridad, botones,
relleno, centímetros de listón, adhesivos
(pegamento, silicón), fieltro, alambre,
aguja lanera, marcadores, con cantidades
y medidas
Medidas y tensión Sí Tamaño terminado, muestra de tensión
(puntos y vueltas por 10 cm)
Abreviaturas y
terminología
Sí Lista de los puntos usados con el idioma
y la terminología (US o UK) y su
equivalencia
Instrucciones por pieza Sí Vueltas con conteo final y notas
Ensamble Si hay más de una
pieza
Orden de uniones, colocación de ojos y
accesorios con medidas y posición
Imágenes Recomendado Renders 3D por pasos, fotos del trabajo
terminado
Esquemas de símbolos Opcional Diagramas por pieza
Consejos y avisos Opcional Seguridad para niños (ojos de seguridad,
piezas pequeñas), cuidado y lavado
Hoja de contador Opcional Casillas para marcar vueltas
Código QR Opcional Enlace https del autor o de la tienda,
nunca otros esquemas
Créditos Opcional Fotografía, revisión técnica, traducción
66 / 101

11.3 Catálogo de bloques
Bloque Origen de datos Opciones principales
Portada Proyecto, autor,
imagen
Diseño de imagen, posición del título,
insignia de dificultad
Ficha técnica Proyecto Campos visibles, disposición en tabla o
iconos
Paleta e hilos Paleta Muestras grandes o compactas, mostrar
hexadecimal, metros, marca
Materiales y
herramientas
Materiales Agrupar por tipo, casillas para marcar,
columna de cantidad
Abreviaturas Puntos usados Con símbolo, con equivalencias US y UK
Piezas (texto) Piezas Tabla de vueltas o texto corrido, conteos
a la derecha, repetición comprimida
Esquema de símbolos Piezas Circular o cuadrícula, tamaño de símbolo
Ensamble Uniones y
colocaciones
Lista numerada con imágenes opcionales
Paso con imagen Pasos Imagen a un lado o arriba, aviso
destacado
Galería 3D Capturas Cuadrícula de 1 a 6 vistas
Medidas de accesorios Colocaciones Tabla de posiciones y separaciones
Consejos Texto libre Cuadro de aviso
Licencia y créditos Licencia Texto estándar o propio
Hoja de contador Piezas Rejilla de casillas por vuelta
Lista de compras Materiales Totales con margen
Texto libre Usuario Negrita, cursiva, listas, enlaces https
Imagen Usuario Recorte, pie de foto, texto alternativo
Separador y salto de
página
Diseño Mantener bloque junto
67 / 101

Los bloques de datos se actualizan solos cuando cambia el patrón; los bloques libres
conservan lo que el usuario escribió.
11.4 Plantillas incluidas
Parámetros de plantilla: tamaño de página (A4, Carta, A5, media carta), márgenes,
tipografía, escala de texto, tema de color derivado de la paleta, encabezado y pie,
densidad y estilo de tablas.
11.5 Editor visual de páginas (diseñado para móvil)
Plantilla Versión Característica
Clásica 1.0 Texto claro, muy legible, poco color
Visual 1.0 Imágenes grandes y color tomado de la paleta
Compacta 1.0 Dos columnas, menos páginas
Premium de venta 1.5 Portada destacada, galería y página de créditos
Ahorro de tinta 1.5 Sin fondos de color; muestras de hilo con trama y
nombre
Letra grande 1.5 Texto ampliado y alto contraste
Tarjeta de bolsillo 1.5 Una hoja doblada con lo esencial
Cuaderno con contadores 1.5 Piezas con casillas de avance
Zona o herramienta Función
Tira de páginas Miniaturas desplazables; mantener y arrastrar para
reordenar; duplicar o eliminar
Lienzo de página Vista de la página completa con pellizco para
ampliar; los bloques se ven tal como saldrán
Biblioteca de bloques Cajón inferior con búsqueda y categorías; tocar
para añadir
Propiedades del bloque Hoja inferior: visibilidad de campos, tamaño,
alineación, borde, color, espaciado
Diseño automático El motor distribuye los bloques y reparte páginas;
el usuario puede fijar saltos de página
68 / 101

Revisión previa (preflight): texto que desborda; imágenes de baja resolución; falta de
texto alternativo; contraste insuficiente; elementos obligatorios ausentes (autor, licencia,
paleta, materiales); páginas vacías; enlaces no https; conteos que no coinciden;
estimación de tinta alta.
11.6 Canalización de generación
1. Congelar una copia del proyecto y del diseño.
2. Generar capturas 3D necesarias en la calidad elegida.
3. Construir el árbol del documento con los bloques y sus datos.
4. Medir texto con las fuentes incrustadas, repartir en páginas respetando “mantener
junto” y evitando líneas viudas.
5. Dibujar páginas con la biblioteca PDF en un worker, con símbolos de puntos dibujados
como trazos vectoriales (no como fuentes).
6. Incrustar subconjuntos de fuentes y convertir imágenes WebP a JPEG o PNG, que son
los formatos que admite el PDF.
7. Rellenar metadatos: título, autor, tema, palabras clave, idioma, creador (“CROSTEP”
con versión), fecha, identificador del patrón y huella de la clave; añadir marcadores
(outline) por sección y pieza.
8. Verificar el resultado (número de páginas, tamaño, fuentes) y entregarlo al selector
de guardado o a compartir.
11.7 Opciones de exportación
Zona o herramienta Función
Estilo global Colores, tipografía, logotipo y fondo; “kit de marca”
reutilizable
Ajuste a rejilla Alineación y espaciado consistentes con guías
Revisión previa Lista de problemas antes de exportar
Guardar como plantilla Genera un .crostpl con el diseño sin datos del
proyecto
Opción Valores
Alcance Proyecto completo, una o varias piezas, solo
materiales, hoja de contador, solo ensamble
Tamaño A4, Carta, A5, media carta
69 / 101

11.8 Seguridad, accesibilidad y límites honestos del PDF
El generador no emite JavaScript, acciones de lanzamiento, formularios activos ni
recursos externos; los únicos vínculos son anotaciones https con la dirección visible.
El texto del usuario se trata como contenido, nunca como estructura del documento;
las imágenes se reencodifican.
Máximo de 200 páginas y 30 MB por PDF.
La biblioteca elegida no cifra PDF ni genera PDF etiquetado (PDF/UA) en la versión 1.0.
Para proteger contenido se usa el formato .crostep; para accesibilidad se garantiza
texto real seleccionable, idioma, título, marcadores, orden de lectura lógico, colores
identificados por nombre y una exportación alternativa en texto plano.
La firma digital del PDF (PAdES) queda como mejora para la versión 2.0; mientras
tanto, la huella del autor impresa y verificable contra el .crostep actúa como sello.
La paleta siempre identifica cada color con nombre y código, y no solo por tono, para
personas con daltonismo y para impresión en blanco y negro.
11.9 Criterios de aceptación del PDF
Opción Valores
Calidad de imagen Pantalla (150 ppp, archivo ligero) o impresión (300
ppp)
Color Color, escala de grises, ahorro de tinta
Imágenes Con fotos, con renders 3D, con ambos, ninguna
Marca de agua Texto discreto con el código de compra (modo
comprador)
Idioma de etiquetas fijas Español, inglés
Adjuntar .crostep Solo en modo abierto; algunos visores advierten
sobre adjuntos
Nombre del archivo Se sanea (solo letras, números, espacios y . _ -)
Criterio Medida
Velocidad Un PDF de 20 páginas con 6 imágenes se genera en
menos de 5 segundos en gama media
Peso Menos de 5 MB para el caso anterior en calidad de
pantalla
70 / 101
