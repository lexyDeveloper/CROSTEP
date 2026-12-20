# Política de seguridad

## Reportar una vulnerabilidad
Abre un aviso privado de seguridad en GitHub (Security › Report a vulnerability) del repositorio. No publiques detalles en una incidencia abierta. Contacto de soporte: *por definir* (documentación 19.2).

## Modelo de amenazas (resumen; ver `docs/05-seguridad.md`)
- Todo archivo `.crostep`, imagen o JSON importado se trata como hostil: límites de tamaño, validación con esquemas (valibot), sin `eval`, sin HTML crudo, rutas del contenedor validadas (anti zip-slip), descompresión con tope (anti bomba).
- Cifrado opcional: Argon2id + AES-256-GCM por bloques con encabezado autenticado. Firma Ed25519 que cubre encabezado, manifiesto y bloques (ADR01).
- CSP estricta y Trusted Types; sin telemetría; solo se permite red hacia Etsy cuando la persona conecta su cuenta.
- La clave privada vive en el Keystore de Android (AES-GCM) o, en PWA, solo se exporta sellada con contraseña.

## Límites que declaramos
Nadie puede impedir que un comprador copie un patrón que ya recibió; la firma prueba autoría e integridad, no exclusividad.
