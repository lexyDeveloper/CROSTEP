# ADR01 — En modo abierto la firma también cubre los bytes de los bloques

- **Estado:** aceptado.
- **Contexto:** 8.5 firma el resumen del encabezado y del manifiesto; 16.2.3 exige que *cualquier* bit
  alterado en un archivo abierto firmado invalide la firma. Las pruebas de propiedades encontraron bits
  del flujo DEFLATE que no cambian el resultado descomprimido, así que la firma seguía siendo válida.
- **Decisión:** firmar `SHA-256(etiqueta ‖ encabezado ‖ SHA-256(manifiesto) ‖ SHA-256(bloques))`.
  En modo sellado la firma va cifrada y la integridad de los bloques la da AES-GCM.
- **Consecuencia:** se cumple 16.2.3; el formato 1.0 queda definido así.
