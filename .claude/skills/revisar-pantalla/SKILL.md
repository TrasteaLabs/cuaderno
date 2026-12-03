---
name: revisar-pantalla
description: Procedimiento para dar una pantalla por hecha en Cuaderno. Úsala al terminar cualquier pantalla o componente nuevo o cambiado, antes de la revisión de diseño y de la entrega. Recorre los cinco estados, dos anchos, claro y oscuro y la letra al 200 %, con comprobaciones en texto y una captura por estado.
---

# Revisar una pantalla

Una pantalla está hecha cuando se ha visto en todos sus estados, no cuando compila. Este procedimiento se hace en el navegador de desarrollo (`npm run dev`, puerto 5174) con el cuaderno de prueba.

## 1. Preparar los datos

- Cuaderno de prueba a tres edades, con `window.__seed(días)`: **6 días** (casi vacío), **70 días** (con poco) y **3 años** (con años; en la 2.1, 5 años). Lo que se mida con años es lo que cuenta.
- Para el estado de **carga**, acelera nada: observa el primer pintado con la CPU 4× más lenta (DevTools › Performance › CPU throttling) y comprueba que no hay pantalla en blanco ni salto de layout.
- Para el estado de **error**, fuerza uno: un id de registro que no existe en la ruta, o la red desconectada si la pantalla sincroniza.

## 2. Recorrer

Por cada estado (vacía, con poco, con años, cargando, error):

1. **375 px y 412 px** de ancho (`resize_window`), **claro y oscuro** (`colorScheme`).
2. **Comprobar en texto** antes que en imagen: `get_page_text` para leer lo que hay; JS para medir (`scrollWidth > clientWidth` = desbordamiento; `getBoundingClientRect` de botones ≥ 48 px; `getComputedStyle` para fuentes y colores que deben venir de tokens).
3. **Letra al 200 %**: `document.documentElement.style.fontSize = '200%'` y volver a leer: nada se corta ni se solapa (las columnas de Mes a mes bajan de tres a dos).
4. **Consola limpia**: `read_console_messages` sin errores ni avisos de React.
5. **Una captura por estado** (si la ventana lo permite) y una mirada: ¿hay un solo destacado? ¿se lee la fecha? ¿la guía general se distingue de sus datos?
6. Si hay movimiento nuevo: grabar fotograma a fotograma como en D63 (posición de cada capa) y comprobar que solo cambian `transform` y `opacity`.

## 3. Registrar

- Las capturas de referencia van a `tests/capturas/<pantalla>/<estado>-<ancho>-<tema>.png` (cuando exista el proyecto Playwright, `toHaveScreenshot` las genera). Un cambio de captura sin cambio de intención es un hallazgo.
- Lo que no cumple se arregla dentro del paquete; lo que no se puede arreglar ahora va a «Fuera de alcance encontrado» de `ESTADO.md`.
- Después, invocar al agente `revisor-de-diseno` (contexto fresco), las skills `fixing-accessibility` y `web-design-guidelines` y el detector (`npm run detect -- http://localhost:5174 --viewport 412x915` con `npm run dev` en marcha). Si la pantalla muestra textos que vienen de los datos (nombres, notas, médicos), también `break-ui` con el cuaderno de prueba.

## 4. Lo que no vale

Dar por hecha una pantalla con solo el estado «con poco», sin oscuro, sin letra grande o sin haber leído la consola. Y una captura no sustituye a la comprobación en texto: la captura puede verse bien y el botón medir 36 px.
