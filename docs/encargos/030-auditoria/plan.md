# 030 · Auditoría de fallos

Pedido: 22/12/2026, directamente por quien mantiene la app, antes de publicar la estable.

## Qué se quiere
Encontrar los fallos reales de toda la app, comprobando antes de nada que de verdad lo son, y arreglarlos.

## Qué no entra
Cambios de diseño, funciones nuevas y todo lo que una decisión ya dice que es así a propósito. La estable no se publica con este encargo.

## Cómo se hace
1. **Repartir** la app en seis zonas: datos y sincronización, salud y avisos, recuerdos y Diario, navegación y ajustes, asistente, y sueño con su widget.
2. **Buscar** leyendo el código de cada zona. Cada sospecha se ejecuta con el código real, y si no se reproduce no cuenta como fallo.
3. **Arreglar** cada fallo confirmado con una prueba que falla antes del arreglo y pasa después.
4. **Repetir** esas pruebas contra la versión sin arreglar, por alguien distinto de quien encontró el fallo.
5. `check`, tests de Java y revisión.

## Hecho cuando
- Cada fallo arreglado tiene su prueba, y se ha visto fallar sin el arreglo.
- Lo que no se ha podido reproducir está apuntado aparte, sin darlo por fallo.
- El `check` y los tests de Java pasan, y la beta está publicada.
