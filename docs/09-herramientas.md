<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 13. Herramientas adicionales propuestas

Se proponen 34 herramientas que aprovechan el mismo modelo de datos para ahorrar
tiempo al tejer, calcular, vender y conservar el trabajo; las de mayor valor y menor esfuerzo
entran en la versión 1.0, y el resto se reparte entre las versiones 1.5 y 2.0.
Valor y esfuerzo se califican de 1 (bajo) a 3 (alto). Todas funcionan sin conexión y sin
ejecutar código de terceros.
Sin personajes ni marcas con derechos de terceros.
PDF revisado en la vista previa y en un lector externo.
Archivo .crostep exportado y verificado tras reimportarlo.
Precio y comisiones calculados; texto del listado revisado.
Copia de respaldo del proyecto guardada.
Riesgo Mitigación
Una tienda cambia o cierra su API Cada conector está aislado; el nivel 0 siempre
sigue funcionando
Rechazo de la aplicación por una tienda Empezar por el nivel 0 y 1; solicitar acceso
comercial solo cuando haya una versión estable
Cambios en comisiones Valores editables y sin cifras fijas dentro de la
app
Fuga de tokens Almacén seguro, tokens de corta vida,
revocación y desconexión
Phishing de falsas páginas de inicio de
sesión
Navegador del sistema, dominio visible y lista
de dominios permitidos por conector
Copia no autorizada Trazabilidad por comprador y licencias claras
(sección 8.8)
76 / 101

13.1 Mientras se teje
13.2 Cálculo y conversión
N.º Herramienta Qué hace Valor Esfuerzo Versión
H01 Contador de vueltas y
puntos
Varios contadores con nombre,
marcadores, vibración y pantalla
encendida
3 1 1.0
H02 Seguimiento de avance por
pieza
Marca de la vuelta actual, tiempo
invertido y porcentaje
3 1 1.0
H03 Avisos de cambio de color y
de relleno
Recordatorio en la vuelta
correspondiente
2 1 1.0
H04 Control por voz “Siguiente”, “Atrás”, “Repite”; usa el
reconocimiento de voz del sistema
2 2 1.5
H05 Lectura en voz alta del
patrón
Voz del sistema para leer la vuelta
actual
2 1 1.5
H06 Recordatorio de pausas Aviso suave para descansar manos y
vista
1 1 1.5
H07 Cuaderno de muestras Registro de muestras de tensión con
gancho, hilo y medidas
2 1 1.0
H08 Seguir un patrón importado Abrir un .crostep ajeno en modo
Tejiendo sin editarlo
3 1 1.0
N.º Herramienta Qué hace Valor Esfuerzo Versión
H09 Distribuidor de aumentos y
disminuciones
Reparte N cambios en M puntos y
propone la secuencia
3 1 1.0
H10 Escalador de patrón Cambia el tamaño final y recalcula
vueltas y puntos según la tensión
3 3 1.5
H11 Sustitución de hilo Sugiere equivalencias por grosor,
metraje y fibra
2 2 1.5
H12 Calculadora de hilo y madejas Metros por color y madejas
necesarias, con margen
3 2 1.0
H13 Calculadora de cadena base Largo de cadena según tensión y
ancho deseado
2 1 1.0
H14 Conversor de terminología US, UK, español de Latinoamérica y
de España
3 1 1.0
H15 Conversor de medidas Centímetros y pulgadas, gramos y
onzas, ganchos en mm, letras y
números
2 1 1.0
H16 Estimador de relleno Gramos aproximados según volumen
de la pieza
2 2 1.5
77 / 101

13.3 Hilos, color y diseño
13.4 Publicación y venta
N.º Herramienta Qué hace Valor Esfuerzo Versión
H17 Guía de grosores Categorías de hilo con gancho y
tensión típicos
2 1 1.0
N.º Herramienta Qué hace Valor Esfuerzo Versión
H18 Inventario de hilos Existencias, restante y ubicación 3 2 1.0
H19 ¿Qué puedo tejer con lo
que tengo?
Compara el inventario con los materiales
de los patrones guardados
2 2 1.5
H20 Paleta desde una foto Extrae colores dominantes en el
dispositivo y sugiere hilos cercanos
3 2 1.5
H21 Armonías de color Complementarios, análogos y tríadas a
partir de un color
2 1 1.5
H22 Simulador de daltonismo Vista de la paleta para los tipos más
comunes
2 1 1.5
H23 Imagen a gráfico de tapiz Convierte una imagen en cuadrícula de
colores con conteo por color
3 3 2.0
H24 Catálogo animado de
puntos
Animación de cómo se teje cada punto 2 3 2.0
N.º Herramienta Qué hace Valor Esfuerzo Versión
H25 Verificador de firmas Comprueba la firma y la huella de un
.crostep o de un PDF con huella
3 1 1.0
H26 Libro de ventas local Registro de copias entregadas por
comprador
2 1 1.5
H27 Calculadora de precio de patrón Margen, comisión y punto de
equilibrio
2 1 1.0
H28 Calculadora de precio de
producto terminado
Hilo, relleno, horas y margen de lo
tejido
3 1 1.5
H29 Generador de textos de listado Título, descripción y etiquetas
desde el patrón
3 1 1.5
H30 Etiquetas y tarjetas de cuidado Hoja imprimible con nombre, autor,
cuidados y código QR https
2 2 1.5
H31 Mini sitio de catálogo Exporta un sitio estático para
publicar gratis en una página de
GitHub
2 3 2.0
78 / 101

13.5 Datos, respaldo y colaboración
13.6 Lo que no se incluye a propósito
Sistema de complementos con código de terceros: la ejecución de código ajeno
rompe el principio de seguridad. La extensibilidad se logra con datos: puntos
personalizados, plantillas, bibliotecas e iconos.
Cuentas y nube propias: exigirían servidores y pagos.
Publicidad y analítica de terceros: contradicen la privacidad.
Inteligencia artificial en la nube para generar patrones: requiere servicios de pago y
envía datos fuera; cualquier ayuda de este tipo debe correr en el dispositivo y ser
opcional.
