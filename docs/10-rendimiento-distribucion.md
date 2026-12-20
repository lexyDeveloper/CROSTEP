<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 14. Rendimiento, optimización y almacenamiento

La ligereza se garantiza con presupuestos numéricos verificados en cada compilación
(peso del paquete, arranque, memoria, fotogramas), carga diferida de los módulos
pesados (3D, PDF, criptografía) y almacenamiento local con respaldos cifrados en la nube
gratuita que la persona ya tenga.
14.1 Presupuestos de rendimiento
N.º Herramienta Qué hace Valor Esfuerzo Versión
H32 Recordatorio de respaldo Aviso periódico para exportar un
.crostep sellado a la nube o
carpeta de la persona
3 1 1.0
H33 Transferencia entre dispositivos Envío por archivo o por QR de
proyectos pequeños
2 2 1.5
H34 Importar desde foto o PDF propio
con reconocimiento de texto
Convierte un patrón escrito en
instrucciones estructuradas
2 3 2.0
Métrica Presupuesto Cómo se mide
InstaladorAndroid (APK) Menos de 25 MB Tamaño del archivo en cada
versión
JavaScript inicial
(comprimido)
Menos de 200 KB Analizador de paquete en la
integración continua
Módulo 3D (carga diferida) Menos de 250 KB comprimido Idem
79 / 101

Si una compilación supera un presupuesto, la integración continua falla y se debe justificar
o reducir.
14.2 Técnicas de optimización obligatorias
Métrica Presupuesto Cómo se mide
Módulo PDF (carga
diferida)
Menos de 350 KB
comprimido, fuentes aparte
Idem
Módulo de criptografía
(carga diferida)
Menos de 100 KB comprimido Idem
Fuentes Menos de 150 KB en total,
subconjuntos WOFF2
Revisión de recursos
Texturas Menos de 600 KB en total Revisión de recursos
Arranque en frío Menos de 2 s hasta poder
interactuar (gama media)
Perfilado en teléfono real
Registrar y guardar una
vuelta
Menos de 100 ms hasta ver el
resultado
Prueba de interacción
Abrir un proyecto de 50
piezas y 2 000 vueltas
Menos de 1 s Prueba con proyecto grande
Memoria en uso normal Menos de 200 MB; menos de
350 MB con 3D alto
Perfilado
Consumo de batería Sin actividad en segundo
plano; 3D detenido cuando la
escena está quieta
Observación y pruebas
Área Técnica
Paquete División de código por pestaña; importaciones por
módulo de Three.js; eliminación de código no
usado; sin bibliotecas utilitarias grandes
Interfaz Listas virtualizadas (solo se dibujan las vueltas
visibles); reactividad de grano fino; evitar redibujar
la lista completa al cambiar una vuelta
Cálculo Conteo incremental: al editar una vuelta solo se
recalcula esa y las siguientes que dependen de ella;
memorización por vuelta
80 / 101

14.3 Estrategia de almacenamiento local
Área Técnica
Hilos Formato, PDF y mallas pesadas en workers;
comunicación con buffers transferibles
Imágenes Reducción al importar (1 600 px), WebP en
almacenamiento, miniaturas de 256 px y carga
diferida
Símbolos Hoja de símbolos SVG única reutilizada con
referencias
3D Instancias, niveles de detalle, dibujo bajo demanda,
calidad adaptable (sección 10.8)
Fuentes Subconjuntos con solo los caracteres necesarios
(español, inglés, portugués, francés)
Arranque Pantalla de esqueleto inmediata, lectura de la
biblioteca en segundo plano, service worker con
precarga del núcleo
Animaciones Solo con transformaciones y opacidad;
desactivables
Red Ninguna para uso normal; las llamadas de
integraciones se hacen bajo demanda
Aspecto Diseño
Motor IndexedDB con esquema versionado
Granularidad Cada proyecto se guarda por partes (datos
generales, cada pieza, medios), para no reescribir
todo en cada cambio
Guardado Diferido 500 ms con una transacción; diario de
cambios para recuperar tras un cierre inesperado
Persistencia Se solicita almacenamiento persistente al sistema
para que no se borre bajo presión de espacio
Cuota La app muestra el uso y avisa al llegar al 80 % de la
cuota disponible
81 / 101

Tamaños de referencia (estimados): un proyecto de 10 piezas sin imágenes ocupa entre 50
y 300 KB; con 10 fotos reducidas, entre 2 y 5 MB. La cifra real debe medirse con los
proyectos de prueba.
14.4 Respaldo y “nube” sin costo
La aplicación no ofrece almacenamiento en la nube propio. En su lugar:
1. Respaldo a carpeta elegida: el usuario elige una carpeta (por ejemplo, la de su Google
Drive o de otra nube gratuita que ya tenga en el teléfono) con el selector de archivos
del sistema; la app guarda allí copias .crostep sellado y conserva las últimas 5
versiones.
2. Cifrado antes de salir: como el archivo ya está cifrado, el proveedor de la nube no
puede leer los patrones.
3. Exportación manual: compartir a cualquier destino con el menú del sistema.
4. Recordatorio: aviso cada 14 días si no hay un respaldo reciente (herramienta H32).
5. Restauración: desde el mismo selector, con la vista previa de importación.
En la PWA, donde no hay acceso a carpetas persistentes en todos los navegadores, se usa
descarga manual y, donde existe, la API de acceso a archivos.
14.5 Estrategia de la PWA
Service worker con precarga del núcleo de la aplicación versionado; los datos de
usuario nunca pasan por la caché del service worker.
Aviso “Nueva versión disponible” con actualización al reiniciar, nunca en mitad de una
edición.
Sin almacenamiento en caché de recursos de terceros.
Aspecto Diseño
Integridad Suma de verificación por proyecto, comprobada al
abrir; si falla se ofrece restaurar la última
instantánea o el último respaldo
Modo seguro Si la base de datos no abre, la app arranca en un
modo mínimo que permite importar un respaldo y
exportar lo que se pueda leer
Papelera 30 días; vaciado manual y automático
Borrado total Elimina bases de datos, claves y tokens, con
confirmación
82 / 101

En iOS, advertencia clara de que el almacenamiento del navegador puede ser purgado
si la app no se usa durante semanas, y recordatorio de respaldos.
14.6 Medición continua


# 15. Distribución y publicación sin costo

La ruta recomendada sin gastos es publicar primero la PWA en un servicio de páginas
estáticas gratuito y el APK firmado en GitHub Releases, después solicitar F-Droid, y dejar
Google Play como paso opcional con pago único; la tienda de Apple se descarta por su
cuota anual y se sustituye por la PWA.
15.1 Canales de distribución
Los precios, requisitos y políticas de cada tienda cambian; confirmar en la documentación
oficial antes de decidir.
Herramienta Uso
Lighthouse y las herramientas del
navegador
Rendimiento de la PWA, accesibilidad y buenas
prácticas
Depuración remota del WebView Perfilado en el teléfono real
Analizador de paquete Tamaño por módulo
Prueba de tamaño en la integración
continua
Falla si se supera el presupuesto
Proyectos de referencia Pequeño (1 pieza), mediano (8 piezas), grande
(50 piezas, 2 000 vueltas) para medir cada
versión
Dispositivo de referencia Un teléfono de gama media y otro de gama baja
fijados como patrón de medida
83 / 101

Canal Costo Alcance Ventajas Limitaciones
PWA en
GitHub Pages
Gratis Cualquier
dispositivo
con
navegador
moderno,
incluido iOS
Actualización
inmediata, sin
tienda
No permite
definir
cabeceras HTTP;
la CSP va por
etiqueta meta,
que cubre
menos
directivas
PWA en un
servicio de
páginas con
cabeceras
(por ejemplo,
plan gratuito
de Cloudflare
Pages)
Gratis Igual Permite
cabeceras de
seguridad
completas
Cuenta en otro
servicio
APK en
GitHub
Releases
Gratis Android Control total;
suma SHA-256 y
SBOM junto al
archivo
Instalación
manual; el
sistema pide
permitir fuentes
desconocidas
F-Droid Gratis Android Confianza de la
comunidad de
software libre; sin
rastreadores
Exige código
abierto y
compilación
reproducible
desde el código
fuente; proceso
de revisión
Google Play Pago único de
registro de
desarrollador
(no es
suscripción);
verificar monto
actual
Android en
todo el mundo
Alcance y
actualizaciones
automáticas
Verificación de
identidad y
requisitos de
pruebas
cerradas para
cuentas nuevas;
políticas
estrictas
Tienda de
Apple
Cuota anual iOS Alcance en iPhone No viable con la
restricción de
costo; usar PWA
84 / 101

15.2 Ruta recomendada por fases
15.3 Actualizaciones
PWA: se actualiza sola; el aviso aparece al reiniciar.
APK instalado a mano: comprobación opcional de versión que consulta un archivo
público con el número de versión y la suma SHA-256; si hay una nueva, se abre la
página de descarga en el navegador. La app nunca descarga ni instala código por su
cuenta. Android solo permite actualizar un APK firmado con la misma clave, lo que
protege contra versiones falsas.
F-Droid y Play: actualización por la tienda.
Los datos se migran en la primera apertura tras la actualización, con instantánea
previa.
15.4 Proceso de publicación de una versión
1. Actualizar el número de versión y el registro de cambios (changelog).
2. Ejecutar localmente pruebas, análisis y la lista de seguridad de 9.12.
3. Crear la etiqueta de versión en Git; la integración continua compila la PWA y el APK.
Canal Costo Alcance Ventajas Limitaciones
Sitio de
descargas
propio
(itch.io,
página
estática)
Gratis Todos Alternativa para
APK y para venta
de plantillas
Menor
visibilidad
Fase Canal Objetivo
1 PWA yAPK en GitHub
Releases
Probar con un grupo pequeño, recibir comentarios,
estabilizar
2 F-Droid Llegar a usuarios que valoran privacidad y código
abierto
3 Google Play (opcional) Ampliar alcance si hay demanda y se decide pagar
el registro único
4 Mejoras continuas Plantillas, tiendas conectadas y catálogo
comunitario
85 / 101

4. Firmar el APK con la clave de publicación guardada como secreto de la integración
continua.
5. Generar la suma SHA-256, la lista de materiales (SBOM) y la atestación de origen.
6. Publicar la versión en GitHub con el APK y las sumas; desplegar la PWA.
7. Probar la instalación limpia y la actualización desde la versión anterior en un teléfono
real.
8. Anunciar cambios en el repositorio y en los canales de la comunidad.
15.5 Material necesario para publicar
15.6 Costos
Elemento Detalle
Icono y gráficos Icono adaptable de Android, icono de PWA en
varios tamaños, imagen destacada y capturas en
español e inglés
Textos de la ficha Descripción corta y larga, novedades de cada
versión, palabras clave
Política de privacidad Página estática en el sitio gratuito del proyecto, en
español e inglés
Declaración de datos Formulario de la tienda: no se recopilan datos, o los
que se envían a tiendas conectadas por decisión de
la persona
Clasificación de contenido Cuestionario de clasificación (sin contenido
sensible)
Avisos de licencias Archivo con las licencias de todas las
dependencias, fuentes y texturas
Contacto de soporte Correo o página de incidencias
Verificación de enlaces de aplicación Archivo de asociación en el sitio, necesario para la
redirección de OAuth
Concepto Costo ¿Obligatorio?
Repositorio, integración continua y páginas 0 Sí (gratis para repositorios
públicos)
Herramientas de desarrollo 0 Sí
86 / 101

El uso de un asistente de programación depende del plan de cada persona y queda fuera
de esta tabla.
15.7 Licencia del código de CROSTEP (decisión pendiente del desarrollador)
Las dependencias previstas (MIT, Apache-2.0, ISC y OFL) son compatibles con una
aplicación bajo GPL-3.0. El nombre y logotipo de CROSTEP no se conceden por la licencia
del código y se reservan como marca del autor. Los patrones que cada persona crea con la
app son suyos. Esto es una guía y no asesoría legal.
15.8 Soporte y comunidad
Incidencias y discusiones en el repositorio (gratis).
Concepto Costo ¿Obligatorio?
Dominio propio De pago No; se usa el subdominio
gratuito
Registro en Google Play Pago
único
No
Cuenta de Apple Cuota
anual
No (se usa la PWA)
Servidores, base de datos o
almacenamiento en la nube
0 No existen
Servicios de mapas, analítica o anuncios 0 No se usan
Opción Efecto Compatibilidad con FDroid
GPL-3.0 o posterior
(recomendada)
Cualquiera puede usar y modificar
el código, pero las versiones
derivadas distribuidas deben seguir
siendo abiertas; desalienta clones
cerrados
Sí
AGPL-3.0 Igual que GPL y además cubre uso
como servicio de red
Sí
MIT o Apache-2.0 Muy permisiva; permite clones
cerrados y comerciales
Sí
Propietaria El código no se publica No
87 / 101

Documentación de usuario y tutoriales en una página estática del proyecto.
Plantillas de reporte de errores que piden versión y pasos, y que advierten no adjuntar
archivos con contenido privado.
Registro público de cambios y hoja de ruta.
