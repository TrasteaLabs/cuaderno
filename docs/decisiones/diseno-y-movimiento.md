# Decisiones · Diseño y movimiento

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D10. Diseño propio «cuaderno», no Material por defecto · Revisada el 09/10/2026 (ver D12)

- **Por qué**: queremos que se sienta como algo hecho para vosotros, no como una plantilla.
- **Cómo**:
  - Base de papel cálido, tipografía serif en títulos y fechas, y fotos como protagonistas.
  - Muy pocas tarjetas: la línea temporal es texto con un raíl de fechas, no una pila de cajas.
  - Acento arcilla, con un toque salvia y ocre para las categorías.
  - Sin tonos rosas de bebé ni ilustraciones infantiles.

---

## D12. Nueva dirección visual: «Salvia», con fondo claro · Sustituida por D82 (07/11/2026)

- **Qué**: la familia elige la propuesta A (salvia y tinta verde) con el fondo claro de la B y su «Lo próximo» con fecha exacta. Recuerdos sigue el estilo de B.
- **Por qué**: el crema satura, y «papel crema + serif + arcilla» es además el patrón más típico de las interfaces generadas.
- **Qué implica**:
  - D10 sigue en lo esencial (diseño propio y pocas cajas), pero cambia la paleta.
  - Los detalles están en [DISENO.md](../DISENO.md).

---

## D15. Tipografía: DM Serif Display y Nunito Sans · Sustituida por D82 (07/11/2026)

- **Qué**: se sustituyen Fraunces y Figtree. DM Serif Display va en titulares y cifras protagonistas; Nunito Sans, redondeada y muy legible, en todo lo demás. Las dos van dentro de la app.
- **Por qué**:
  - Era la combinación de la propuesta A, que la familia eligió.
  - Fraunces con fondo crema y arcilla es el patrón más repetido de las interfaces generadas.
  - Nunito Sans es más cálida que Figtree para una app familiar, sin perder legibilidad en letra pequeña.
- **Cuidado**: DM Serif Display solo tiene un peso y no rinde en letra pequeña. No se usa para texto corrido ni para etiquetas.

---

## D18. Icono: «J.» · Tomada (09/10/2026)

- **Qué**: la J cursiva de DM Serif Display, la tipografía de la app, en marfil sobre verde tinta, con un punto melocotón detrás, como una firma.
- **Por qué**:
  - Lo pidió la familia: una J, la inicial de la niña, elegante, minimalista y con personalidad.
  - Al usar la propia letra de la app, el icono y la interfaz hablan el mismo idioma.
  - El punto da carácter sin adornos y sustituye a la primera idea, un punto sobre la J que chocaba con su remate.
- **Cómo**:
  - El trazado se extrae de la fuente.
  - Es un icono adaptativo con su versión monocroma (iconos temáticos de Android 13+).
  - La alternativa B (fondo salvia) quedó descartada por tener menos contraste en fondos de pantalla claros.

---

## D49. Elegir de una lista en una hoja y citas sin tipo · Tomada (17/10/2026)

- **Contexto**: la familia ve que, en una cita, los médicos como chips ocupan media pantalla y no tienen orden, y que «Qué cita es» no aporta: el asunto ya dice a qué se va. Pide aplicar lo mismo a todos los selectores al añadir fotos y momentos, y mejorar la accesibilidad de esas pantallas.
- **Hallazgo**: en una cita futura, el tipo solo cambiaba el texto de ejemplo del asunto. Decide qué apuntar (medidas, vacunas, diagnóstico, medicación) cuando la visita ya ha pasado.
- **Citas sin tipo**: el formulario de una cita es para qué es, día, hora, médico y notas. «Por qué fuisteis» aparece al abrirla el día que se va. En las listas, lo que aún no ha llegado se llama «Cita» (`visitKindLabel`); los avisos sin asunto dicen «Cita mañana» u «Hoy tenéis cita».
- **Elegir de una lista** (`src/ui/picker.tsx`): en el formulario, una sola línea con lo elegido; al tocarla, una hoja con las opciones agrupadas, filas de 56 px con su estado (radio o casilla) y buscador si hay más de 8.
  - **Médico o centro**: agrupados como en la Ficha (sanidad pública, privada y sin indicar; dentro, personas antes que centros), con su papel debajo. Al final, «Otro sitio» (se escribe sin guardarlo), «Guardar un médico o centro nuevo» (vuelve con él ya elegido) y «Ninguno». Una visita o cita nueva trae el médico de la última visita.
  - **Con quién** (recuerdos): una hoja para marcar varias personas, de las más repetidas a las menos, con un campo para añadir a alguien.
  - **Ideas de hitos**: «Elegir entre N ideas» abre la hoja, en dos grupos (lo que va aprendiendo y primeras veces); las ya apuntadas, al final y sin poder elegirlas.
  - **Día y mes** de la foto del día y del mes: tocar «Día 3» o «2 meses» abre una cuadrícula para saltar, con un punto en los que ya tienen foto; los días que no han llegado no se pueden elegir.
- **Dónde**: debajo del campo, los sitios de otros recuerdos con un toque (`knownPlaces`).
- **Fotos**: cámara, vídeo, galería y grabar van en una sola fila; las miniaturas, encima, solo si hay algo.
- **Accesibilidad**: los chips se tocan en 48 px aunque se vean de 40; los grupos de chips y los pliegues se anuncian con su etiqueta; el ejemplo de los títulos va en letra normal (en serif grande parecía ya escrito).
- **Los datos no cambian**: las citas guardadas conservan su tipo; los chips de pocas opciones (estado, cómo le sentó, cuándo puede leer una carta) se quedan como estaban.

---

## D59. Los registros, en una hoja sobre la lista, y volver deslizando · Tomada (19/10/2026)

- **Contexto**: SU-09, prioridad alta de la familia. Ver un registro llevaba a otra pantalla y editarlo, a otra más (49 sitios abren un registro). En el iPhone no hay botón atrás.
- **Qué**:
  - ver (`/registro/…`), editar (`/editar/…`) y apuntar (`/nuevo/…`) se abren en una **hoja sobre lo que había**: la lista se sigue viendo debajo, oscurecida, con su barra de navegación;
  - la hoja mide lo que su contenido (un hito corto deja ver media lista) y, si es largo, llega casi arriba;
  - **editar sustituye la hoja en el sitio** (la flecha vuelve a verlo) y guardar vuelve a verlo;
  - se cierra **arrastrándola hacia abajo** desde la cabecera, o desde el contenido si está arriba del todo, con la X o tocando fuera;
  - en cualquier pantalla apilada, **deslizar desde el borde izquierdo vuelve atrás** (en Android el gesto del sistema llega antes y hace lo mismo).
- **Cómo está hecho**: en un solo sitio, sin tocar los enlaces. Las rutas llevan `sheet` (`routes.tsx`); el armazón las pinta como hoja (`StackLayer` en `Shell.tsx`) y `Screen` cambia la flecha por la X. Los gestos están en `src/ui/stackGestures.ts`: el borde se reclama antes que los gestos propios de la pantalla (deslizar días), y lo que tenga gestos propios se marca con `data-gesture`.
- **Lo que no se pierde**: si un formulario tiene cambios, arrastrar o deslizar pregunta «¿Descartar los cambios?» y la hoja vuelve a su sitio. El botón atrás de Android cierra la hoja como antes cerraba la pantalla.

---

## D60. Deslizar a los lados y filas que se deslizan · Tomada (19/10/2026)

- **Pasar de un registro al siguiente** (SU-09): en la hoja de un registro, deslizar a la izquierda lleva al siguiente (más reciente) y a la derecha, al anterior, sin cerrarla. Van juntos los de su misma clase: los recuerdos (momentos, hitos, fotos del mes y entrevistas), y cada uno con los suyos las visitas, los sueños, los alimentos y las fotos del día. Las cartas, los papeles y lo que cuelga de otro (medidas, vacunas) no se deslizan. Al llegar al final, rebota. Lógica en `src/domain/neighbors.ts` (con tests).
- **Los meses de Recuerdos** se pasan igual, deslizando (además de las flechas).
- **Cómo está hecho**: la pantalla declara lo anterior y lo siguiente con `useScreenSwipe`; el gesto lo lleva `stackGestures.ts` y el cambio es un `replace` que entra por ese lado (la hoja no vuelve a subir). Lo que se desplaza a los lados (una tira de fotos) o tiene gestos propios (`data-gesture`) queda fuera.
- **Pendiente, deslizando la fila** (`SwipeRow`): a la izquierda, **«Mañana»** la quita de Pendiente hasta el día siguiente; a la derecha, en un trámite, **«Hecho»** (con su historial, como al cambiarlo en el trámite). Las dos con «Deshacer». Lo pospuesto se guarda en este móvil (`hoy_snoozed`), como las ideas de alimento descartadas: es cómo lo ve cada uno, no un dato de ella. Los avisos no cambian.
- **Borrar deslizando, no**: la propuesta lo incluía, pero un deslizamiento sin querer, si pasa el «Deshacer», deja el registro en la papelera y borra sus fotos (D36). Con el registro en una hoja (D59), borrar está a un toque y a la vista, que es más seguro para los datos de la familia.
- **Accesibilidad**: cada gesto tiene su botón para el lector de pantalla (anterior y siguiente; «Mañana» y «Hecho»).

---

## D61. Animaciones con sistema: salir como se entra y el dedo manda · Tomada (19/10/2026)

- **Contexto**: la familia pidió que el siguiente foco fueran las animaciones, «para que se vea más sofisticada y premium»: interactivas, que respondan al uso, sin ser invasivas. Al pasar recuerdos deslizando había un parpadeo.
- **El parpadeo**: la hoja nueva llegaba vacía mientras leía el registro y la anterior desaparecía a medio camino. Ahora el registro de al lado se lee de antemano (una pequeña caché en `EntryScreen`) y la que sale termina su recorrido mientras entra la otra.
- **Salidas**: antes casi todo desaparecía de golpe. Las hojas bajan, las pantallas se van con un fundido hacia la derecha, los avisos bajan desvaneciéndose y el diálogo encoge. `usePresence` (`src/ui/presence.ts`) mantiene pintado lo que sale; la pila del armazón conserva el mismo elemento (una sola lista con claves), para que el gesto continúe sin saltos.
- **Respuesta al tocar**, el icono de la pestaña elegida da un pequeño salto, el contenido de una pestaña aparece subiendo apenas, las filas de Pendiente se recogen tras «Mañana» o «Hecho» y el fondo oscuro de una hoja se aclara con el dedo.
- **El sueño**: cambiar entre «Ahora» y el día es un fundido sin escalar, con el arco quieto (los dos a la misma altura, AN-04).
- **Tokens y reglas**: en [DISENO.md](../DISENO.md), «Movimiento».

---

## D62. Navegación ordenada con los gestos · Tomada (19/10/2026)

- **Contexto**: SU-09, punto 5 (AN-06): revisar los menús con los gestos nuevos. El mapa de pantallas ya era bastante plano (pestañas → apartado → registro en hoja, D59); los fallos eran un camino repetido y pestañas que solo se cambiaban tocando.
- **Una sola entrada al sueño**: «la niña → Sueño» llevaba a las estadísticas y Hoy o el Diario, a Sueño de hoy. Ahora todo entra por Sueño de hoy; las estadísticas, Su ritmo y la Guía están en su esquina, en «Ahora» y en el día (AN-03).
- **Pestañas deslizando**: en Papeles (Trámites, Ayudas, Documentos), Alimentación (Sin probar, Probados) y Crecimiento (peso, longitud, perímetro e IMC), deslizar a los lados cambia de pestaña; el contenido entra por ese lado, también al tocarla. La pantalla no se va: solo acompaña un poco al dedo (`useTabSwipe`, `inPlace`). **Cambiado el 23/10/2026** (PF-01): aun así, la pantalla entera, cabecera incluida, se movía hasta unos 70 px y a la familia le parecía que «se iba demasiado». Ahora la pantalla no se mueve: solo el contenido de la pestaña (`.pane`) sigue al dedo, como mucho unos 30 px (`PANE_FOLLOW`), y el nuevo entra desde 24 px. En las Tendencias del sueño, deslizar sigue cambiando de semana, y la gráfica de crecimiento conserva su gesto de recorrer las medidas.
- **Lo que se queda**: Almacenamiento y Su archivo, en Ajustes y en Copia de seguridad (es donde se piensa en ellos); el perfil, desde la foto de Hoy, la pantalla de la niña y Ajustes.

---

## D63. Movimiento como en iOS: revisión tras el vídeo de la 1.7 · Tomada (20/10/2026)

- **Contexto**: con la 1.7 en el móvil de pruebas, las animaciones se veían «un poco lageadas», con animaciones solapadas y «clunky». La familia mandó un vídeo y pidió una revisión a fondo, con referencias de cómo lo hacen las apps modernas y Apple.
- **Lo que mostraba el vídeo** (analizado fotograma a fotograma):
  - entrar y volver de una pantalla era un fundido de pantallas enteras: durante un instante se leían las dos a la vez;
  - al volver, la barra del sueño y la de abajo aparecían de golpe debajo;
  - en el carrusel, la foto nueva llegaba desvaída (se estaba cargando) y la hoja que entraba no iba pegada a la que salía: se veía el Diario entre las dos;
  - al cambiar de pestaña, un fotograma en blanco (el fundido de la pestaña sobre una pantalla que aún se pintaba).
- **Referencias**: las transiciones de iOS (Ionic: 540 ms, `cubic-bezier(0.32, 0.72, 0, 1)`, la de debajo a −33 % y oscurecida) y las reglas de Emil Kowalski (`emilkowalski/skills`: nunca `ease-in` en la interfaz, solo `transform` y `opacity`, pulsar a 0,97 en ~100 ms, gestos que deciden por la velocidad y terminan desde donde están, rebote progresivo).
- **Qué cambia**: pantallas como en iOS (con la de debajo apartándose, también al volver desde el borde siguiendo al dedo); hojas con la curva de iOS; carrusel pegado y con las fotos preparadas de antemano (en memoria: direcciones, datos y decodificadas); cambiar de pestaña sin animación; respuesta al tocar sin rebote y con atenuación en las filas; las barras de abajo siempre pintadas, cubiertas por lo que se abre; sin desenfoques en lo que se mueve. Las reglas, en [DISENO.md](../DISENO.md), «Movimiento».
- **Cómo se comprueba**: grabando fotograma a fotograma en el navegador la posición de cada capa (sin solapes ni huecos); y en el móvil, con un vídeo, que es lo que de verdad cuenta.

---

## D64. Animaciones interactivas solo donde aportan · Tomada (19/10/2026)

- **Contexto**: la familia pidió valorar animaciones «de vanguardia», pero sin saturar la app: solo donde una animación interactiva quede bien de verdad. La base de movimiento (D61, D63) ya estaba resuelta.
- **Qué se hace** (cuatro sitios, los momentos que más importan):
  - **visor de fotos** (`PhotoViewer`, `src/ui/flight.ts`): la foto crece desde su miniatura y vuelve a ella al cerrar (escala uniforme y recorte con `clip-path`, como en Fotos de iOS); se cierra arrastrándola arriba o abajo, con la foto siguiendo al dedo, encogiendo y el fondo aclarándose; al soltar decide la velocidad o lo recorrido. Si la miniatura ya no se ve o la foto está ampliada, se cierra con un fundido;
  - **arco del sueño**: una siesta o una noche recién apuntada se traza de su inicio a su fin; al deslizar la hora en la hoja del sueño, un toque háptico en cada cuarto de hora (en el móvil);
  - **crecimiento**: la línea se alarga hasta la medida recién apuntada y el punto aparece al llegar;
  - **vacunas**: la marca de la dosis recién apuntada se traza; si completa su edad, esa edad se queda arriba (no se pliega en «Lo puesto») mientras la pantalla siga abierta, y su punto se llena.
- **Lo recién apuntado** (`useFresh`, `src/ui/fresh.ts`): solo se anima lo que aparece mientras la pantalla está montada, y en cuanto vuelve a verse (al cerrar el formulario). Abrir una pantalla nunca anima lo que ya había.
- **Descartado**: View Transitions para las pantallas (ya hay un sistema con gestos), rebotes generalizados, confeti, Lottie, pasar páginas del álbum en 3D, paralaje decorativo y entradas escalonadas de listas: llamativos la primera vez y cansan a la décima.
- **Con «menos animaciones»**: se ve directamente el estado final; el visor se abre y se cierra sin viaje.

---

## D82. Cristal, el lenguaje de la casa, en Cuaderno · Tomada (07/11/2026)

- **Contexto**: el encargo 001 (su carpeta de spec y plan, retirada del repo en el 021) lleva toda la app a Cristal, el lenguaje de diseño de la casa (manual en el plugin de Becario, `estilo/cristal.md`), como anunciaba D80. La familia eligió la variante B, «Ventana de luz», con la noche solo dentro del sueño (06/11/2026); el plan se aprobó el 07/11/2026.
- **Qué sustituye**: D12 (Salvia) y D15 (Nunito Sans). De D61 y D63, la entrada de pantallas estilo iOS y la curva «de iOS»; de D68, lo que prohibía el cristal y los degradados. Lo demás de esas decisiones se queda (el dedo manda, salir como se entra, lo recién apuntado se cuenta, papel y mano en los álbumes, la estética del sueño).
- **Qué se queda de Cuaderno**: salvia, nube y melocotón son su color; el índigo de la noche, solo en lo del sueño (D52); los álbumes y su PDF son papel impreso (D34); los pictogramas de alimentos no se tocan; su voz habla a los dos («vosotros»).
- **Decisiones del plan** (las once):
  1. **Desenfoque solo en lo quieto con contenido detrás**: la barra de pestañas y la barra del sueño. Las tarjetas y listas llevan el mismo relleno, borde y sombra, sin `backdrop-filter`. Si la medida de fluidez pasa del 15 % de fotogramas lentos, también esas dos barras pasan a opaco, y se apunta.
  2. **Hojas, diálogos, el visor y el texto largo**, en material opaco (95–97 %).
  3. **La escena no respira en reposo**: cambia con otra foto, con el tema y en el arranque.
  4. **Se mantiene el «vosotros»** de Cuaderno.
  5. **Fuera la entrada de pantallas estilo iOS** (D61, D63): una fila abre su detalle naciendo de ella, cambiar de pestaña es un fundido y volver deshace el camino. En el iPhone se queda el gesto de borde, que arrastra la pantalla 1:1; en Android, el botón o gesto de atrás del sistema hace lo mismo, animado al soltar (el WebView no da el progreso del gesto predictivo).
  6. **El «+», en tinta** (blanco en oscuro): es la acción principal de la casa.
  7. **`check:tokens` vigila** colores, letra, radios, sombras, tiempos, curvas y desenfoques escritos a mano, con un tope que solo baja y llega a 0 al final del encargo. Los espaciados y medidas de maquetación quedan fuera (pasos de 4 al tocar cada pantalla).
  8. **Todas las pantallas (H7)**: los componentes compartidos pasan `revisar-pantalla` entera; las pantallas que solo los usan se dan por buenas con su captura en claro y en oscuro.
  9. **La APK de las medidas** es una compilación release no depurable de «Cuaderno dev» (`perf`); encima de la app de la familia solo se instala al publicar.
  10. **Newsreader entra** (`@fontsource/newsreader`) para las cartas y su voz.
  11. **El selector de hora del sueño** deja la rueda por «−1 min / +1 min» y deslizar: Cristal no usa ruedas de fecha.
- **Letra**: Google Sans Flex en toda la interfaz, recortada y dentro de la app (`src/ui/fonts/`, `npm run build:fonts`), con redondez 50 en el texto y 100 en las cifras. Segunda letra solo en sus momentos: DM Serif Display en su nombre (cabeceras de Hoy y de la pantalla de la niña, y su inicial) y el título de las guías; Newsreader en las cartas y su voz; Caveat en los álbumes y las notas pegadas. Lo vigila `src/ui/fonts.test.ts`.
- **Contraste**: todo texto da 4,5:1 sobre su cristal y sobre la escena más clara y la más oscura, en claro, oscuro, trabajo y noche (`src/ui/tokens.contrast.test.ts`). Para pasar, el terciario y «hoy» se oscurecieron en claro (`#44544c`, `#7e3e24`).
- **Dónde está el detalle**: [DISENO.md](../DISENO.md) (Cristal en Cuaderno) y los tokens de `src/ui/tokens.css`. Salvia queda en DISENO.md como historia.

## D83. La hoja sube y se baja con el dedo; todo lo que se mueve, con muelles · Tomada (08/11/2026) · Sustituida en parte por D84

- **Contexto**: la casa cambió la tercera firma de Cristal (D22 del departamento gráfico, 08/11/2026, en `estilo/cristal.md` §3 del plugin de Becario). Se vio en «Tal día como hoy» en el móvil de pruebas: la pantalla que crecía desde su miniatura «se abre como desde el centro» y no le gustó; prefiere que la hoja suba de abajo arriba y que se pueda bajar con el dedo, como en iOS y en Android. Lo lleva el paquete P9 del encargo 001.
- **Qué cambia**: la decisión 5 de D82 («una fila abre su detalle naciendo de ella») y lo que quedaba de D61 y D63 sobre cómo termina un gesto (con la curva de la casa). Lo demás de D61 se queda: el dedo manda y salir es el camino de ida al revés.
- **La hoja**:
  - Hojas y detalles suben desde el borde de abajo con el muelle normal (el amplio si ocupan toda la pantalla), con el velo del 0 al 35 % según lo que han subido. Ninguna fila ni tarjeta crece hasta ser la hoja.
  - Se bajan arrastrándolas 1:1, desde la cabecera o desde el contenido si está arriba del todo (si no, el gesto es del desplazamiento). Hacia arriba solo ceden un cuarto.
  - Al soltar manda la velocidad: se cierra con más de 600 px/s hacia abajo o si, con la que lleva, acabaría por debajo del 40 % de su alto (posición + velocidad × 0,18 s); si no, vuelve. El muelle sigue con la velocidad del dedo.
  - La cruz, el velo y «atrás» la bajan con el muelle rápido. Si se toca mientras baja, vuelve a subir desde donde está.
  - En el iPhone, el gesto de borde baja la pantalla un poco y la encoge hasta el 95 % mientras se arrastra (como predictive back); al soltar, la misma regla.
- **El visor de fotos** sigue volando desde su miniatura: es la foto misma, no una tarjeta que crece (decisión del 08/11/2026). Va con muelles y se baja con el dedo con la misma regla.
- **Muelles**: amortiguación 0,9 (sin rebote visible) con rigidez 1400 (rápido), 700 (normal) y 300 (amplio); `--spring-*` en `src/ui/tokens.css`, `animateSpring` en `src/ui/motion/spring.ts`, integrado por tiempo. Lo que se mueve por CSS sin dedo usa el mismo muelle precalculado en `linear()` (`--ease-spring-*`); Safari sin `linear()`, la curva de la casa. La curva de la casa queda para fundidos y el arranque.
- **Fuera de este encargo**: el panel que entra por la derecha en pantallas grandes (Cuaderno solo se usa en dos móviles). Donde hoy se abre una hoja encima de otra, se apunta en `ESTADO.md`; no se rehace aquí.
- **Dónde está el detalle**: [DISENO.md](../DISENO.md) («Movimiento y las tres firmas») y el plan del encargo 001 (retirado del repo en el 021).

## D84. Android manda en Android: letra de M3, pantallas de lado y hojas de abajo · Tomada (09/11/2026)

- **Contexto**: tras usar la 2.3.0 en el móvil de pruebas, quien mantiene la app vio la letra «gigante» en muchos sitios y las animaciones «a saltos». Cristal ponía los nombres de los roles de Material 3 con los tamaños de iOS (cuerpo y botón a 17) y hacía subir desde abajo todas las pantallas (D83), que además se cerraban tirando hacia abajo y chocaban con los gestos propios (Sueño de hoy se cerraba al pasar al día). Decidió «seguir los criterios de diseño de Android para Android» y, de Apple, solo el cristal en las barras y la luz de contacto. Lo lleva el encargo 002 (su spec y su plan, retirados del repo en el 021); el inventario de todo lo que cambia estaba en el documento «Cristal en Android» (retirado también).
- **Qué cambia de D83**: su regla «hojas, detalles y pantallas suben desde abajo» queda solo para las hojas y las cubiertas. Se retiran el cierre tirando hacia abajo de las pantallas y el gesto de borde propio (baja y encoge al 95 %). Se quedan los muelles, el velo de las hojas, las reglas de soltar y el visor.
- **La letra**: la escala de M3 en px de CSS (= dp), una sola para el Android y el iPhone, con los valores de la maqueta aprobada: cuerpo 16/24, apoyo 14/20, pie 12/16, botón 14/20 a 500 (el grande, 16), barra superior 22/28 a 500, título de pantalla 28/36 a 700, sección 16/24 a 600, hoja 22/28 a 500, diálogo 24/32, cifra destacada 45/52, su nombre 40/44 en Hoy y en la pantalla de la niña, pestañas 12/16 a 500. Pesos de 300 a 700, nada de 590 ni 510; espaciado entre letras 0. Los campos nunca por debajo de 16 (Safari). Con la letra del sistema grande, lo de más de 16 crece menos que el cuerpo y el orden de la escala no se invierte (`--big-k`).
- **Siete clases de superficie**, cada una con su regla:
  - **Pestaña**: *fade through* de M3: la que entra aparece creciendo de 0,92 a 1 en 300 ms (el tamaño con la curva estándar y la opacidad con `--ease-out`). La que sale no se puede apagar en el primer 35 % como pide M3: `<Activity>` la oculta en el mismo pintado (D63).
  - **Pantalla** (toda ruta de la pila sin `sheet` ni `cover`): eje X de M3. La que entra recorre 30 px (`--shift-axis`) desde la derecha y aparece entre el 35 y el 100 %; la de debajo va 30 px a la izquierda y se apaga en el primer 35 %; entra con `--spring-normal` y vuelve con `--spring-fast` por el mismo camino. **Nunca se cierra hacia abajo ni desde el borde**: atrás es el del sistema (Android) o el de Safari.
  - **Hoja** (registro, nuevo y editar, y `Sheet`): sube y se baja con el dedo como en D83, con un margen de 100 ms tras llegar arriba del contenido (Vaul). Una sola forma, la modal de M3: pegada abajo, esquinas de arriba, asa que se toca en 48 px y se pulsa («Bajar la hoja»).
  - **Cubierta** (cámara, recortar foto, recortar vídeo): sube con `--spring-wide` y baja con `--spring-normal`; se cierra con su cruz o atrás. El visor sigue volando desde su miniatura y es lo único con descarte vertical.
  - **Diálogo** y **aviso**: sin cambios.
  - **Dentro de una pantalla** (pestañas internas, día o registro siguiente): sin cambios.
- **Un eje, un dueño**: vertical, las hojas, el visor y lo que se desplaza; horizontal, las pantallas, los carruseles y las pestañas internas. Lo que tiene su gesto dentro de una hoja lleva `data-gesture`.
- **Curvas**: las de M3: `--ease-standard` (0.2, 0, 0, 1) y `--ease-out` *emphasized decelerate* (0.05, 0.7, 0.1, 1). `--ease-house` conserva el nombre y vale la estándar.
- **Marco**: la barra de pestañas de M3 (píldora detrás del icono elegido) sobre el cristal; la barra superior que se pliega (el título pequeño sale cuando el grande se va).
- **«Menos animaciones»**: todas las clases, en un fundido de 150 ms sin moverse.
- **Se quedan** (decidido por la familia): el registro como hoja, el toque a 0,97 y la luz de contacto (esta última, sustituida por la capa de estado en D98).
- **Tras la entrega** (09/11/2026): el Diario pasa a la luz de su foto, como Hoy, Recuerdos y la pantalla de la niña (cambia lo que D82 decía de él), y las cabeceras de mes solo pintan su fondo cuando se quedan pegadas arriba. La hoja va en su propia capa para que su sombra no tire fotogramas al subir.
- **Fuera**: el atrás predictivo con progreso real (haría falta un plugin nativo: el WebView recibe atrás ya hecho) y el gesto de borde 1:1 en el iPhone. El manual de Cristal y las otras apps, en sus pasos (el documento «Cristal en Android», apartado «Por app», retirado del repo en el 021).
- **Dónde está el detalle**: [DISENO.md](../DISENO.md) («Letra» y «Movimiento y las clases de superficie») y el plan del encargo 002 (retirado del repo en el 021).

## D98. Cuaderno sigue Cristal 1.4 · Tomada (17/11/2026)

- **Contexto**: el manual de la casa subió a la versión 1.4 (accesibilidad medida, no supuesta). El encargo 011 (`docs/encargos/011-cristal-1-4/`) pone Cuaderno al día. Sigue valiendo D82 (Cristal), D83 (muelles) y D84 (Android manda en Android); esto las completa y sustituye una cosa: la luz de contacto de D84.
- **Qué cambia**:
  - **Contraste medido** (`src/ui/tokens.contrast.test.ts`): texto a 4,5:1 sobre la escena «trabajo», sobre el cristal de los controles, en las pastillas `--c-*` usadas como texto, en los atenuados (un solo token, `--fade-text`, en vez de opacidades sueltas) y en la noche; el aro de foco `--focus`, a 3:1, igual que los tonos de las gráficas.
  - **Al pulsar, la capa de estado de M3** en CSS (`src/ui/state-layer.css`, 10 % al pulsar y 8 % con ratón), en lugar de la luz de contacto, que se retira entera. La escena de Hoy ya no se mueve al abrir; la firma del arranque es la edad que cuenta.
  - **Teclado y capas** (`src/ui/layers.ts`): una pila; el foco entra al abrir, lo de detrás queda `inert`, Esc cierra solo la de arriba y el foco vuelve. En borrar, el foco empieza en «Cancelar». Los campos llevan aro de foco.
  - **Lector de pantalla**: la edad animada va oculta y una región `aria-live` la dice una vez; las hojas con título anuncian un solo cierre. Los bucles se paran con «menos animaciones» del sistema y del ajuste de la app.
  - **Gráficas**: la letra a su tamaño real (11 en ejes, 12 en datos; `svgScale.ts`), dos colores con significado (noche y siesta), las siestas siguientes en tonos del mismo color con su nombre al final de la línea, y la media del periodo como línea discontinua «Promedio».
  - **Zonas táctiles de 48 px** también en los controles pequeños.
- **Excepciones aceptadas** (escritas en `DESIGN.md`): el texto de lo desactivado queda fuera del contraste (WCAG); el foco del arco del sueño es un trazo de 30 px; el aro de la conversación del asistente va hacia dentro; «el dinero» del manual no aplica; las celdas del calendario a 360 px miden unos 46 de ancho; las zonas de `.food-chip` se rozan 2 px entre filas.
- **Por qué**: la familia usa la app a diario y la accesibilidad tiene que estar medida con tests, no a ojo. Quita de D84 lo que dejaba de ser verdad (la luz de contacto).
- **Dónde está el detalle**: [DISENO.md](../DISENO.md), `DESIGN.md` y `docs/encargos/011-cristal-1-4/`.

## D99. Cuaderno sigue Cristal 1.6 · Tomada (26/11/2026)

- **Contexto**: el manual de la casa subió a la versión 1.6, cuya novedad es D27, el movimiento de la web con sus números. El encargo 012 (`docs/encargos/012-cristal-1-6/`) pone Cuaderno al día. Sigue valiendo D82, D84 y D98; de D83 (muelles) sustituye solo lo de la hoja, que pasa a tiempo y curva en la web.
- **Qué cambia**:
  - **Curvas**: `--ease-enter` recibe la curva de M3 que antes era `--ease-out` (todos sus usos pasan a ella); `--ease-out` pasa a ser `0.23, 1, 0.32, 1` (pulsar y la cifra que viaja); `--ease-hoja` es `0.32, 0.72, 0, 1`, solo para la hoja.
  - **Al pulsar**, además de la capa de estado, el hundido a `scale(0.97)` (`--sink-scale`) en 160 ms; quieto con menos animaciones.
  - **La hoja por tiempo** (`Sheet` y las pantallas que se abren como hoja): abre en 500 ms y cierra en 350; se cierra pasado el 40 % o a más de 0,11 px/ms, y si no, vuelve en 250 ms. Las cubiertas, deslizar a los lados y las pantallas siguen con muelles.
  - **La cifra que viaja**: 500 ms con `--ease-out`; con menos animaciones, fundido de 150 ms.
  - **Capas**: las pantallas que se abren como hoja entran en la pila (Esc como atrás, foco dentro y de vuelta).
  - **Más contraste** del sistema: todo opaco y el borde marcado. **Letra**: espaciado de −0,02 em en los display. **Radios** `--r-xs` y `--r-tile`, y la sombra suave de las tarjetas como recurso elegido (nunca en hojas, chips ni lo que se mueve).
  - **Sello** «Hecho en casa, 2026» (con el nombre de quien mantiene la app y la ciudad, que aquí se quitan) en «Acerca de».
- **Por qué**: es el manual de la casa y la familia usa la app a diario: que lo pulsado se hunda y la hoja suba y baje con los mismos tiempos en todas las apps.
- **Dónde está el detalle**: [DISENO.md](../DISENO.md), `DESIGN.md` y `docs/encargos/012-cristal-1-6/`.

## D101. Lo que tapa una pantalla entera no se pinta · Tomada (29/11/2026)

- **Contexto**: el eje X de M3 (D84) apaga la pantalla de debajo en el primer 35 % y enciende la nueva desde el 35 %. Entre medias no se ve ninguna de las dos, y debajo seguía pintada la pestaña (transparente, sobre la escena) con su barra: abriendo una pantalla desde otra (Ajustes › Notificaciones), a mitad se veía Hoy. Lo encontró el inventario del encargo 014 (`docs/encargos/014-pulido-movimiento/inventario.md`) en 21 movimientos, a la ida y a la vuelta.
- **Qué se decide**: el movimiento no cambia (se eligió el eje X el 09/11/2026); se arregla lo que asoma. Lo que queda debajo de una pantalla entera (o una cubierta) **quieta** se oculta con `visibility: hidden` (`data-buried`): la pestaña, su barra y las pantallas de más abajo. La de arriba del todo no tapa (está entrando o saliendo) y lo que sale de la pila tampoco (deja ver lo de debajo mientras sale); una hoja no tapa. El cálculo es puro y con test: `coverIndex` (`src/app/stackCover.ts`), y lo aplica `Shell`. En el hueco solo se ve el fondo de la escena.
- **Además**: una sola forma de hoja (la suelta y la de la pila comparten una regla: material, borde de arriba, esquinas, sombra y su propia capa); la escena cambia de foto a trabajo en `--dur-wide` (420 ms), al ritmo de la pantalla, y no en `--dur-scene` (900): al volver a Hoy su luz llegaba 650 ms tarde.
- **Por qué**: es lo que la familia veía «raro de fondo» al abrir algo desde Ajustes. Y lo oculto no se pinta: menos trabajo mientras hay una pantalla encima.
- **Dónde está el detalle**: [DISENO.md](../DISENO.md) («Movimiento y las clases de superficie») y `docs/encargos/014-pulido-movimiento/`.
