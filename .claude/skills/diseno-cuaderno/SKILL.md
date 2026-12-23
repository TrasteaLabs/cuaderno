---
name: diseno-cuaderno
description: Lenguaje visual de Cuaderno (Cristal, el lenguaje de la casa, D82). Úsala antes de crear o cambiar cualquier pantalla, componente o estilo de la app, y al revisar el diseño de una pantalla.
---

# Diseño de Cuaderno

> **Cristal (D82).** Desde el 07/11/2026 Cuaderno sigue Cristal, el lenguaje de la casa de Becario, con la variante B «Ventana de luz». Llegó por paquetes (encargo 001) y ya está en toda la app: lo que se toque se hace en Cristal, nunca en Salvia.

La fuente de verdad es `docs/DISENO.md` (la parte «Cristal en Cuaderno»; Salvia, debajo, es historia): léela antes de diseñar. Resumen operativo:

1. **Todo sale de `src/ui/tokens.css`.** Nada de colores, letra, radios, sombras, tiempos, curvas ni desenfoques escritos a mano: `npm run check:tokens` los cuenta y su tope solo baja. Si falta un token, se añade en claro, en los dos bloques de oscuro y, si aplica, en noche; un token de texto nuevo entra en `tokens.contrast.test.ts`.
2. **Escena y cristal**: la luz de su foto arriba en Hoy, el Diario, su pestaña, Recuerdos y su perfil; «trabajo» (casi lisa, cristal más opaco) en el resto. Tarjetas y listas en cristal **sin desenfoque**; desenfoque solo en la barra de pestañas. Hojas, diálogos, avisos, visor y texto largo, en opaco. Nunca cristal sobre cristal.
3. **La noche, solo en lo del sueño, la cámara de Recuerdos y «Mirar juntas»** (`[data-night]`), nunca en `:root` ni en la escena.
4. **Letra**: Google Sans Flex (`--font-ui`) en todo, con los roles `--fs-*` / `--lh-*` / `--fw-*`. DM Serif Display solo en su nombre (Hoy, su pestaña, su inicial) y el título de las guías; Newsreader en cartas y su voz; Caveat en álbumes y notas pegadas. Lo vigila `src/ui/fonts.test.ts`.
5. **Color**: tinta y blanco con opacidad; salvia, nube y melocotón (`--today`, `--dot`) son de Cuaderno; acción principal en `--action` (tinta en claro, blanco en oscuro).
6. **Movimiento** (D83): lo que cambia de posición, tamaño o forma, con muelles (`--spring-*`; `animateSpring` y `tokenSpring` desde JS, `--ease-spring-*` en CSS) que conservan la velocidad del dedo; `--ease-house` y `--ease-enter` solo para fundidos y el arranque; la hoja va por tiempo (D27, D99: `--ease-hoja`, 500/350 ms, se cierra pasado el 40 % o a más de 0,11 px/ms) y los muelles quedan para cubiertas, deslizar y lo demás. Al pulsar, la capa de estado de M3 en CSS (`state-layer.css`) y el hundido a 0,97 con `--ease-out`. Las dos firmas: el arranque (con la escena quieta) y la hoja que sube y se baja con el dedo (`sheetDrag.ts`; ninguna fila crece hasta ser la hoja). Con «menos animaciones», fundidos cortos.
7. **Títulos en frase normal**, fechas concretas, un destacado por pantalla, la voz de la casa con «vosotros».
8. **Accesibilidad** (Cristal 1.4, D98): 4,5:1 medido en `tokens.contrast.test.ts` (cristal, escena, «trabajo», pastillas, atenuados con `--fade-text`, noche); foco `--focus` y tonos de gráficas a 3:1; toques de 48 px; `aria-label` en botones de solo icono; etiquetas reales; letra al 200 %; «menos animaciones» y «reducir transparencia». Capas con `useLayer` (foco dentro, `inert` detrás, Esc de una en una); gráficas con `svgScale.ts` (11 ejes, 12 datos) y dos colores con significado. Las excepciones, en `DESIGN.md`.
9. **Prueba en el navegador** (`npm run dev`, 375 px) en claro y en oscuro, con comprobaciones en texto; una captura para el resultado visual. En el móvil de pruebas, con la skill `pruebas-en-movil`.
10. **Evita**: cristal sobre cristal, desenfoque en lo que se mueve, iOS en Android (interruptor de iPhone, «‹ Atrás», ruedas de fecha), mayúsculas con espaciado, numeraciones falsas, emojis.

Para el contraste y la accesibilidad usa también `fixing-accessibility`; para revisar el código de la interfaz, `web-design-guidelines`. El manual de la casa, `estilo/cristal.md` del plugin de Becario.
