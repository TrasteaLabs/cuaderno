# Guía de diseño

**Estado**:
- **Cristal**, el lenguaje de la casa, es la guía de Cuaderno desde el 07/11/2026 (D82, encargo 001). Sustituye a Salvia (D12), que queda abajo como historia.
- Variante elegida: **B · Ventana de luz**, con la noche solo dentro del sueño (06/11/2026). (Su maqueta y el plan por paquetes del encargo 001 se retiraron del repo en el 021.)
- Manual de la casa: `estilo/cristal.md` del plugin de Becario. Lo que dice esta guía para Cuaderno manda sobre el manual (las diferencias, en «Choques con el manual»).
- Llegó por paquetes: P1 trae los tokens, la letra y esta guía; la escena y el cristal (P3), los componentes (P4), las firmas (P5) y las pantallas (P6, P7) vienen después. **Mientras una pantalla no se haya pasado, conserva su forma de Salvia**, pero ya con los tokens y la letra de Cristal; lo que se toque se hace en Cristal, nunca en Salvia.
- Obligatoria para cualquier pantalla nueva o que se cambie. La skill `diseno-cuaderno` la resume para trabajar.

## Cristal en Cuaderno

| Escena | Color | Protagonista | Momento especial | Recursos |
|---|---|---|---|---|
| La luz de su foto más reciente (solo color): tres manchas difusas que entran por arriba, como por una ventana, y se funden con la nube hacia la mitad de la pantalla. Sin fotos, luz salvia y nube. **No se hace de noche**: la noche vive dentro del sueño. | Salvia y nube; melocotón para «hoy» y lo que se recuerda; índigo para todo lo del sueño (D52). | **Su edad**, que al abrir cuenta los días desde la última vez que la visteis, con su referencia («Nació el 14 oct · su primer mes, el 14 nov · en 8 días») y el anillo de su foto, que se llena hasta el cumplemés. | **«Se ha dormido»**: la hoja sube desde abajo y se enciende la noche **dentro del bloque del sueño** (estrellas una a una y su resplandor); el resto de la app sigue de día. Al despertar, amanece en el bloque. | **Punto cálido** melocotón = «hoy» (no respira). **Línea de datos** bajo su nombre y en el bloque del sueño. **Sin bandera de meta**: Cuaderno lo dice con palabras («su primer mes, el 14 nov»). |

### La escena
- Una sola, detrás de toda la app (P3). En **Hoy, el Diario, su pestaña, Recuerdos y su perfil**, la luz de su foto (el Diario, desde el encargo 002); en el resto (**trabajo**: formularios, las demás listas, guías, Ajustes…), casi lisa, nube con un velo salvia, y el cristal más opaco (`[data-scene='work']`).
- **De la foto, solo el color**: sus tres colores dominantes se sacan una vez, al cambiar la foto más reciente, y se acotan en OKLCH a la banda de cada tema (claro: luminosidad 0,85–0,935 y croma ≤ 0,075; oscuro: 0,25–0,35 y ≤ 0,055). Así una foto casi negra no oscurece la escena en claro ni una casi blanca la enciende en oscuro (`src/ui/scene/sceneColors.ts`).
- La foto más reciente es la de sus recuerdos, no un adjunto de Papeles. Si es un vídeo, una HEIC o una foto quitada, vale la anterior. Sin ninguna, la escena por defecto (`DEFAULT_SCENE_COLORS`), nunca un fondo vacío.
- **No respira en reposo**: cambia con otra foto, con el tema y en el arranque. Nunca un dibujo: solo luz y color.

### Material
| Material | Tokens | Dónde |
|---|---|---|
| **Cristal** | relleno de `--glass-1` a `--glass-2`, borde `--glass-edge` con `--glass-shine` arriba, sombra `--glass-shadow` | Tarjetas y listas agrupadas sobre la escena. **Sin desenfoque**. La sombra suave (`--glass-shadow`, `src/ui/glass.css`) es un recurso elegido por la app para tarjetas quietas (cristal.md §6), con su versión opaca medida en el móvil; nunca en hojas, chips ni lo que se arrastra o se anima (Cristal 1.6, D99). |
| **Cristal con desenfoque** | lo mismo y `backdrop-filter: var(--glass-blur)` (22 px, saturación 170 %) | Solo lo quieto con contenido detrás: la barra de pestañas. |
| **Controles** | `--glass-ctl-1` a `--glass-ctl-2` | Botones secundarios y píldoras sobre cristal. |
| **Velos de tinta** | `--ctl-fill` y `--ctl-edge` (6 y 14 %), `--field-fill` y `--field-edge` (4 y 18 %), `--ink-wash` (8 %) | Botones secundarios, chips, campos, selector e interruptor **sobre el papel y las hojas opacas**, donde `--glass-ctl` no se distingue del fondo. Salen de `--ink`, así que la noche los vuelve a calcular. Lo elegido (chips, marcas) va en tinta, como la acción. |
| **Sobre la foto** | `--photo-ink` sobre `--photo-veil` (55 %) y `--photo-veil-strong` (75 %), los dos con 4,5:1 sobre una foto blanca; `--photo-viewer`, `--photo-black`, `--photo-fade-top`, `--photo-crop-veil`, `--photo-lift`, `--photo-glint`; la lente o el zoom elegidos de la cámara, `--camera-zoom-on-ink` (el dorado de `--night-seg-nap`) sobre `--camera-zoom-on-bg` (negro al 45 % encima de la pastilla), con 4,5:1 sobre una foto blanca o negra, y su aro por dentro, `--ring-camera-on` (2 px del mismo dorado: sobre algo negro el círculo no se distingue de la pastilla; 3:1) | Visor, cámara, recortar y las insignias de las losetas. Iguales en claro y en oscuro: lo de debajo es la foto. |
| **Cristal de su color** (003 P2) | El `--c-*` de su categoría (`--cat`) mezclado con `color-mix()`: chips, `--chip-tint` (18 %) sobre `--tint-base`, borde `--chip-edge` (36 %) y el brillo `--tint-sheen` arriba (`--cat-chip-*`); losetas de Apuntar, `--tile-tint` (22 %, a `--tile-tint-low` arriba) sobre `--surface`, brillo en diagonal, borde de luz `--tint-sheen-edge` y sombra de su color (`--cat-tile-*`). Durmiendo, la loseta del sueño en cristal de noche (`--night-tile-*`: de `--night-2` a `--night-3`, borde y sombra de `--night-glow`). Lo que depende de `--cat` se calcula en cada `.cat-*` (`tokens.css`) | Los filtros del Diario (sin el punto al lado) y las tres losetas de «Apuntar». Lo elegido, en tinta (`--action`); el chip guarda un filo de su color. **Sin desenfoque** (la fila se desplaza, la hoja se arrastra) y sobre la hoja opaca: no es cristal sobre cristal. Texto en `--ink`, con 4,5:1 en claro y oscuro (`tokens.contrast.test.ts`). |
| **Opaco** | `--opaque`, `--sheet` y `--sheet-edge` (95–97 %) | Hojas, diálogos, avisos, el visor y el texto largo (guías, cartas): se mueven al nacer y al arrastrarse, y el texto largo no va sobre cristal. |
| **Noche** | los mismos nombres dentro de `[data-night]` | El bloque del sueño, su hoja, Sueño de hoy, Sueño, la cámara de Recuerdos y «Mirar juntas». Nunca en `:root` ni en la escena. |

- **Nunca cristal sobre cristal** ni cristal detrás de texto largo.
- **Reducir transparencia** (Ajustes › Apariencia, `prefers-reduced-transparency` o un navegador sin `backdrop-filter`): `--glass-blur: none` y todo el cristal pasa a su material opaco, también la base del cristal de su color de los chips (`--tint-base`). La app se lee igual.
- **Más contraste** (`prefers-contrast: more`, Cristal 1.6): como reducir transparencia, todo opaco, y además el borde marcado: `--glass-edge` y `--glass-shine` a `--ink-3`. Lo cubre `src/ui/tokens.opaque.test.ts`.

### Color
- La interfaz es neutra: tinta en claro, blanco con opacidad en oscuro. El color libre vive en la escena.
- Texto: `--ink`, `--ink-2`, `--ink-3` (claro `#1f332a` / `#3c4e45` / `#44544c`; oscuro, blanco al 93 / 74 / 70 %). Enlaces y su edad, `--link`. «Hoy», `--today` (melocotón oscuro) y su punto, `--dot`.
- **Acción principal**: `--action` con `--on-action` (tinta en claro, blanco en oscuro, arena en la noche). El «+» de la barra también va en tinta.
- Categorías (`--c-health`, `--c-growth`, `--c-food`, `--c-sleep`, `--c-papers`, `--c-memory` y su `-soft`): pastillas, puntos, iconos y el cristal de su color de chips y losetas (un tinte, no un bloque liso), nunca grandes bloques.
- La noche: `--night` → `--night-deep` con resplandor `--night-glow` y arena `--night-seg-nap`, solo en lo del sueño.
- **Primero se lee**: todo texto da 4,5:1 sobre su cristal y sobre la escena en sus extremos, en claro, oscuro, trabajo y noche. Lo comprueba `src/ui/tokens.contrast.test.ts`; un token de texto nuevo entra en ese test.
  - **Cristal 1.4 (011)**, todo medido en ese test: la escena «trabajo», el cristal de los controles, las pastillas `--c-*` usadas como texto, la noche (`--night-ink-2`, `--night-ink-3`, `--accent-text`, `--danger`) y los textos atenuados, que usan un solo token (`--fade-text`, 80 %) en vez de opacidades sueltas. El aro de foco `--focus` y los tonos de las gráficas, a 3:1. El texto de lo desactivado queda fuera (WCAG).

### Letra
- **Google Sans Flex** en toda la interfaz (`--font-ui`), dentro de la app y recortada (`src/ui/fonts/`, `npm run build:fonts`). Redondez 50 en el texto (`--rond-text`) y 100 en las cifras (`--rond-figure`). Espaciado entre letras −0,02 em solo en los display (`--ls-display`: `.figure--display-m`, `.figure--display-l`, `.nudge__clock`), 0 en el resto; Cuaderno no tiene cifra fuera de escala y su nombre en DM Serif queda fuera.
- **Escala por rol** (`--fs-*`, `--lh-*`, `--fw-*`), la de **Material 3** en px de CSS (= dp), con los valores de la maqueta del encargo 002 (D84; antes eran los tamaños de iOS con nombres de M3): `display-l` 57/64 (300, la cifra protagonista), `display-m` 45/52 (la cifra destacada), `display-s` 36/44, `headline-l` 32/40 (700: los títulos grandes, un mes, Tendencias), `headline-m` 28/36 (700: el título de pantalla), `headline-s` 24/32 (500: el título de un diálogo, las cifras de 24), `title-l` 22/28 (500: la barra superior y el título de una hoja), `title-m` 16/24 (600: las secciones), `title-s` 14/20, `body-l` 16/24 (el titular de fila y los campos), `body-m` 14/20 (el apoyo y la línea de datos), `body-s` 12/16 (pie y ayuda), `label-l` 14/20 (500: botones y chips; `label-xl` 16 el botón grande), `label-m` 12/16 (500: la barra de pestañas, que a 360 dp cabe sin relleno), `label-s` 11/16. Su nombre, `name` 40/44, el mismo en Hoy y en su pestaña. Una sola escala para Android y el iPhone. Pesos de M3 (500, `--fw-medium`) y la negrita de la casa en los títulos; nada de 590 ni 510. Espaciado entre letras, 0. `--font-mono`, solo la muestra del archivo exportado. Lo vigila `src/ui/typeScale.test.ts`.
- **Los campos nunca bajan de 16** (Safari del iPhone amplía la página con menos; test en `typeScale.test.ts`).
- **La letra del sistema grande:** el cuerpo (16 y menos) crece entero; lo de más de 16 va como `1rem` más lo que pasa de 16 por `--big-k`, que baja con el zoom, así que crece menos sin que se invierta el orden de la escala (como la curva de Android 14; el WebView la aumenta en línea recta y `textScale.ts` apunta el zoom en `--text-zoom`). Al 200 %, lo de 32 o más no pasa de 1,25 veces.
- Pesos finos (menos de 400) solo en cifras de 45 px o más. Títulos en 700, a la izquierda. Unidades al 50 % del tamaño y al 70 % de opacidad. Cifras tabulares solo cuando cambian o van en columna. Nunca mayúsculas con espaciado.
- **Segunda letra, solo en sus momentos** (nunca en controles ni datos; lo vigila `src/ui/fonts.test.ts`):
  - **DM Serif Display** (`--font-serif`): su nombre en las cabeceras de Hoy y de su pestaña (y su inicial cuando no hay foto) y el título de las guías.
  - **Newsreader** (`--font-letter`): las cartas («Para cuando seas mayor») y su voz (sus respuestas, sus frases).
  - **Caveat** (`--font-hand`): los álbumes y las notas pegadas.
  - Todo lo demás, también lo que antes iba en serif y es un dato (la duración del sueño, el día de la agenda, la hora de la hoja del sueño), en Google Sans Flex.

### Forma
- Radios (`--r-*`): `xs` 3 · marca 6 · `tile` 9 (miniaturas e iconos en una fila) · pequeño 12 · medio 18 · grande 22 · tarjeta 28 · hoja 32 · píldora. Concéntricos: el de dentro es el de fuera menos el margen.
- Espaciado en pasos de 4 (`--s-*`); margen lateral de 16 a 20 px; toques de 48 px (`--tap`).
- **Anillos y halos** (`--ring-*` por dentro, `--halo-*` por fuera): el contorno de lo vacío (`--ring-hair`, `--ring-edge`, `--ring-mark`), lo elegido (`--ring-chosen`, `--halo-chosen`), lo de hoy (`--ring-today`, `--halo-now`) y los de categoría (`--ring-food*`, `--ring-sleep`, `--ring-papers-on`). Nunca una franja de color a un lado. En la noche, `--night-float`, `--night-glow-on`, `--night-glow-mark`, `--night-glow-nap` y `--night-shutter`.
- **Las losetas de «Apuntar»**: tres columnas con 8 de hueco (`--s-2`) y 10 de relleno a los lados (`--tile-pad-x`; la única excepción al paso de 4, decidida en la puerta 2 del 003 para que «despertado» quepa). Los cortes de `@container` (`capture.css`) se calculan con la etiqueta a 14 px (`--fs-body-m`) y lo que mide la palabra en Google Sans Flex 600: «despertado», 5,83 em, entera mientras quepa (a 412 dp, en dos líneas; a 360 dp, «Se ha des-/pertado», también en dos); una columna solo cuando ni el trozo más largo con guiones cabe. Si cambia la letra, el hueco o el relleno, `capture.css.test.ts` pide recalcularlos.
- Lo que late sin parar (el punto de «en marcha», el de grabar, la rueda de espera): `--dur-pulse`, `--dur-blink` y `--dur-spin`, con `--ease-linear` solo en la rueda.

### Movimiento y las clases de superficie
En Android mandan los criterios de Android (D84): Material 3. De Apple queda el cristal en las barras; al pulsar, la capa de estado de M3 (Cristal 1.3, 011).
- **Muelles** (D83): todo lo que cambia de posición, tamaño o forma va con muelle, con amortiguación 0,9 (sin rebote visible) y la velocidad del dedo; son los rápido, por defecto y lento de M3. `--spring-fast` (1400: cerrar una hoja, volver de una pantalla, menús, chips), `--spring-normal` (700: abrir una hoja, entrar una pantalla, la píldora de la barra), `--spring-wide` (300: lo que ocupa toda la pantalla al subir, las cubiertas); `--spring-effect` para el velo. Desde JS, `animateSpring` y `tokenSpring` (`src/ui/motion/spring.ts`), integrados por tiempo. En CSS, para lo que se mueve sin dedo, `--ease-spring-*` con `--dur-spring-*`.
- **Curvas** (D84 y D27, Cristal 1.6): `--ease-standard` (`0.2, 0, 0, 1`) para fundidos y lo que cambia sin moverse; `--ease-enter` (*emphasized decelerate* de M3, la curva.entrada, `0.05, 0.7, 0.1, 1`; antes se llamaba `--ease-out`) para lo que entra por tiempo; `--ease-out` (`0.23, 1, 0.32, 1`) para pulsar y la cifra que viaja; `--ease-hoja` (`0.32, 0.72, 0, 1`) solo en la hoja. `--ease-house` vale la estándar. Nunca en lo que sigue al dedo, salvo la hoja por tiempo. Nunca `ease-in` ni rebotes.
- **Tiempos**, solo para lo que va por tiempo (fundidos, el toque, el arranque): `--dur-fast` 200 ms, `--dur` 300, `--dur-wide` 420, `--dur-figure` 700, `--dur-scene` 900 (el viaje de la tortuga; la escena cambia en `--dur-wide` desde el 014). Desde JS, `tokenMs` y `tokenEase`; ningún tiempo escrito a mano.
- **Arranque** (P5 del 001): al abrir en frío y con la app a la vista, la escena entra y su edad cuenta desde el último valor visto (la cifra que viaja, D27: 500 ms, `--dur-travel`, con `--ease-out`, como mucho 40 pasos, sin indicador de barra); si nada cambió, quieta; sin valor anterior, un fundido. Con menos animaciones, fundido de 150 ms si cambió.
- **Al pulsar** (Cristal 1.3 y 1.4, 011): la capa de estado de M3 en CSS, `src/ui/state-layer.css`. Un fondo del 10 % del color del texto (`--state-press`, `--state-layer`; con ratón, el 8 %, `--state-hover`), sin JavaScript y sin seguir al dedo, en botones, filas, chips, losetas y pestañas. Nunca en campos de texto ni en lo desactivado. No hay luz que siga al dedo ni la escena se mueve al abrir. Desde Cristal 1.6 (D27, web) lo pulsado además se hunde a `scale(0.97)` (`--sink-scale`, la propiedad `scale`, que no pisa el `transform`) en 160 ms (`--dur-sink`) con `--ease-out`; quieto con menos animaciones; el resalte, solo con `@media (hover: hover)`. Las pestañas se hunden en su pastilla.
- **Las clases de superficie** (D84; la de cada ruta, en `surfaceOf` de `src/app/routes.tsx`):
  - **Pestaña**: el *fade through* de M3 (`fadeThrough`, `src/ui/motion.ts`): la que entra aparece creciendo de 0,92 a 1 en `--dur`, el tamaño con la curva estándar y la opacidad con `--ease-enter`. La que sale no se apaga: `<Activity>` la oculta en el mismo pintado (D63).
  - **Pantalla**: el eje X de M3 (`src/ui/motion/screenMotion.ts`): la que entra recorre `--shift-axis` (30 px) desde la derecha y aparece entre el 35 y el 100 % del recorrido; la de debajo va 30 px a la izquierda y se apaga en el primer 35 % (las barras de abajo solo se apagan). Entra con `--spring-normal` y vuelve con `--spring-fast` por el mismo camino al revés, así que atrás a medio entrar no salta. **Una pantalla nunca se cierra hacia abajo ni desde el borde**: atrás es el del sistema en Android y el de Safari en el iPhone. **En el hueco solo se ve la escena** (D101, 014): lo que tapa una pantalla entera quieta (la pestaña, su barra, las de más abajo) se oculta (`data-buried`, `coverIndex` de `src/app/stackCover.ts`), así que en el 35 % en que no se ve ninguna de las dos no asoma nada. La escena cambia de foto a trabajo en `--dur-wide`, al ritmo de la pantalla. Una pantalla que lee datos al abrirse entra con su esqueleto, nunca vacía (`RowsSkeleton` en `src/ui/rows.tsx`; el formulario, con la forma de sus campos). Lo comprueba `scripts/transiciones.mjs` (el inventario del 014, fotograma a fotograma).
  - **Hoja** (las rutas con `sheet` y `Sheet`): sube desde el borde de abajo, **por tiempo desde Cristal 1.6 (D27, D99)**: abre en 500 ms (`--dur-sheet-open`) y cierra en 350 (`--dur-sheet-close`) con `--ease-hoja`, sin rebote, con el velo de 0 a `--veil` sacado de su posición (el modo `timed` de `sheetDrag.ts`; las pantallas que se abren como hoja, igual). **Ninguna fila ni tarjeta crece hasta ser la hoja.** Se baja 1:1 desde la cabecera o el asa, o desde el contenido si lleva 100 ms arriba del todo (Vaul); hacia arriba, una goma creciente. Al soltar: se cierra pasado el 40 % o soltada bajando a más de 0,11 px/ms, y sale a la velocidad del dedo; si no, vuelve en 250 ms (`--dur-sheet-back`) con `--ease-out`. Agarrada a medio camino, sigue desde donde está. Con menos animaciones, fundido de 150 ms. La cruz, el asa pulsada («Bajar la hoja») y «atrás» cierran con el mismo tiempo. Una sola forma, la modal de M3: pegada abajo, de borde a borde, con las esquinas de arriba y el asa de 48 px; desde el 014, en una sola regla de CSS para la suelta y la de la pila (`.sheet, .screen.screen--sheet`: material, borde de arriba, sombra y su propia capa). `src/ui/motion/sheetDrag.ts` y `src/ui/stackGestures.ts`.
  - **Cubierta** (la cámara, recortar foto, recortar vídeo; `useCover`, `src/ui/motion/cover.ts`): sube con `--spring-wide` y baja con `--spring-normal`; se cierra con su cruz, atrás o al terminar, sin arrastre. **El visor** vuela desde su miniatura (el *container transform* de M3) y es lo único que se descarta en vertical.
  - **Diálogo** (crece de 0,94 y se funde) y **aviso** (sube poco y se funde), sin cambios.
  - **Dentro de una pantalla** (pestañas internas, el día o el registro siguiente): de lado, con `--spring-normal`.
- **Un eje, un dueño**: vertical, las hojas, el visor y lo que se desplaza; horizontal, las pantallas (sin gesto propio), los carruseles y las pestañas internas. Lo que tiene su propio gesto dentro de una hoja o una pantalla lleva `data-gesture` (la hora de `TimeNudge`, la gráfica de crecimiento, las filas que se deslizan).
- **La barra de pestañas** es la de M3 sobre la píldora de cristal: la elegida lleva su píldora (`.nav__pill`) detrás del icono, que se ensancha desde la mitad con `--spring-normal`. **La barra superior** se pliega: con título grande (`.page-title`) debajo, su título pequeño sale cuando aquel se ha ido.
- **Menos animaciones** (sistema o `<html data-motion="reduced">`): los bucles (`--dur-pulse`, `--dur-blink`, `--dur-spin`) se paran con el ajuste del sistema y con el de la app (`src/ui/motion/loops.test.ts`); todas las clases entran y salen con un fundido de `--dur-reduced` (150 ms) sin moverse, también el velo de la hoja; sin arranque. El arrastre sigue al dedo; al soltar, fundido.
- Solo `transform`, `opacity` y `clip-path`. Nada se mueve solo salvo el latido del sueño en marcha y el brillo del esqueleto. Cada transición, por debajo del 15 % de fotogramas lentos en el móvil de pruebas (`node scripts/fotogramas.mjs --transicion <n.º|tab:Nombre|apuntar>`).

### Iconos: el diccionario (003 P2, puerta 2)
Material Symbols Rounded, recortada dentro de la app (`src/ui/icons/names.ts`; un glifo nuevo pide `npm run build:fonts`). Dos reglas, que vigila `src/ui/icons/iconRules.test.ts`:
- **La regla estricta:** contorno en reposo y relleno (`filled`) solo en lo elegido, que hoy es la pestaña de la barra. El hito (`star`), lo conseguido (`check_circle`), la gota del hierro (`water_drop`), el lugar (`location_on`), la precaución (`warning`), el bebé (`child_care`) y la noche (`bedtime`) van en contorno. Los controles de reproducción y de grabación (`play_arrow`, `pause`, `stop` y el `mic` del botón de grabar) van rellenos siempre: son el botón, no un icono de estado (como en M3).
- **Un glifo, un significado.** Una acción o una cosa lleva siempre el mismo icono, y ese icono no se usa para otra:

| Qué | Glifo |
|---|---|
| Volver · cerrar · más opciones | `arrow_back` · `close` · `more_horiz` |
| Buscar · ajustes · añadir · hecho | `search` · `settings` · `add` · `check` |
| Borrar · deshacer · avisos · sin conexión | `delete` · `undo` · `notifications` · `cloud_off` |
| Apuntar (guardar en el libro) | `bookmark_add` / `bookmark` |
| Las pestañas: Hoy, Diario, «+», Recuerdos | `home`, `menu_book`, `add`, `auto_awesome` (`menu_book` es solo el Diario, también su vacío) |
| Medicación (la pauta y cada toma) | `medication` |
| Vacuna | `syringe` |
| Álbumes | `photo_album` |
| Guías (las generales y la de alimentación) | `auto_stories` |
| Foto del mes (y «Mes a mes») | `photo_frame` |
| Una foto o un momento; hacerla con la cámara | `photo_camera` |
| Su primer mes (una foto cada día) | `grid_view` |
| Un mes o una fecha (Este mes) | `calendar_month`; el campo de fecha y el calendario, `calendar_today` |
| Lo que llega, en Hoy | `event_upcoming` |
| Un registro que ya no existe (también el que cita el asistente) | `link_off` |
| Alergia, condición o precaución | `warning` |
| Hito | `star` |
| Su libro para el navegador (el archivo) | `web` |
| Ubicación | `location_on` |
| El asistente en Ajustes · «Lo que sabe de vosotros» (el tipo) | `chat_bubble` |
| Una duda (el tipo, la pantalla Dudas y «para preguntar al pediatra») | `help` |
| Enviar la pregunta · «Pensar más» · empezar de nuevo | `arrow_upward` · `psychology` · `restart_alt` |
| Señal de alarma (el aviso fijo antes de la respuesta) | `emergency` |
| Origen: del cuaderno · respuesta de IA sin revisar (la guía, `auto_stories`) | `fact_check` · `info` |
| Quitar la clave del proveedor | `key_off` |
| Actualizaciones de la app (Ajustes, solo Android) | `system_update` |

### La tortuga del asistente (005, D90)
Solo con el asistente activado en ese móvil y sin esconder. El detalle, con sus medidas comprobadas, estaba en el diseño del encargo 005 (retirado en el 021).
- **El dibujo** (1 · Asomada): SVG con piezas (`src/app/assistant/Turtle.tsx`): cabeza, mirada, ojos abiertos y cerrados, boca, boca abierta y caparazón, cada una con su punto de giro; las aletas y la sombra de contacto, quietas. 84 × 62 a tamaño 1 y 0,75 en la conversación. El volumen, con dos degradados radiales; los colores, todos `color-mix` de tokens existentes: `--turtle-skin`, `-skin-hi`, `-skin-lo`, `--turtle-shell`, `-shell-hi`, `-shell-lo`, `--turtle-rim`, `--turtle-cream`, `--turtle-cheek`, `--turtle-eye`, `--turtle-shine` y la sombra de contacto `--turtle-shade`, en claro y en los dos bloques de oscuro. No es texto: su silueta pasa de 3:1 sobre el papel, el cristal y la tarjeta de la noche.
- **Dónde** (`TurtlePerch` y `turtleRules.ts`): apoyada sobre el **primer bloque con superficie** de Hoy, el Diario, Recuerdos y su pestaña (en su pestaña a la izquierda, en espejo, porque «Copiar» ocupa la esquina) y de Vacunas, Crecimiento, Sueño, Alimentación y Dudas. El bloque gana encima la banda **`--turtle-perch`** (64 px; 0 sin tortuga) y las aletas bajan **`--turtle-sink`** (4 px) sobre él, así que no tapa texto ni botones. Va con el contenido: lo que se abre encima la tapa, al desplazar se va con su bloque y nunca flota. Con la letra al 200 %, ni el dibujo ni la banda crecen. Diana: el dibujo por encima del borde (84 × 58). Nombre accesible, «Preguntar al cuaderno». Cada ruta está clasificada (con o sin tortuga) y una nueva sin clasificar hace fallar un test.
- **Estados** (`data-state`): `idle` (quieta; parpadea solo como respuesta), `thinking` y `speaking` en la conversación, `resting` con un sueño en curso (ojos cerrados y el caparazón que respira, lo único que se mueve solo fuera de la conversación). `listening` y `celebrating` existen en el tipo y pintan la postura de disponible. Con «menos animaciones», las mismas posturas, quietas.
- **La burbuja** (`bubbleRules.ts`, P5b): opaca (`--sheet`, `--shadow-1`, `--sheet-edge`, radio `--r-lg` con la esquina hacia la tortuga a `--r-tile`), `body-m`, dentro de la banda y nunca encima de texto. Frases nuestras de 40 caracteres como mucho, por reglas fijas con datos del móvil, sin modelo ni red, sin predicciones ni nada médico; una vez por visita y la misma, una vez al día. No sale descansando, en las pantallas de consulta ni si no cabe en dos líneas. Entra en `--dur-wide` subiendo 6 px y sale en `--dur-fast`; sin región viva. Tocarla abre la conversación con su pregunta escrita, sin enviar.
- **En la conversación**, se apoya en el borde de arriba del campo, a 0,75 y sin diana; el hilo deja libre **`--chat-perch`** (44 px) abajo.
- **El viaje** (`TurtleFlyer`, P6), el momento especial del 005: al abrir la conversación desde la tortuga, una copia en una capa de `Shell` va de su sitio al campo en `--dur-scene` (X con `--ease-standard`, Y con `--ease-enter`; se levanta y se deja caer) mientras la conversación se funde en `--dur-wide`; al volver, el camino al revés en `--dur-wide`. Solo `transform` y `opacity`, `will-change` solo en la copia y durante el viaje, sin sombra ni desenfoque. Sin tortuga a la vista, la conversación entra de lado como las demás; con «menos animaciones», un fundido de `--dur-reduced`. Sin tokens nuevos de movimiento.
- **La conversación, Ajustes › Asistente con su aviso y Dudas** son pantallas de trabajo; el aviso y la conversación, opacos (texto largo).

### Apuntar, dictar, leer en voz alta y «Para el pediatra» (006, D93 a D95)
El detalle, con sus medidas, estaba en el diseño del encargo 006 (retirado en el 021); aquí lo que no se puede olvidar.
- **La tarjeta de apuntar** (A · Lista): opaca sobre el papel de la conversación, con casillas de Material 3 (`Checkbox`), una fila por registro con el icono de su tipo en el Diario, «Corregir» en cada fila, y «Descartar» y «Apuntar N» al pie. Lo dudoso sale desmarcado, con su aviso en `--paper-sunk` y no en rojo.
- **El micrófono** (A · En el campo): un botón de icono de M3 dentro del campo, `mic` en contorno; escuchando, relleno sobre un círculo `--action` con un aro que late a `--dur-pulse` (quieto con «menos animaciones»), el borde del campo en 2 px de `--ink`, el texto parcial en `--ink-2` y la tortuga `listening`. Sin permiso, `mic_off` y una nota, no un error.
- **Leer en voz alta**: un botón de icono al pie de cada respuesta, a la derecha (`SpeakButton`), `volume_up` y, leyendo, `stop` relleno en un círculo `--action` («Parar la lectura»); mientras lee, la tortuga del campo está `speaking`. Sin una voz local no hay botón.
- **«Para el pediatra»** (A · Cuadro): una pantalla de trabajo con el periodo en un chip, los cinco apartados con las filas de sus pantallas y, fijos y opacos abajo, «Enseñar» (tonal) y «Compartir» (en tinta). «Redactar con la tortuga» es el primer bloque con superficie, así que **la tortuga se apoya en él** y piensa mientras redacta; la marca de IA, de borde discontinuo e `info`, dice «Redactado por IA, revisadlo» (la casa habla en «vosotros»).
- Iconos nuevos: `mic_off`, `volume_up` y `open_in_full`; el `mic` en contorno es del dictado (`iconRules.test.ts`).

### Los borradores de los recuerdos y la marca de IA (007, D96)
El detalle, con sus medidas y estados, estaba en el diseño del encargo 007 (retirado en el 021); aquí lo que no se puede olvidar.
- **El bloque del borrador** (A · Debajo del campo): es el bloque de «Redactar con la tortuga» del pediatra con otro título, ahora patrón de la casa para toda propuesta de la IA que se escribe en un campo. Bajo el campo (o bajo el pie de su foto): el botón «Proponer un pie» o «Redactar el mes» (tonal, con los chips de lo que entra en el mes); al pedirlo, el bloque con la tortuga apoyada en él pensando (`role="status"`, esqueletos, «Parar»); con la propuesta, el texto (no un campo) con la marca y «Usar» (primario), «Otra vez» y «Descartar»; apilados a letra al 200 %. Los fallos (cifra de más, sin conexión, clave, cortado y lo que parece el razonamiento del modelo) los pinta `DraftProblem` con su causa y «Otra vez» o «Reintentar»; todos dicen que lo escrito sigue igual.
- **`AiMark`** (`.ai-mark`): «Redactado por IA, revisadlo», de borde discontinuo e `info`, es **la** marca de la casa para lo que ha redactado la IA y no se ha revisado. Sale con la propuesta y bajo el campo mientras el texto sea el usado; se va al editarlo y **no se guarda** en el registro.
- **Usar con texto escrito** pide confirmar («¿Sustituir lo que habéis escrito?», «Mejor no»); con el campo vacío, pone el texto y le da el foco. Sin iconos, tokens ni animaciones nuevas: todo sale de lo de Cristal.

### Tratamiento de cada pantalla
| Tratamiento | Pantallas |
|---|---|
| **Luz de su foto** | Hoy, el Diario, su pestaña, Recuerdos y su perfil (el Diario, desde el encargo 002). |
| **Noche** (`[data-night]`) | El bloque del sueño de Hoy, la hoja del sueño, Sueño de hoy, Sueño, la cámara de Recuerdos y «Mirar juntas». |
| **Trabajo** (`[data-scene='work']`) | El resto: Buscar, Calendario, Salud y sus pantallas, Alimentación, Papeles y Ayudas, las guías, Mes a mes, Momentos, Hitos, Cartas, Su voz, Palabras, Entrevistas, Ajustes y los suyos (Asistente y su aviso), la conversación del asistente, Dudas y la bienvenida. |
| **Hojas** (opaco; suben desde abajo y se bajan con el dedo; los diálogos, también opacos, crecen de 0,94 y se funden) | Registro, el formulario, Apuntar, Nacimiento, Elegir de una lista, Saltar a un día o un mes y las demás hojas. |
| **Cubiertas** (a pantalla completa con su barra; suben y bajan, se cierran con su cruz) | La cámara, Recortar, Recortar vídeo y el visor (este, desde su miniatura). |
| **Papel impreso** (D34, no cambia) | Álbumes y el álbum con su PDF; solo su marco (cabecera y botones) pasa a Cristal. |
| **Fuera de la app** | El widget del sueño (cielo y cristal oscuro precalculados), las notificaciones y el icono «J.» con el acabado de Cristal. |

La lista de pantallas, con su número de `__demo`, está en [pantallas.md](pantallas.md).

**Notificaciones (Ajustes › Avisos, 014).** Tres grupos: «Salud y citas», «Día a día» y «Recuerdos y papeles». Cada fila lleva su interruptor y, si tiene opciones, una línea con lo elegido. Tocar la fila abre una hoja pequeña con «Activado» y sus opciones, desactivadas mientras esté apagado. Mientras lee, esqueleto; el aviso de permiso denegado va arriba.

### Las piezas: qué va para qué (015)
Lo mismo se pinta siempre con la misma pieza; una pantalla nueva o que se toque no inventa la suya. La auditoría que las fijó, en `docs/encargos/015-pantallas-coherentes/auditoria.md`.

| Para | Pieza | Cómo es |
|---|---|---|
| El título de una pantalla | `PageHead` (`src/ui/Screen.tsx`) | El título grande (`page-title`, headline-m, la barra lo pliega al desplazar) y, solo si orienta, una línea con el dato que la resume. Toda pantalla de lista o de datos empieza así; las que son una cosa a pantalla completa (un mes, una guía, una ayuda, el visor, Sueño de hoy, Mirar juntas) llevan la suya. |
| Un grupo | `Section` con `kicker` | El rótulo en title-m, en frase normal, y a la derecha como mucho un enlace. |
| Una lista de cosas que se abren | lista en tarjeta: `ul.list.group` con `Row`, `HubRow` o `ThumbRow` (`src/ui/rows.tsx`) | Cristal sin desenfoque, filas de 64 px (72 con miniatura, 68 en el índice de su pestaña), icono en su pastilla, título, una línea y la flecha. **Nada de filas planas sueltas sobre la escena.** |
| Datos que se consultan | ficha de datos: `FactList` con `Fact` | Lista en tarjeta de pares: la etiqueta pequeña encima y el valor debajo; un número que se copia, más grande; su acción (copiar, llamar) a la derecha. |
| Un número que se lee de un vistazo | cifra: `Figure` (`src/ui/Figure.tsx`) | `display-l` la protagonista, `display-m` la destacada de una pantalla, `headline-s` la de una tarjeta; la unidad a la mitad. Varias en fila, `Stat` dentro de `.stats` (que se apilan con la letra grande). |
| Una gráfica en una pantalla de trabajo | tarjeta: `.group.chart-card` (Crecimiento, 028) | Cristal como las listas, con la leyenda dentro. La unidad, encima de las cifras del eje; el eje, con cinco tramos como mucho; los márgenes crecen con la letra del sistema. |
| Lo que tiene un día | agenda: `AgendaRow` (y `AgendaList`, que la usa) | El día en el margen con su mes; hoy, «hoy» y el punto; lo que ya tocaba, el día en melocotón; sin fecha, el punto. Se desliza (SU-09) si tiene acciones. |
| Una pantalla sin nada | `EmptyState` | Icono en círculo, una frase y su botón. |
| Una sección sin nada | `AddCard` | Borde discontinuo con lo que se añade («Añadid su seguro privado») y, si hace falta, una línea. |
| Lo secundario, cómo funciona | sección plegada: `Folds` con `Fold` (`src/ui/fields.tsx`) | El título y, a la derecha, su resumen («3 pasos», «10 dosis»). |

### Teclado, lector y toques (Cristal 1.4, 011)
- **Capas** (`src/ui/layers.ts`, `useLayer`): hojas, diálogos y cubiertas forman una pila. Al abrir, el foco entra; lo de detrás queda `inert`; Esc cierra solo la de arriba; al cerrar, el foco vuelve a donde estaba. En el diálogo de borrar, el foco empieza en «Cancelar». Los campos llevan aro de foco (`:focus-visible`, `--focus`, 3:1).
- **Lector de pantalla**: la edad que cuenta va con `aria-hidden` y una región `aria-live` la anuncia una vez; en las hojas con título hay un solo cierre anunciado (la franja de arrastre va `aria-hidden`).
- **Gráficas** (`src/ui/svgScale.ts`, `--svg-k`): la letra del SVG a su tamaño real, 11 en ejes y 12 en datos (P3…P97 de crecimiento y figuras de las guías, a 12). Dos colores con significado (noche y siesta); la 2.ª a 4.ª siesta, en tonos del mismo color con su nombre al final de la línea; la media del periodo, en línea discontinua «Promedio». Los tonos, a 3:1 con el fondo.
- **Pantallas en hoja** (registro, nuevo y editar): ya están en la pila de capas; Esc hace lo mismo que atrás y el foco entra y vuelve a lo que la abrió.
- **Tests de diseño** (cristal.md §14): voz (`voice.test.ts`), contraste (`tokens.contrast.test.ts`), opaco (`tokens.opaque.test.ts`); lo prohibido, vigilado: desenfoque fuera de su sitio (`glass.test.ts`) y la luz que seguía al dedo (`stateLayer.test.ts`).
- **Sello**: la firma del estudio (quién la hace y «Trastea Labs»), al final de «Acerca de».
- **Toques de 48 px** también en los controles pequeños, con el `::after` de `.chip`.

### Estados
- **Cargando**: esqueletos de cristal (`--skeleton`) del tamaño de lo que viene; la cabecera llega primero. Nunca «Cargando…».
- **Vacío**: una frase y su siguiente paso, en la voz de la casa.
- **Error**: en cristal, con la causa y la salida («No se ha podido leer lo de hoy. Vuestros datos no se han tocado: cerrad la app y volved a abrirla.»).
- **Sin conexión**: todo es local; solo Sincronizar y Copia de seguridad lo dicen, y la fecha de Hoy pasa a «Sin conexión · lo apuntado se guarda aquí».

### Voz
- Habla a los dos («vosotros»), con fechas y horas exactas. Sin «¿Estás seguro?», «Cargando…», «pronto», «¡Ups!» ni emojis en la interfaz.

### El texto: poco, y solo lo que el título no dice (013)
La app se usa con una mano y con prisa: se lee lo que cabe en una mirada. Sincronización (`src/app/settings/SyncScreen.tsx`) es el patrón.
- Bajo un título, una fila o un interruptor, **como mucho una línea** (unas 10 palabras), y solo si dice algo que el título no dice. Si se deduce, fuera.
- La intro de pantalla (`page-subtitle`) se quita, salvo que oriente de verdad.
- Un estado vacío es una frase y su botón.
- Cómo funciona algo no se explica en la pantalla: si hace falta, va plegado (`Fold` de `src/ui/fields.tsx`) en tres pasos como mucho, de una línea cada uno. El cifrado y Drive se explican en un solo sitio, Sincronización; Copia, Almacenamiento, Ajustes y Su archivo no lo repiten.
- Un fallo es una frase que dice qué hacer.
- **No se quita el sentido de**: los mensajes de fallo («Vuestros datos no se han tocado…», que exige `src/app/p7States.test.tsx`); lo que avisa de que algo sale del móvil o sale sin cifrar (compartir, el aviso del asistente de D86: qué se envía y a quién); las confirmaciones de borrado; y los descargos del contenido médico («consultad con su pediatra», el percentil «no es una nota», `VACCINE_DISCLAIMER`). Se acortan; no dejan de decirlo.
- **Un nombre por cosa (028)**: la fila y la pantalla que abre se llaman igual; el estado de algo se dice con las mismas palabras en su pantalla y en el Diario. Se «apunta» (no se registra ni se anota). La app no habla en primera persona («No se muestra», no «no os lo enseño») ni con las palabras de una nota interna («lo puesto», «ya está»).
- **Un formato por dato (028)**: duraciones, `formatDuration` («12 h 24 min») y, donde no cabe, `durShort` («12 h 24»); medidas, `formatMeasure` («6,40 kg», «62,0 cm»); percentiles, `formatPercentile` («P51»); singular y plural, `plural`; una hora en una frase, `theHour` («las 20:40», «la 01:10»); el estado de una ayuda o un trámite, `statusLabel`.
- **Si no se puede leer (028)**: la pantalla lo dice, nunca «Aún no hay nada». Con su sitio propio, una frase y `READ_FAILED` (`src/ui/text.ts`); en las demás, `useLiveOrFail` (`src/app/services.tsx`), que saca «Esta pantalla no se ha podido abrir».
- **Con la letra al 200 % (028)**: los márgenes y el alto de una gráfica crecen con `textZoom` (`src/ui/svgScale.ts`) y sus fechas se escriben una de cada tantas; en una tabla, la edad baja debajo de la fecha; en un pliegue, el resumen baja a su línea (`:root[data-text='xl']`).
- `npm run check:textos` (`scripts/check-textos.mjs`, dentro de `check`) cuenta las palabras de texto explicativo de `src/app`: párrafos, puntos de lista y las props `sub`, `hint`, `note`, `detail` y `text` de 5 palabras o más (sin tests, `demo`, `guides` ni `aria-*`). Tiene un tope (`MAX_WORDS`) que solo baja; la línea base, antes del 013, eran 5.238 palabras, y el 013 la dejó en 2.307.

### Lo que no hacemos
- Cristal sobre cristal; desenfoque en lo que se mueve o se desplaza; texto largo sobre cristal.
- La noche fuera del sueño; una escena que respira o que dibuja.
- Nada de iOS en Android: ni interruptor de iPhone, ni «‹ Atrás», ni «Cancelar» abajo, ni ruedas de fecha.
- Mayúsculas con espaciado, numeraciones 01/02/03 decorativas, emoji como marcador, icono en cuadrado redondeado como marcador de sección, «hover» o subida en cada bloque.
- Valores escritos a mano: todo sale de `src/ui/tokens.css`. `npm run check:tokens` cuenta los que quedan, con un tope que solo baja (`/* token-ok: <porqué> */` para una excepción justificada).

### Choques con el manual (decididos en D82)
1. El desenfoque, solo en las dos barras quietas; las tarjetas, sin `backdrop-filter`.
2. Hojas y detalles de material opaco.
3. La escena no respira en reposo.
4. La noche, solo dentro del sueño (pendiente de llevar al manual con `/becario:grafico`).
5. Se mantiene el «vosotros».
6. Fuera la entrada de pantallas estilo iOS. Desde D84 manda M3: *fade through* entre pestañas, pantallas de lado con el eje X y solo las hojas suben desde abajo y se bajan con el dedo (D83 queda para ellas).
7. El «+», en tinta.
8. La letra es la de M3 (el manual de Cristal la recoge desde la 1.2, D23 de la casa), y el atrás predictivo de Android no da progreso al WebView: las pantallas se van con su animación al llegar atrás (D84).
9. Lo elegido, en tinta como la acción, y los chips y las losetas en cristal de su color: gustos de la familia (encargo 003, puerta 2), pendientes de llevar al manual con `/becario:grafico`.

---

# Historia: Salvia (D12, del 09/10/2026 al 07/11/2026)

Lo que sigue es la guía de Salvia tal como estaba al llegar Cristal. Sirve para entender las pantallas que aún no se han pasado y el porqué de muchas piezas (la agenda, el sueño, las guías, los álbumes), pero **no manda**: donde choque con lo de arriba, manda Cristal. Ya no valen, en concreto: Nunito Sans, la serif en titulares y cifras, los radios 10 y 16, `--ease-ios` y sus tiempos (ahora `--ease-house`, `--dur-wide`…), las pantallas que entran como en iOS, encoger al tocar y «nada de cristal».

**Estado**:
- Dirección elegida por la familia el 09/10/2026 (D12).
- Base aplicada en la 0.3.0 (tokens, tipografía, Hoy); guías visuales e icono en la 0.4.0.
- Fue la guía obligatoria hasta el 07/11/2026 (D82).
- La skill del proyecto `.claude/skills/diseno-cuaderno` la resume para trabajar.

**Referencias**:
- [Lienzo de propuestas A y B](https://claude.ai/artifact/9uvjUChzTcngzzWT4szBB1) (privado).
- Guía visual de la familia (hecha con GPT): marfil, salvia, tinta verde, arena y melocotón; mucho aire y calma. De ella se toman los colores, el espacio y el tono, no los menús.

### Decisiones de la familia

| Aspecto | Decisión |
|---|---|
| Dirección | **A · Salvia**: calma y orden. Salvia y tinta verde oscura, melocotón puntual para los recuerdos, listas agrupadas en vez de tarjetas sueltas. |
| Fondo | **Claro, «nube»** (`--paper: #f3f5f4`), no crema. |
| Hoy | Arriba, la fecha, su nombre, su edad, el engranaje de Ajustes y su foto (la cabecera de pestaña). Después, **bloques que cambian con su edad** (D68, 2.0.0): el destacado es el **bloque de sueño del día** (estado actual, arco con la noche y las siestas y dos botones que cambian con el estado: «Se ha dormido» y «Uno pasado»; durmiendo, «Se ha despertado» y «Despierta un rato») mientras el sueño se apunte; tras diez días sin apuntarlo, ocupa su sitio **«Esta semana»** (la última foto en grande y dos al lado) y el sueño queda en una fila. Luego **«Lo próximo» con la fecha en el margen**, como una agenda, y lo que tenga razón de estar: «Tal día como hoy», una idea de su desarrollo, las ideas para su etapa. |
| Recuerdos | Un índice con un destacado arriba y sus apartados con miniatura (D32). La cuadrícula de meses de B vive en «Mes a mes». |
| Su pestaña | **Su expediente, no un menú** (D68, 2.0.0). La cabecera de pestaña con su foto delante, como una tarjeta de identidad (con el anillo salvia de Hoy, y abre su perfil), su nombre, su edad en acento con «Nació el…» debajo en tinta normal y el engranaje de Ajustes. Debajo, una sola tarjeta con lo del mostrador: «NUHSA · ver su ficha» y el número entero (abre la Ficha), «Copiar» al lado (baja a su línea con la letra grande) y sus alergias en rojo como segunda fila. Luego «Ahora» (medicación y la próxima cita en una sola lista; si no hay nada, no sale), «Su salud» y «Su día a día» en listas agrupadas con el estado de cada fila entero, en las líneas que haga falta y sin separar una cifra de su unidad: Vacunas con la fecha de las siguientes; Crecimiento con la curva en miniatura (la banda P3–P97 de la OMS en `--line` y sus medidas en acento, 96 × 40, decorativa; se va con la letra grande y pasados los 5 años). Sin pantalla Salud intermedia. |
| Navegación | Hoy · Diario · + · Recuerdos · su nombre, con el «+» destacado en el centro. |

### Tokens (`src/ui/tokens.css`)

Ningún componente usa colores, radios ni tamaños sueltos.

**Colores**

| Token | Claro | Uso |
|---|---|---|
| `--paper` | `#f3f5f4` | fondo |
| `--surface` | `#ffffff` | listas agrupadas, bloques |
| `--ink` / `--ink-2` / `--ink-3` | `#1f332a` / `#4c5c54` / `#5f6e66` | texto principal, secundario y terciario |
| `--accent` | `#3f6b4c` | botón principal, «+», selección |
| `--accent-soft` | `#dce8dd` | fondos de selección y avatar |
| `--accent-text` | `#2f5a3d` | texto de acento (edad, enlaces) |
| `--c-memory` | `#985033` | recuerdos y «hoy» en Lo próximo (melocotón oscuro) |
| `--night`, `--night-deep`, `--night-ink*`, `--night-glow`, `--night-star` | `#1b2140` | todo lo del sueño (D52): índigo con estrellas y neón, igual en claro y en oscuro |

Las categorías (`--c-health`, `--c-growth`, `--c-food`, `--c-sleep`, `--c-papers`) van en puntos, iconos y fondos suaves (`-soft`), nunca en grandes bloques. El modo oscuro redefine todos los tokens.

**Contraste comprobado** (WCAG AA, 4,5:1 para texto):
- `ink-3` sobre `paper`: 4,9.
- Blanco sobre `accent`: 6,1.
- `accent-text` sobre `accent-soft`: 6,3.
- `c-memory` sobre su `-soft`: 4,8.
- En oscuro, `ink-3`: 6,0.

**Tipografía**
- **DM Serif Display** solo para titulares y cifras protagonistas: su nombre, la duración del sueño, el día en «Lo próximo».
- **Nunito Sans** (variable) para todo lo demás.
- Las dos van incluidas en la app, sin internet.
- No hay negritas falsas de la serif (`font-synthesis-weight: none`).

**Forma**
- Radios: 10, 16 y 22 px.
- Toques de 48 px como mínimo (`--tap`). El enlace de texto (`.link-btn`) también mide 48 por sí mismo, sin agrandarse con un `::after` (003 P1).
- Margen lateral de 20 px.

### Principios

- **Calma.** Un solo elemento destacado por pantalla (en Hoy, el sueño o, cuando deja de apuntarse, su semana en fotos); el resto, tranquilo.
- **Ella primero.** Sus fotos y sus datos mandan. La guía general se distingue siempre de sus datos (bloque `guide`).
- **Pocas cajas.**
  - Listas agrupadas sobre `--surface` con divisores, no una tarjeta por fila.
  - Bloques propios solo para lo que es una unidad: el sueño, una gráfica, un aviso.
- **Fechas concretas.** Nunca «estos días» ni «pronto»: el día («26 oct») o «en 14 días». Lo que no tiene fecha y está pendiente muestra «ya».
- **De noche también.** Todo lo del sueño va en tonos noche (D52): Hoy, Sueño de hoy, la hoja, la barra, el widget y la pantalla de Sueño con sus pestañas.
- **Accesible.**
  - Contraste AA y botones de 44–48 px.
  - El salvia claro (`#a8c3ac`) es decorativo, nunca color de texto.
- **Sin tópicos de interfaz generada**:
  - etiquetas en mayúsculas;
  - degradados decorativos;
  - números «01/02» que no son una secuencia;
  - la misma tarjeta con la misma sombra para todo;
  - crema con serif y arcilla.

### Movimiento (D61, D63)

Referencias: las transiciones de iOS (los valores de Ionic: 540 ms, `cubic-bezier(0.32, 0.72, 0, 1)`, la pantalla de debajo a −33 %) y las reglas de Emil Kowalski (autor de Vaul y Sonner; `emilkowalski/skills` en GitHub).

- **Tokens**:
  - solo dos curvas: `--ease-out` (`0.23, 1, 0.32, 1`) para lo pequeño que entra, sale o responde al tocar, y para terminar un gesto; `--ease-ios` (`0.32, 0.72, 0, 1`) para pantallas y hojas. **Nunca `ease-in`** en la interfaz: tarda en arrancar y se siente lenta;
  - duraciones: `--dur-press` (100 ms, al apretar), `--dur-fast` (160 ms, salidas pequeñas y cambios de color), `--dur` (240 ms, casi todo), `--dur-slow` (300 ms, avisos que entran), `--dur-exit` (300 ms, lo que sale: cerrar una hoja, terminar un gesto, el carrusel) y `--dur-page` (460 ms, pantallas y hojas al entrar). Con «menos animaciones», todas valen 0;
  - **ningún tiempo escrito a mano**: ni en el CSS (`120ms`, `calc(var(--dur) + …)`) ni en JS. Desde JS, los tokens se leen con `tokenMs` y `tokenEase` (`src/ui/motion.ts`), y para esperar a que algo termine, `onExitEnd`. Solo los bucles (el latido, el esqueleto) llevan su propio ritmo;
  - **«menos animaciones»**: además de los tokens a 0, cada bucle se para con su `@media (prefers-reduced-motion: reduce)` y deja visible su estado quieto.
- **Pantallas como en iOS**: la nueva entra opaca desde el borde derecho; la de debajo (y las barras de abajo) se apartan un 30 % a la izquierda y se oscurecen un poco. Al volver, al revés. Sin fundidos de pantallas enteras: dos pantallas medio transparentes una encima de otra se leen mal.
- **Hojas**: suben con `--ease-ios`; al cerrarse bajan desde donde estén.
- **Salir hasta el final**: lo que sale (pantalla, hoja, aviso, diálogo) se quita cuando termina de verdad su transición (`onExitEnd` y `usePresence` en `src/ui/presence.ts`), nunca con un temporizador de milisegundos escritos en JS: si cambia un token, la salida lo sigue sola.
- **El dedo manda**: lo que se arrastra va 1:1 con el dedo; al soltar decide la velocidad (un golpe rápido basta) y si no, lo recorrido; termina desde donde está. Pasado el tope, se resiste cada vez más (el rebote de iOS). Al volver desde el borde, la pantalla de debajo se acerca con el dedo.
- **Carrusel**: al pasar al siguiente registro, el que entra arranca pegado al que sale, con la misma curva; el registro y sus fotos se preparan de antemano (decodificadas), así llegan ya pintados.
- **Al tocar**: botones y tarjetas encogen a 0,97 al instante y vuelven suaves; las filas de una lista se atenúan (no encogen). Sin rebotes: el rebote, solo después de un gesto.
- **Cambiar de pestaña es instantáneo**, como en iOS; solo el icono crece apenas.
- **Solo `transform` y `opacity`**. Nada de desenfoques (`backdrop-filter`) en lo que se mueve: se repintan en cada fotograma y traban en el móvil.
- **Sin estorbar**: nada se mueve solo salvo lo que está en curso (el latido del sueño) y la pista de un gesto.
- **Lo recién apuntado se cuenta** (D64): al volver de apuntar algo, lo nuevo se traza (una siesta en el arco, la línea hasta la medida nueva, la marca de una vacuna) con la clase `.draw-in` sobre una línea de SVG con `pathLength="1"`, y solo eso (`useFresh`): abrir una pantalla nunca anima lo que ya estaba.
- **Fotos que viajan** (D64): el visor sale de la miniatura y vuelve a ella (`origin` en `PhotoViewer`); arrastrar la foto arriba o abajo la cierra.

### Componentes base

- **Encabezado de pestaña**: fecha pequeña, nombre en serif grande, dato clave en `accent-text` y la foto en un círculo con anillo salvia.
- **Título de sección** (`.section__kicker`): frase normal, 17 px, en negrita; nunca en mayúsculas.
- **Lista agrupada**: `--surface`, radio 22, divisores `--line` y filas de 64 px como mínimo.
- **Fila de agenda** (`.next__row`): día y mes en el margen izquierdo; título y detalle a la derecha.
- **Bloque de sueño** (`.sleep-day`, D30): fondo `--night`, arco pequeño del día (`SleepArc` en tamaño `mini`), la cifra en `--fs-2xl` y los botones «Se ha dormido» (arena, `--night-seg-nap`) y «Uno pasado».
- **Arco de sueño** (`SleepArc`, `.arc`, D30): 270° abierto por abajo sobre `--night`; pista `--night-line`, siestas `--night-seg-nap`, noche `--night-seg-night`, lo habitual sombreado con rayas, sol y luna en los extremos (punteados si es su hora habitual). La cifra del centro en `--fs-display`; el interruptor día / noche, en `--night-2` con la opción elegida en `--night-3`.
- **Su día tipo** (`RhythmTab`, D31): `SleepArc` con `tone="light"` y franjas (`bands`). El centro va con el color pleno; de lo más pronto a lo más tarde, el mismo color al 30 %. Al tocar una franja se abre una hoja con una línea por día (`.napdays`).
- **Cómo cambia** (`ChangesTab`, D31):
  - los cambios, en una lista agrupada; el elegido, sobre `--accent-soft`;
  - las medidas, en botones de una fila que se desliza (`.chips--scroll`), con un punto melocotón en las que han cambiado;
  - la gráfica de rangos por semana usa `--c-sleep-soft` para la barra, `--chart-night` para el punto y `--guide-bg` para la referencia.
- **Icono en pastilla** (`.cat-icon`): icono de la categoría sobre su `-soft`.
- **Pendiente** (`.next--late`): la misma agenda, con la fecha en que tocaba en melocotón y una línea fina a la izquierda. Llama la atención sin alarmar.
- **Guías como artículos** (`Article.tsx`, `src/ui/guides.css`, D29):
  - título en serif (`--fs-3xl`), entradilla en `--ink-2`, línea de datos (guía general, minutos, revisión, fuentes) y un índice de botones si hay tres apartados o más;
  - «Lo esencial» sobre `--guide-bg`: el único bloque destacado;
  - encabezados `h2` de 22 px en negrita, texto seguido a 16 px con interlineado 1,62;
  - fuentes como números pequeños en `--accent-text` (zona de toque ampliada) que abren una hoja; la lista numerada, al final;
  - «· orientativo» en `--ink-3` tras la frase; «Las fuentes no coinciden» en un recuadro `--paper-sunk` con borde discontinuo;
  - comparación sí / con condiciones / nunca con icono y texto (no solo color); ilustraciones sobre `--surface`;
  - sus datos en la guía con su nombre y el anillo de su foto, no con el fondo de guía.
- **Notas de referencia** (`GuideBlock`, `GuideSource`): junto a datos suyos (curvas, vacunas, horas de sueño, trámites), con el rótulo «Guía general» y las fuentes plegadas.
- **Índices de guías**: filas de lista con una miniatura (`.guide-thumb`) en el color suave del módulo; las etapas de alimentación, en una línea de tiempo (`.stages`) con la suya destacada.
- **Lista de alimentos** (D26): «Sin probar» y «Probados» en un `.segmented`, con filas de lista agrupada. La señal de disponibilidad (`.food-map__badge`) va a la izquierda: verde = puede; contorno = con cuidado; medio = con moderación; gris = todavía no. En «Probados», el punto (`.food-dot`) es lo anotado: verde sin reacción, melocotón «notasteis algo», rojo diagnosticada.
- **Idea de Hoy** (`.idea-food`): la fila de siempre con «Otra» y «Ahora no» como enlaces discretos debajo.
- **Aviso al apuntar** (`.form-notice`): mismo tono arena que la línea de atragantamiento; llama la atención sin bloquear.
- **Ficha de un alimento** (`FoodScreen`, D25):
  - lo destacado es «Cómo ofrecérselo»: el selector de forma (`.segmented`), una tarjeta `--surface` con el pictograma y el texto en `--fs-lg`, y la línea de atragantamiento en `--c-food-soft`;
  - el resto, con títulos de sección normales;
  - la conservación, en filas con icono (`.keep`).
- **Pictogramas de alimentos** (`FoodPicto`): SVG propios de 96 px con trazo `--ink-2`, comida en `--c-food`/`--c-food-soft` y mano en `--paper-sunk`. Cada uno es una instrucción verificada: si cambia la instrucción, se revisa el dibujo.
- **Alérgenos que se introducen** (`.allergen-mark`): círculo vacío (sin probar), verde con ✓ (probado) o melocotón (notasteis algo).
- **Urgencias** (`.emergency`): el único bloque que puede llamar la atención (fondo `--danger-soft`).
- **Recuerdos** (D32, `src/ui/memories.css`):
  - el índice es una lista agrupada (`.group`) con miniatura de 52 px (`.grow`); arriba, un único destacado (`.rec-hl`);
  - los mosaicos (`.mosaic`) van en dos columnas: la foto manda y el texto va debajo, nunca encima;
  - las etiquetas sobre una foto («0:24», «3 fotos») van en tinta al 72 % con blanco (≥ 5,5:1 incluso sobre blanco);
  - melocotón solo para favoritos, «Tal día como hoy», cartas y su voz;
  - Mes a mes con columnas de 5 rem como mínimo: con la letra del sistema muy grande pasa de tres a dos columnas;
  - la cámara usa los tonos noche; «Mirar juntas», botones de 64 px y letra de 22 px.
- **Álbumes** (D34, `src/ui/album.css`, `src/app/albums/`):
  - páginas cuadradas de 21 cm; todo en % y `cqw`, así la vista previa y el PDF son la misma página;
  - papel cálido (`--album-paper`) alternado con salvia, melocotón y arena; es papel impreso, así que los tokens `--album-*` no cambian en oscuro;
  - fotos con marco blanco (polaroid), un poco de giro y cinta; banda inferior para el pie en Caveat;
  - títulos y frases en Caveat (`--font-hand`); lo pequeño, en Nunito Sans;
  - dibujitos de trazo fino (`Doodle.tsx`), uno o dos por página, en salvia, dorado o melocotón, según la temporada del álbum;
  - las medidas del mes, en una etiqueta escrita a mano y pegada con cinta, nunca en una página de datos;
  - sobre una foto a sangre, el texto va en una nota pegada (su contraste no depende de la foto).
- **Calendario** (`CalendarScreen`, D44):
  - cuadrícula del mes sobre `--surface` (radio 22), de lunes a domingo, con días de 52 px de alto y el número en un círculo de 34 px;
  - hoy, número y anillo en `--c-memory`; el día elegido, relleno `--accent` con `--accent-ink`;
  - debajo de cada número, hasta tres puntos de 6 px con el color de su categoría: rellenos, lo que ya pasó; solo el contorno, lo previsto. Una leyenda pequeña en `--ink-3` lo explica;
  - el día elegido debajo, con un título de sección normal: lo previsto en una lista agrupada con su icono de categoría y lo apuntado con las filas del Diario.
- **Formularios con pliegues** (`Fold`/`Folds` en `src/ui/fields.tsx`, D44): lo opcional va en pliegues dentro de una superficie, con su título en negrita y, a la derecha, el resumen de lo escrito o «Añadir». Se abren solos si ya tienen algo. Lo esencial (qué, cuándo, dónde, notas) queda siempre a la vista.
- **El formulario (Apuntar, 014)**: un solo «Guardar», relleno, en la barra de arriba, que va pegada y se ve siempre (también con el teclado abierto); es el botón del formulario, así que Intro en un campo guarda. Cada título de formulario lleva su etiqueta. **Fecha y hora** (`DateField`, `TimeField`): un campo de la casa con lo elegido en palabras («Hoy, 29 nov», «Vie, 27 nov», «13:57»; vacío, «Elegir fecha» o «Elegir» en `--ink-3`) y su icono; al tocarlo, el selector del sistema (en Android, el calendario de Material; nunca ruedas propias). Juntas, la fecha ocupa tres quintos de la fila. El menú de Apuntar se queda como estaba: tres losetas en cristal de su color (003 P2) en el orden de `TILE_ORDER`, y las filas agrupadas debajo.
- **Elegir de una lista** (D49, `src/ui/picker.tsx`):
  - en el formulario, `PickField`: la etiqueta encima y una línea de 56 px con lo elegido (y su detalle debajo) y una flecha; vacío, «Elegir…» en `--ink-3`;
  - dentro de los pliegues, `PickRow`: la fila del pliegue con el resumen y una flecha;
  - la hoja (`OptionSheet`): grupos con su título en negrita, filas de 56 px con divisores y la marca a la derecha (círculo si es una, casilla si son varias; elegida, `--accent`); buscador con más de 8; las acciones al final con su icono sobre `--accent-soft`;
  - los chips, solo para 2 a 5 opciones cortas; más que eso, una hoja.
- **Saltar a un día o un mes** (`.jump`): cuadrícula de casillas de 52 px sobre `--paper`; la elegida en `--accent`; un punto `--c-memory` en las que ya tienen foto; las que no han llegado, solo con borde.
- **Medicación** (D45, `MedicationRows`, `.med-now`):
  - una lista agrupada sobre `--surface`, como la agenda: pastilla de Salud, nombre y dosis, y debajo lo que toca;
  - «Toca ahora» va en `--accent-text` y en negrita, y entonces «Dada» es el botón principal; si no toca, «Dada» es secundario. Nada de rojo ni de alarmas;
  - en un formulario, cada medicina va en su recuadro (`.med-edit`), con la fecha más ancha que la hora.
- **Icono de la app**: «J.», la J cursiva de DM Serif Display en marfil sobre `#1f332a`, con el punto melocotón (D18).

### Estado (revisión del 17/10/2026)

- Todas las pantallas siguen ya esta guía: se revisaron las 58, a 375–390 px, en claro y en oscuro.
- **Toques**: lo que queda por debajo de 44 px son las flechas de semana en Sueño de hoy, que se dibujan en 28 px y se tocan en 44 (P-05 en TAREAS).
- **Cifras en rango** («4 h 50 – 5 h 10»): cada cifra va con espacios que no se parten, y el bloque de sueño de Hoy baja a `--fs-xl` si el texto es largo.

### Hoja del sueño (D52)

- **Hoja del sueño** (`SleepSheet`, `.sleep-sheet`): la hoja de siempre en tonos noche (`--night`). Arriba, la hora grande (`TimeDial`, `.dial`): DM Serif Display a 3,5 rem, con «−1 min» y «+1 min» en círculos de 64 px a los lados y, debajo, «desliza o toca para cambiar» (o «ayer»). Después, una línea en `--night-ink-2` con lo que se va a guardar o lo que no cuadra, y el botón principal a todo el ancho en arena (`--night-seg-nap`). «Ha tomado» es un interruptor de fila entera (56 px).
- **Sin barra del sueño** (D85): el sueño en curso se ve y se para en el bloque del sueño de Hoy; ninguna otra pantalla lo enseña.
- **Gestos**: toda hoja se cierra arrastrando hacia abajo desde el asa o la cabecera; lo que se desliza (el arco, la semana, la hora) tiene siempre también su botón.

### El cielo del sueño (D52)

- **Fondo**: `--night` hacia `--night-deep`, un resplandor de `--night-glow` arriba y estrellas pequeñas y quietas (degradados radiales de 1 px en `--night-star`, en dos teselas de 230 y 170 px). Nada se mueve salvo el sueño en marcha.
- **Arco**: cada franja es un tubo de neón: el borde con el color pleno y un `drop-shadow` de su color, y el interior (`.arc__core`) mezclado con `--night-2`. Detrás, un halo difuminado de `--night-glow`. El sol y la luna brillan con su color.
- **Cristal**: el bloque de Hoy, la barra y la hoja llevan un borde de 1 px de `--night-glow` al 26 % y una sombra suave del mismo tono.
- **Pantalla de Sueño** (`.sleep-scope`): redefine los tokens de la página (`--paper`, `--surface`, `--ink*`, `--line*`, `--accent*`, gráficas y guía) con los de noche; sus hojas llevan la misma clase.
- **Widget** (Android): fondo en degradado con resplandor, estrellas (`widget_stars.xml`) y borde de luz; el resumen del día en un panel algo más claro (`widget_panel.xml`). No desenfoca: el resplandor, el borde de luz y el cristal del panel van precalculados con su transparencia en `colors_widget.xml`, que es al widget lo que `tokens.css` a la app (los tonos son los `--night-*`; un test, `src/native/widgetRes.test.ts`, impide colores sueltos en sus layouts y fondos). Sus cuatro tamaños se miden en el móvil de pruebas antes de darlos por buenos (P8: ColorOS informa un 2×2 como 148×148 dp, un 4×1 como 312×84 y un 4×2 como 335×158, así que el cuadrado pide 140 de alto). El segundo botón (terminar la noche) solo sale en el cuadrado, apilado; en la tira, el ancho y el mínimo hay uno, y la notificación conserva los dos.

### Fuera de la app (P8 del encargo 001)

- **Avisos**: en la barra de estado, la «J.» monocroma (`ic_stat_cuaderno`), teñida con el color del aviso: el salvia de `--accent` para citas, tomas, fotos y alimentación, y el índigo de la noche (`widget_accent`) para los del sueño. Los colores viven en `NOTICE_COLOR` (`src/app/reminders/notify.ts`) y un test los ata a sus fuentes. Los textos dicen la hora exacta («en marcha desde las 14:20», «la de las 20:00»), sin «¡Atención!» ni «pronto».
- **La notificación del sueño** (la que se queda mientras duerme o está despierta): la luna (`bedtime`) o el sol (`light_mode`) de Material Symbols Rounded, rellenos, en el índigo del widget, con el reloj que cuenta Android.
- **Icono de app**: la «J.» con el acabado de Cristal. Tile salvia, de `--accent-text` arriba a `--accent` abajo, con la luz entrando desde abajo (el salvia claro del tema oscuro al 55 %); la J en `--paper` y el punto en `--dot`. En Android, adaptativo (`ic_launcher_background` y `_foreground`) y temático (`_monochrome`, una tinta); en la web, `public/icon.svg` (con esquinas y la firma más grande, para la pestaña) y los PNG a sangre (`any maskable`) y el del iPhone, que salen de `scripts/build-app-icon.mjs`. Si cambia uno, cambia el otro.

### Sueño de hoy en dos niveles (D53)

- **Ahora** (`.sleep-now`): «Ahora» arriba en `--night-ink-2`, el arco grande a la misma altura que el del día (deja el hueco de la semana, AN-04), los botones y «Ver el día · desliza hacia abajo» con una flecha que se mueve un poco (quieta si se piden menos animaciones).
- **El día** (`.sleep-day-view`): la cabecera y la semana de siempre; abajo, la barra flotante (`.sleep-tools`): dos botones redondos de 56 px y, en medio, la píldora con las tres vistas (48 px), la elegida en `--night-3` con brillo.
- **Lista** (`.sleep-list`): tarjetas en cristal (`--night-2` al 88 %) con una raya de neón a la izquierda (arena para siestas y la mañana, azul para la noche); los ratos despierta, una línea centrada y pequeña con el sol.
- **Resumen** (`.sleep-sum`, `Ring`): anillos de 96 px con trazo de 8 y brillo; la cifra del centro en formato reloj («11:38») para que quepa. Las cifras, en una rejilla de dos columnas.
- Al cambiar de nivel o de vista, aparece con un acercamiento corto (`sleep-view-in`).

### Tendencias (D54)

- **Periodo**: píldora en cristal fija arriba (`.tperiod`), con las flechas, el rango y «Días / Semanas» separados por una línea.
- **Título** «Tendencias y estadísticas» en DM Serif Display, centrado, con una línea de explicación; las pestañas, en una fila que se desliza (`.tchips`), la elegida con borde `--night-seg-night` y brillo.
- **Tarjetas** (`.tcard`): título fuera en `--night-ink-2`; dentro, la gráfica, la leyenda y «Promedio: …» en negrita.
- **Gráficas** (`trends/charts.tsx`): líneas suaves de 2,5 px con brillo y un degradado debajo cuando es una sola; barras redondeadas; donut de 14 px; filas por día de 8 px. Colores por serie: noche `--night-seg-night`, siesta `--night-seg-nap`, despertarse `--night-sun`, tercera `--night-chart-3` y cuarta `--night-chart-4`; por orden de siesta o de rato despierta, arena, azul, rosa y verde agua. Las duraciones de los ejes, del donut y del arco van como «2 h 30», para no confundirlas con horas; en frases, filas y promedios, «2 h 30 min».
