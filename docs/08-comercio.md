<!-- Extraído de la documentación absoluta de CROSTEP v1.0 (13-dic-2026). Fuente de verdad: ante conflicto manda este texto y se propone un ADR (docs/decisiones). -->

# 12. Cuentas, sesiones de tiendas y comercialización

CROSTEP no tiene tienda ni servidor propios: prepara el paquete de venta y se conecta a
tiendas de terceros en tres niveles (preparar y abrir, sesión en el navegador del sistema, o
API con OAuth y PKCE), sin guardar nunca contraseñas, y permite publicar patrones
gratuitos con la licencia que el autor elija.
12.1 Principios
1. Sin cuenta obligatoria en CROSTEP: todo funciona sin registrarse.
2. Nunca se piden ni se guardan usuario y contraseña de una tienda dentro de la app.
3. El inicio de sesión ocurre en el navegador del sistema (no en un WebView incrustado),
como exige la guía para aplicaciones nativas (RFC 8252), para que la app no pueda ver
credenciales y el usuario pueda verificar la dirección real.
4. Una app pública no puede guardar secretos de cliente; solo se integran APIs que
admitan clientes públicos con PKCE. Si una tienda exige secreto de cliente, se queda
en nivel 0 o 1.
5. Cada conector es opcional, se puede desconectar y no afecta al resto de la app.
Criterio Medida
Compatibilidad Se abre y se imprime bien en Adobe Reader,
Chrome, el visor de Android y la Vista previa de
Apple
Texto Seleccionable y con fuentes incrustadas, incluidos
acentos y eñes
Maquetación Sin texto desbordado ni tablas cortadas en la
batería de pruebas
Datos Todos los elementos obligatorios de 11.2 presentes
Seguridad La inspección automática no encuentra acciones,
scripts ni recursos externos
71 / 101

12.2 Niveles de integración
12.3 Tiendas y canales candidatos
Las capacidades, términos y comisiones de cada plataforma cambian; esta tabla es una
hoja de ruta y cada conector debe verificarse en la documentación oficial de la tienda
antes de implementarlo.
Nivel Nombre Qué hace la app Qué guarda Disponibilidad
0 Preparar y
abrir
Genera el paquete
de venta, copia
textos al
portapapeles y abre
la página de la
tienda
Solo el nombre de la
tienda y el enlace a
su página de
publicación
Siempre posible
1 Sesión en
navegador
Abre la tienda en el
navegador del
sistema, donde la
persona mantiene
su sesión y gestor
de contraseñas
Nada de
credenciales; solo el
registro de qué se
subió
Siempre posible
2 API con
OAuth
Crea borradores,
sube archivos y
consulta estado
desde la app
Tokens en el
almacén seguro
Solo en tiendas con
API adecuada y
términos que lo
permitan
Canal Uso Nivel objetivo Nota
Etsy Venta de patrones
digitales
0 en 1.0; 2 en
1.5
Su API admite OAuth
2.0 con PKCE; el acceso
comercial puede
requerir aprobación de
la aplicación
Ravelry Comunidad de tejido;
listado de patrones
gratuitos y de pago
0 y 1 Revisar qué permite su
API pública y sus
términos para
diseñadores
Payhip, Gumroad,
Ko-fi
Venta directa de
descargas digitales
0 y 1; 2 si la API
lo admite con
PKCE
Verificar comisiones y
métodos de pago en
México
72 / 101

12.4 Flujo de conexión con OAuth (nivel 2)
1. La persona toca “Conectar tienda” en Taller > Cuenta y tiendas.
2. La app genera un verificador y un desafío PKCE aleatorios y un valor de estado
aleatorio.
3. Abre la página de autorización de la tienda en el navegador del sistema (Custom
Tabs), mostrando el dominio verdadero.
4. La persona inicia sesión y autoriza con los permisos mínimos solicitados.
5. La tienda redirige a un enlace de aplicación verificado (o, si no es posible, a un
esquema propio) con un código.
6. La app comprueba el estado, intercambia el código por tokens usando el verificador y
descarta el verificador.
7. Los tokens se guardan en el almacén seguro del sistema; el de acceso es de corta
duración y el de refresco se rota si la tienda lo permite.
8. La pantalla muestra “Conectado como…”, permisos concedidos, fecha de caducidad y
los botones Desconectar y Revocar.
9. Al desconectar se borran los tokens y se llama al punto de revocación de la tienda si
existe.
Casos de error: usuario cancela, estado distinto, código caducado, tienda sin conexión y
token revocado en la tienda; en todos se muestra un mensaje claro y se permite reintentar.
Canal Uso Nivel objetivo Nota
Itch.io Descargas digitales
con precio libre o fijo
0 y 1 Alternativa de bajo
costo para distribuir
archivos
LoveCrafts u otros
mercados de tejido
Venta de patrones 0 Procedimiento propio
de cada plataforma
Hotmart o
plataformas de
infoproductos
Venta en Latinoamérica 0 y 1 Verificar condiciones
Sitio propio o página
estática gratuita
Catálogo propio con
enlaces de pago de
terceros
0 Sin costo de hospedaje
Redes sociales Promoción 0 Compartir imágenes y
enlaces
73 / 101

12.5 Qué significa “guardar el inicio de sesión”
Con esto la persona puede mantener sus tiendas conectadas sin que CROSTEP conozca
nunca sus contraseñas.
12.6 Paquete de venta
El paquete se entrega como carpeta compartible o archivo ZIP estándar de salida (solo
para enviar; no se importa nunca ZIP desde fuera).
Nivel Qué se conserva Quién lo conserva
0 Nada de la sesión No aplica
1 La sesión de la tienda en el navegador
del sistema
El navegador y su gestor de contraseñas
2 Tokens de acceso y de refresco La app, cifrados en el almacén seguro del
sistema; nunca en IndexedDB ni en
localStorage
Elemento Contenido
PDF final Con la plantilla elegida y, si aplica, marca de agua
del comprador
Archivo .crostep Opcional, abierto o sellado, para quien quiera
importarlo a la app
Imágenes de listado Portada, galería y capturas 3D en las dimensiones
recomendadas por cada tienda (configurables)
Texto del listado Título, descripción, características, etiquetas y
preguntas frecuentes, generados a partir del
patrón y editables
Licencia Texto elegido y resumen en lenguaje sencillo
Mensaje al comprador Agradecimiento, instrucciones de uso y, si aplica, la
contraseña del sellado
Precio Precio sugerido por moneda y comisiones
estimadas
Lista de verificación Revisión de 12.10
74 / 101

12.7 Patrones gratuitos y licencias abiertas
Interruptor “Gratuito” en la pestaña Venta: desactiva marcas de agua y de comprador
y exporta .crostep abierto firmado y PDF.
Licencias disponibles: uso personal; uso personal y venta de productos terminados
con atribución; CC BY; CC BY-NC; CC BY-SA; dominio público; texto personalizado.
La app genera el texto de pie y el resumen de la licencia en el PDF.
Opcional (versión 2.0): catálogo comunitario estático en una página gratuita,
alimentado por solicitudes de incorporación con revisión humana y verificación de
firma.
Opción de donación: enlace de apoyo escrito por el autor, siempre https.
12.8 Derechos de autor y contenido de terceros (guía, no asesoría legal)
El texto, las imágenes y los diseños de un patrón suelen estar protegidos por
derechos de autor; las condiciones sobre los objetos tejidos dependen de la licencia
que el autor declare y de la legislación aplicable.
La lista de verificación avisa de no usar personajes, marcas o imágenes protegidas sin
permiso, ni fuentes o fotos sin licencia que permita su uso comercial.
Las fuentes incluidas en la app son de licencia abierta (OFL) y se pueden incrustar en
PDF; se documenta la licencia de cada recurso en la pantalla Acerca de.
Si se importa un patrón ajeno, la app conserva la autoría original y no permite
reexportarlo con otro autor sin una marca clara de “adaptación”.
12.9 Libro de ventas local(opcional)
Registro simple en el dispositivo: fecha, canal, número de pedido de la tienda, código de
copia, precio, comisión y versión del archivo entregado. No se guardan correos ni datos
personales de compradores; se exporta como CSV con protección contra inyección de
fórmulas. Sirve para resolver reclamos y para saber qué versión recibió cada comprador.
12.10 Lista de verificación antes de publicar
El proyecto no tiene errores de validación (sección 6.6).
El conteo de cada pieza fue revisado en el visor 3D.
Autor, licencia, fecha y versión completos.
Paleta con nombre, color y tipo de hilo; materiales con cantidades y medidas.
Terminología declarada (US o UK) con tabla de equivalencias.
Imágenes propias o con licencia, con texto alternativo.
Aviso de seguridad infantil si lleva ojos de seguridad o piezas pequeñas.
75 / 101

12.11 Calculadora de precio
Entradas: horas de diseño y de pruebas, tarifa por hora deseada, número de ventas
esperado, comisión y cuota por transacción de la tienda (editables por la persona, porque
cambian), impuestos aplicables (campo libre) y descuentos. Resultado: precio mínimo
sugerido, ingreso neto por venta y punto de equilibrio. Es una herramienta de apoyo, no
asesoría fiscal.
12.12 Riesgos de la integración comercial
