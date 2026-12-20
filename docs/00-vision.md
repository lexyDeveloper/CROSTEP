<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 1. Visión, propósito y principios del producto

CROSTEP es una aplicación móvil, ligera y sin costo de operación, para registrar, visualizar
en 3D, proteger, exportar y vender patrones de crochet, con el teléfono como herramienta
principal de trabajo.
1.1 Declaración de visión
Que cualquier persona que teje pueda crear un patrón completo desde el celular (piezas,
colores, hilos, accesorios, pasos y fotografías), verlo armado en 3D antes de tejerlo,
guardarlo en un archivo propio y seguro, y publicarlo en PDF profesional o en una tienda,
sin pagar suscripciones ni depender de un servidor.
1.2 Problema que resuelve
Los patrones se escriben a mano, en notas del teléfono o en documentos de texto sin
estructura. Contar puntos por vuelta a mano produce errores frecuentes.
No existe una forma cómoda de ver cómo quedará una pieza o cómo se unen varias
piezas antes de tejerlas.
Exportar un patrón vendible (PDF con autoría, paleta de hilos, materiales, medidas y
fotos) exige programas de diseño ajenos al tejido.
Los archivos que se comparten (JSON, PDF, capturas) no se pueden proteger, firmar
ni verificar.
Las herramientas completas suelen requerir suscripción o conexión permanente.
1.3 Propuesta de valor
Pilar Qué ofrece Por qué importa
Registro cómodo Captura de vueltas con botones
grandes, símbolos, repeticiones y
sugerencias lógicas
Se teje y se anota con una mano
1 / 101

1.4 Principios de diseño y de ingeniería
1. Primero el teléfono. Cada pantalla se diseña a 360 px de ancho y se opera con el
pulgar. La tableta y la computadora son adaptaciones posteriores.
2. Local primero (local-first). Todo funciona sin internet. La red solo se usa para publicar,
iniciar sesión en tiendas o comprobar actualizaciones, y siempre es opcional.
3. Los datos son del usuario. No hay cuenta obligatoria, ni telemetría por defecto, ni
almacenamiento ajeno. Todo se puede exportar e importar.
4. Seguro por defecto. Todo archivo que entra se trata como hostil hasta que pasa
validación estricta. No se ejecuta nada que venga de un archivo.
5. Ligero. Instalador menor a 25 MB, arranque en frío menor a 2 s en un teléfono de gama
media, y modelos 3D generados por reglas en lugar de mallas pesadas.
6. Un solo modelo de verdad. Un patrón se describe una sola vez (modelo de datos de la
sección 7) y de él se derivan texto, símbolos, 3D, PDF y archivo.
7. Costo cero sostenible. Cada decisión técnica se evalúa contra la restricción de no
pagar hosting, nube ni licencias.
Pilar Qué ofrece Por qué importa
Todas las piezas Piezas ilimitadas con cantidad,
color inicial y tipo de trabajo
(espiral, vueltas cerradas, hileras,
motivos)
Un proyecto real tiene cabeza,
cuerpo, orejas, accesorios
Simulación 3D Visor con rotación, escala y
cambio de hilo o color en vivo
Se detectan errores de forma
antes de tejer
Ensamble Unión de piezas por puntos de
anclaje, con ojos de seguridad,
botones y accesorios
El patrón explica también cómo se
arma
Archivo propio Formato .crostep cifrado, firmado
y validado
Seguridad real, no solo un JSON
PDF profesional Editor de plantillas con portada,
autoría, paleta, materiales y fotos
Listo para compartir o vender
Comercialización Paquete de venta, licencias,
sesión guardada en tiendas y
opción gratuita
Monetizar sin intermediarios
obligatorios
Costo cero Sin servidor propio, sin nube de
pago, sin suscripciones
Viable para un desarrollador
independiente
2 / 101

8. Honestidad técnica. Lo que no se puede garantizar (por ejemplo, impedir copias de un
patrón vendido) se documenta como límite, no se promete.
1.5 Lo que CROSTEP no pretende ser
No es una red social ni un marketplace propio con pagos. La venta ocurre en
plataformas de terceros o por enlaces del propio autor.
No es un simulador físico de tela. El 3D es una representación fiel en proporciones y
conteo de puntos, no una simulación de física.
No sustituye el criterio de quien teje: las sugerencias son ayudas y siempre se pueden
ignorar.
No almacena contraseñas de tiendas. Se usan sesiones autorizadas (sección 12).
1.6 Indicadores de éxito
1.7 Nombre, identidad y alcance de esta documentación
El nombre del producto es CROSTEP (en el prototipo aparece como “Crostep, Diseñador
de Patrones”) y se conserva. Esta documentación es la fuente única de verdad para
construirlo: define qué hacer, con qué herramientas, en qué orden y con qué criterios de
aceptación. No contiene código; contiene especificaciones que pueden entregarse a un
asistente de programación o a un equipo.
Indicador Meta v1.0
Tiempo para registrar un patrón de amigurumi
de 15 vueltas
Menos de 5 minutos
Tamaño del instaladorAndroid Menos de 25 MB
Arranque en frío (teléfono de gama media, 4
GB de RAM)
Menos de 2 s
Cuadros por segundo en el visor 3D con una
pieza de 2 000 puntos
30 o más
Apertura de un archivo .crostep de 5 MB Menos de 1.5 s
Fallos al importar archivos hostiles del banco
de pruebas
0 ejecuciones de código, 0 cierres
inesperados
Costo mensual de operación 0 USD
3 / 101


# 2. Análisis del prototipo, alcance, usuarios y casos de uso

El prototipo entregado (CROSTEP.zip) es una página web de un solo archivo HTML, una
hoja de estilos y un script de unas 1 550 líneas; demuestra bien el núcleo del registro, pero
concentra todo en una pantalla con scroll y guarda datos como JSON sin protección.
2.1 Qué contiene el prototipo
Elemento Qué hace hoy Se conserva como
Catálogo de 13 puntos
con símbolo SVG
Anillo mágico, punto bajo,
aumento, disminución, cadena,
punto deslizado, medio alto,
alto, alto doble, alto triple,
picot, abanico, popcorn; cada
uno con factor de puntos
(aumento = 2, abanico = 3)
Catálogo base ampliado
(sección 6.3)
Modelo multinivel Proyecto, piezas, vueltas,
instrucciones y grupos de
repetición anidados
Modelo de datos v3 (sección
7)
Piezas con pestañas Varias piezas, nombre, cantidad
(x N) y color inicial
Pestaña Piezas del editor
Registro rápido Selector de punto, cantidad,
repeticiones, encadenar
puntos, nota de vuelta
Pantalla Registro
Sugerencia lógica Propone la siguiente vuelta:
anillo de 6, 6 aumentos,
progresión (k pb, 1 aum) x 6,
vuelta recta, disminuciones
Asistente de patrones
(sección 6.5)
Paleta de hilos Lista de hilos con nombre y
color hexadecimal
Biblioteca de hilos (sección
6.7)
Autoría Título, autor, fecha, ganchillo
sugerido, notas
Ficha de autoría firmada
(sección 8)
Vista previa y texto
clásico
Lista editable de vueltas y
versión textual
Vista Registro y Vista Texto
Persistencia localStorage con una sola llave IndexedDB (sección 14)
4 / 101

2.2 Hallazgos que orientan el rediseño
1. Una sola pantalla larga. Tarjetas apiladas obligan a desplazarse entre registro y vista
previa. En el teléfono, el teclado tapa la vista previa. Se resuelve con navegación por
pestañas y un editor de dos zonas (sección 5).
2. Botones de exportación al pie de la página. La exportación, la importación y la autoría
están dispersas entre cabecera y pie. Se agrupan en una pestaña Publicar.
3. Riesgo de inyección al importar. El prototipo toma nombres y colores del JSON
importado y los inserta como HTML en la interfaz (usa innerHTML en 17 puntos). Un
archivo manipulado podría inyectar código en la página. La nueva arquitectura prohíbe
esta práctica (sección 9).
4. Validación mínima del archivo importado. Solo se comprueba la forma general; no hay
límites de tamaño, de profundidad ni de rangos, ni integridad ni firma.
5. Dependencia de un CDN. El PDF depende de una librería externa en línea. La app final
debe funcionar sin conexión, con todas las dependencias empaquetadas.
6. Sin límite de espacio ni versionado. Un solo proyecto activo; no hay biblioteca,
historial, duplicado ni papelera.
7. Conteo de puntos sólido. El cálculo con factores y grupos de repetición es correcto y
se conserva como núcleo del motor.
8. Sugerencias limitadas. Cubre el amigurumi esférico básico; el nuevo asistente debe
cubrir cilindros, conos, discos, óvalos, hileras planas y motivos.
2.3 Usuarios objetivo (personas)
Elemento Qué hace hoy Se conserva como
Exportar e importar JSON global (v2, con migración
desde v1)
Archivo .crostep, con
importador heredado de
JSON
PDF clásico jsPDF desde un CDN, alcance
completo o por pieza, foto
temporal
Motor PDF con plantillas
(sección 11)
Persona Necesidad principal Funciones clave
Tejedora aficionada Anotar lo que inventa para
no perderlo
Registro rápido, contador,
recuperación de proyectos
Diseñadora de
amigurumis
Crear, probar en 3D y
vender patrones
3D, ensamble, PDF con
plantilla, paquete de venta
5 / 101

2.4 Casos de uso principales
1. Crear un proyecto nuevo con título, autor, hilo y paleta.
2. Añadir piezas y registrar sus vueltas con ayuda de sugerencias.
3. Ver la pieza en 3D, cambiar hilo y color, y corregir errores de conteo.
4. Armar el modelo: unir piezas, colocar ojos de seguridad, botones y accesorios.
5. Calcular materiales: metros de hilo por color, centímetros de listón, relleno,
pegamento, silicón.
6. Diseñar el PDF con una plantilla y exportarlo.
7. Guardar el proyecto como archivo .crostep, cifrado o abierto, y firmarlo.
8. Importar un .crostep de otra persona con verificación de integridad y firma.
9. Preparar un paquete de venta y publicarlo en una tienda, o marcarlo como gratuito.
10. Tejer siguiendo un patrón con el modo Tejiendo (contador, avance, temporizador).
2.5 Alcance por versión
Persona Necesidad principal Funciones clave
Tejedor que sigue un
patrón
Seguir vuelta por vuelta sin
perder la cuenta
Modo Tejiendo, contador,
marcadores, pantalla activa
Emprendedora con tienda Publicar en Etsy u otras
tiendas con orden
Sesiones de tienda, plantillas
de listado, licencias
Docente o club de tejido Compartir patrones
gratuitos
Exportación gratuita, licencias
abiertas, firma de autoría
Persona con baja visión o
poca destreza
Usar la app cómodamente Texto grande, contraste alto,
control por voz, botones
amplios
Capacidad v1.0 (MVP
vendible)
v1.5 v2.0
Registro por vueltas, piezas,
paleta, autoría
Sí Sí Sí
Hileras planas y motivos básicos Sí Sí Sí
Visor 3D de piezas redondas Sí Sí Sí
Visor 3D de piezas planas y
mixtas
Parcial Sí Sí
6 / 101

2.6 Supuestos y restricciones
El desarrollador trabaja solo, sin presupuesto: se priorizan herramientas gratuitas y de
código abierto.
El primer destino es Android; iOS se cubre con la versión web instalable (PWA),
porque publicar en la tienda de Apple exige una cuota anual.
No existe servidor propio; cualquier función que parezca necesitarlo se resuelve en el
dispositivo, con archivos o con servicios gratuitos de terceros.
Las políticas y precios de plataformas externas cambian; cada integración debe
verificarse en su documentación oficial antes de implementarse.
