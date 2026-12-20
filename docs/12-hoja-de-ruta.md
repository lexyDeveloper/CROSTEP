<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 17. Hoja de ruta por fases

El desarrollo se divide en 8 fases con una puerta de calidad al final de cada una; las fases 0
a 5 producen la versión 1.0 y no se avanza si la puerta anterior no se cumple.
17.1 Fases y entregables
Criterio Umbral
Rendimiento Presupuestos de 14.1 cumplidos
Accesibilidad Sin incumplimientos de nivel A yAA
conocidos en los flujos F01 a F06
Documentación Tutoriales y avisos de privacidad
actualizados
Fallos al cerrar la aplicación en 100 sesiones
de prueba
0
Fase Nombre Entregables Puerta de salida
0 Cimientos Repositorio, entorno,
integración continua,
estructura de carpetas, tokens
de diseño, esta documentación
en docs, archivo de
instrucciones para el asistente
Compila, pasa pruebas vacías y
genera un APK de prueba
1 Núcleo del
dominio
Modelo 3.0, catálogo de puntos
con consumo y producción,
conteo, validaciones V01 a V10,
analizador de notación,
sugerencias
95 % de cobertura;
propiedades de 16.2 (1, 4, 5, 6)
en verde
2 Interfaz y
registro
Navegación de 5 pestañas,
Biblioteca, Diseñar con Datos,
Piezas y Materiales, panel de
captura, guardado automático,
deshacer
Flujos F01 y F02 completos en
teléfono real
92 / 101

17.2 Orden de construcción recomendado dentro de cada fase
1. Escribir primero las pruebas y los criterios de aceptación de la sección
correspondiente.
2. Construir el dominio o el módulo sin interfaz.
3. Conectar la interfaz con el servicio de aplicación.
4. Probar en un teléfono real.
5. Revisar seguridad y rendimiento contra las listas.
6. Documentar y cerrar con una versión etiquetada.
Fase Nombre Entregables Puerta de salida
3 Formato y
seguridad
Contenedor .crostep, cifrado,
firma, identidad, importación
por etapas, pantalla de vista
previa, banco hostil, migración
del JSON del prototipo
Flujos F05 a F07 y lista 9.12
4 Visor 3D y
ensamble
Generación por revolución,
niveles de detalle, hilos y
colores, uniones, accesorios,
capturas
Criterios de 10.11
5 PDF y
publicación
Motor de plantillas, 3 plantillas,
editor básico, paquete de venta
nivel 0, licencias, modo gratuito,
modo Tejiendo, herramientas de
la versión 1.0
Criterios de 11.9; presupuestos
de 14.1; versión 1.0 publicada en
PWA yAPK
6 Versión 1.5 Piezas planas y mixtas
completas, esquemas editables,
8 plantillas, editor avanzado,
conectores OAuth, escalador,
idiomas adicionales,
herramientas 1.5
Flujo F08 y accesibilidad AA
7 Versión 2.0 Tunecino, tapiz, C2C, filet,
imagen a gráfico, catálogo
animado, mini sitio,
transferencia entre
dispositivos, OCR, catálogo
comunitario
Revisión general de seguridad
93 / 101

17.3 Riesgos del proyecto
17.4 Definición de la versión 1.0
La versión 1.0 está lista cuando una persona puede crear en el teléfono un patrón de
amigurumi de varias piezas, verlo en 3D, calcular materiales, exportarlo como PDF con
autoría, paleta y herramientas, guardarlo como .crostep sellado o abierto firmado,
importarlo en otro dispositivo verificando la firma y publicarlo de forma gratuita o
prepararlo para la venta, todo sin conexión y sin ningún costo.
