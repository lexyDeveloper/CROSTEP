<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 16. Pruebas, calidad, accesibilidad e internacionalización

La calidad se asegura con una pirámide de pruebas centrada en el dominio puro (conteos,
formato, criptografía), pruebas de propiedades y de archivos hostiles, pruebas de interfaz
en teléfono y una auditoría de accesibilidad con el nivel AA de WCAG 2.2 como meta.
16.1 Pirámide de pruebas
Nivel Qué cubre Herramienta Cobertura objetivo
Unitarias Conteo de puntos,
analizador, sugerencias,
formas, materiales,
migraciones
Vitest 95 % del dominio y
del formato
Propiedades Exportar e importar
devuelve lo mismo; el
conteo es coherente
para cualquier patrón
válido; cualquier bit
alterado se detecta
fast-check Propiedades clave
definidas en 16.2
Archivos hostiles
y fuzzing
Lector de formato,
analizador, validadores
Banco propio y
fuzzing de entradas
Sin fallos ni
bloqueos
Componentes Piezas de interfaz
aisladas
Pruebas de
componentes de
Svelte
Componentes
críticos
Extremo a
extremo
Flujos completos en
navegador móvil
emulado
Playwright Flujos de 16.3
Dispositivo real Gestos, rendimiento,
archivos, compartir,
OAuth
Pruebas manuales
guiadas
Antes de cada
versión
Visuales Regresión de capturas
de PDF y de renders
Comparación de
imágenes
Plantillas y vistas
base
88 / 101

16.2 Propiedades que siempre deben cumplirse
1. Para cualquier proyecto válido P, importar(exportar(P)) es igual a P en todos los
modos.
2. Si se altera un solo bit de un archivo sellado, la importación falla sin mostrar contenido.
3. Si se altera un solo bit de un archivo abierto firmado, la firma se declara inválida.
4. La suma de puntos producidos por una vuelta es igual a la suma de puntos
consumidos por la siguiente, o se emite el error V01.
5. Un patrón escrito en texto y analizado produce el mismo modelo que su equivalente
registrado con botones.
6. Convertir la terminología US a UK y de vuelta no cambia el patrón.
7. Ningún texto del modelo aparece sin escapar en la interfaz, en el PDF ni en el CSV.
8. Con las mismas entradas, el modelo 3D es idéntico entre ejecuciones.
16.3 Flujos de extremo a extremo
Nivel Qué cubre Herramienta Cobertura objetivo
Seguridad Lista de 9.12 y MASTG Herramientas y
revisión
Cada versión
Accesibilidad Contraste, lector de
pantalla, tamaño de
texto
Axe y TalkBack Cada versión
N.º Flujo
F01 Crear proyecto, definir paleta, registrar una esfera
con sugerencias, ver el resultado en 3D
F02 Registrar con texto rápido un patrón de 30 líneas y
corregir un error de conteo
F03 Añadir tres piezas, unirlas, colocar ojos y listón, ver
la lista de materiales
F04 Diseñar un PDF desde una plantilla, cambiar
colores y exportarlo
F05 Exportar .crostep sellado, borrar el proyecto,
importarlo y comprobar que es idéntico
F06 Importar un archivo firmado, verificar su huella y
marcar al autor como de confianza
89 / 101

16.4 Banco de archivos hostiles (mínimo)
Encabezado con longitud gigantesca; parámetros de derivación extremos; bloque
truncado; etiqueta alterada; bloques reordenados; manifiesto con hashes falsos; entrada
de tipo desconocido; claves duplicadas; claves proto y constructor; texto de 10 MB;
anidamiento de 10 000 niveles; 5 millones de puntos; compresión 5 000 a 1; imagen de 60
000 por 60 000 píxeles; imagen con metadatos de ubicación; archivo políglota; SVG con
script; URL javascript:; nombres con caracteres bidireccionales; colores con texto;
números negativos, NaN y desbordados; archivo vacío; archivo de la versión futura; JSON
del prototipo con campos maliciosos. Cada caso debe terminar en rechazo o saneamiento
con mensaje claro, sin cierre inesperado ni consumo excesivo.
16.5 Accesibilidad
N.º Flujo
F07 Importar archivos hostiles y comprobar rechazos
claros
F08 Conectar una tienda de prueba por OAuth, crear
un borrador y desconectar
F09 Usar el modo Tejiendo con contador durante 20
vueltas, cerrando y abriendo la app
F10 Restaurar un proyecto desde un respaldo tras
borrar los datos
Área Requisito
Contraste Texto y controles con al menos 4.5 a 1 (3 a 1 para
texto grande y componentes) en todos los temas
Tamaño de objetivos Mínimo 48 × 48 px
Escala de texto Hasta 200 % sin pérdida de contenido
Lector de pantalla Etiquetas, roles y orden de foco en todos los
controles; anuncios al guardar una vuelta o
encontrar un error
Color Ningún significado transmitido solo por color: los
hilos llevan nombre y código; los errores llevan
icono y texto
90 / 101

16.6 Internacionalización y localización
Idiomas de interfaz: español (México y neutro) e inglés en la versión 1.0; portugués y
francés en la 1.5; otros por contribución.
Todo texto de la interfaz vive en archivos de traducción; ninguna cadena visible está
escrita dentro del código.
Plurales, género y orden de palabras con reglas de formato de mensajes estándar (ICU
MessageFormat) o equivalente ligero.
Números, fechas y monedas con las API de internacionalización del navegador.
Unidades: centímetros o pulgadas, gramos u onzas, según preferencia.
Terminología de puntos independiente del idioma de la interfaz (sección 6.3).
Texto con derecha a izquierda no se soporta en 1.0; se marca como futuro.
Las traducciones se validan con una prueba que detecta claves faltantes y
marcadores de posición alterados.
16.7 Criterios de calidad para publicar
Área Requisito
Alternativas al gesto Toda acción de arrastrar tiene alternativa con
botones; el visor 3D ofrece botones de giro y
acercamiento
Movimiento Opción de reducir animaciones; sin destellos
Entrada Soporte de teclado físico y de control por voz del
sistema
3D Descripción textual del modelo y tabla de
dimensiones como alternativa
PDF Texto real, idioma, título, marcadores y exportación
en texto plano
Cognitiva Lenguaje sencillo, pasos cortos, ayudas
contextuales y deshacer en todo
Criterio Umbral
Pruebas automáticas 100 % en verde
Fallos conocidos de gravedad alta 0
Seguridad Lista 9.12 completa
91 / 101
