# Decisiones · Contenido

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D6. Contenido orientativo incluido en la app, con fuente, solidez y fecha · Tomada

- La app no descarga nada ni genera recomendaciones. Todo el contenido general procede de fuentes oficiales o de sociedades médicas, se ha revisado a mano y se marca su solidez.
- Lo no verificado no se incluye.
- El contenido se actualiza con nuevas versiones de la app. Si tiene más de 12 meses, la app avisa de que conviene revisarlo.

---

## D29. Guías como artículos, con fuentes numeradas · Tomada (11/10/2026)

- **Contexto**: las guías se leían como una sucesión de «titular, texto»: 43 de 81 titulares repetían su texto, la etiqueta «según AEP» aparecía en 24 puntos sin explicar nada y lo crítico quedaba tras «Ver todo» (las situaciones en que no se comparte cama eran el punto 5 de 16). La familia validó la auditoría y el [lienzo](https://claude.ai/artifact/NeuKCzPZ2nFXDFS2VJdTeM): guías integradas que apetezca leer, como un artículo con fuentes.
- **Qué es una guía ahora** (`src/content/guides/`, `src/app/guides/Article.tsx`, ruta `/guia/:id`):
  - título, entradilla con el mensaje principal, minutos de lectura, fecha de revisión y número de fuentes;
  - «Lo esencial» como único bloque destacado, antes del índice;
  - apartados con encabezados reales (`h2`), texto seguido y, solo cuando explican algo, ilustraciones o comparaciones;
  - las fuentes, numeradas por orden de aparición: un número pequeño tras cada frase abre una hoja con esas fuentes y su enlace, y la lista completa va al final.
- **La solidez se dice solo cuando importa**: «· orientativo» tras la frase, y el recuadro «Las fuentes no coinciden» (temperatura, días entre alimentos nuevos, grumos, yogur y queso, frutos secos), donde sí se nombra a cada organismo porque la diferencia es la información. Desaparece «según X»: el organismo de una recomendación está en sus fuentes. Los paréntesis «(AEP)» del texto verificado no se muestran: la redacción los resuelve sin tocar la investigación.
- **Trazabilidad, sin añadir contenido**: cada frase declara de qué punto verificado sale (`from`, el principio exacto de su texto) y de ahí salen sus fuentes, su número y si es orientativa. Un test exige que cada `from` encaje con un solo punto, que ningún punto verificado se quede fuera de las guías y que solo dos frases de enlace vayan sin punto. Redactar es ordenar y unir; nunca añadir.
- **Ilustraciones** (`figures.tsx`): dibujan lo que ya dice el texto de su apartado, con los tokens (claro y oscuro), y su texto importante va también en HTML. Si cambia el texto, se revisa el dibujo, como con los pictogramas.
- **Sus datos, con su estilo**: en la guía de su etapa de alimentación, «(su nombre), ahora» (edad, alimentos probados, alérgenos) con su nombre y enlace al registro; en la guía de sueño de su edad, su rango de horas sobre la referencia.
- **Navegación**: la pestaña Guía de Sueño y la guía de alimentación son índices de artículos (las etapas, en una línea de tiempo con la suya marcada). Semanas enlaza a la guía de su edad en vez de repetir su texto. Los saltos del índice son directos, sin animación.
- **Fuera**: `GuidePoints`, `StrengthTag` y los titulares cortos (`guideShort.ts`); las líneas «Fuente: AEP» de la ficha de un alimento. `GuideBlock` y `GuideSource` quedan para las notas de referencia junto a datos suyos (crecimiento, vacunas, papeles, horas de sueño).

---

## D71. La guía de la fiebre: qué entra y qué no · Sustituida por D79 (26/10/2026)

- **Contexto**: la tarea 6 de la 2.2.0 trae la primera guía de salud como artículo, «Fiebre: qué hacer y cuándo consultar» (`src/content/guides/fever.ts`, `/guia/fiebre`), desde la investigación de [fiebre.md](../investigacion/fiebre.md). La niña tendrá menos de 3 meses hasta mediados de enero de 2027: es el tramo en el que se apuntarán las primeras fiebres.
- **Fuentes**: las de familias sostienen (AEP En Familia, el Comité Asesor de Vacunas de la AEP y el NHS); las de profesionales (AEPap, que es una sección de la AEP, y SEUP) solo acompañan a lo que una de familias ya dice; de NICE, solo la vía de medida y algún signo suelto, nunca su semáforo. La OMS, fuera. La Junta y el SAS, para los teléfonos (061, 112 y Salud Responde).
- **Sin dosis (D45)**: no entran cantidades, horas entre tomas, la edad desde la que se da cada antitérmico ni cuándo se podría alternar. Sí entran tres avisos que no son pautas: no alternar ni dar a la vez paracetamol e ibuprofeno, salvo que lo indique su pediatra; aspirina, no; y, con menos de 3 meses, ninguna medicina por vuestra cuenta sin que la haya visto un médico, con la excepción del paracetamol que el CAV-AEP y el NHS recomiendan tras la vacuna del meningococo B (sin decir cuánto: el prospecto y su pediatra).
- **Menos de 3 meses, primero**: su apartado es el segundo de la guía (antes de cómo medir y de lo que vale en casa) y el primer punto de «Lo esencial»: a esa edad, la fiebre es para que la valore un médico de forma urgente, en cualquier caso. El plan lo ponía como el primero de «cuándo consultar»; se adelanta para que no se lea antes «no hace falta medicina».
- **Cuando las fuentes no coinciden**: el umbral por vía de medida y dónde ponerla durante una convulsión van en «Las fuentes no coinciden» (D29). En cuánto tiene que durar la fiebre para consultar, la guía sigue a la AEP (de 48 a 72 horas, la referencia en España) y no al NHS ni a NICE (5 días); la diferencia queda en la investigación.
- **Las cifras para consultar** (de 3 a 6 meses y más de 39 °C; 40 °C a cualquier edad) entran como lo que publica la AEP, citadas. La app nunca las aplica a una temperatura apuntada: lo que se muestra junto a un episodio depende solo de la edad (tarea 8).
- **Fuera**: los antitérmicos para prevenir la fiebre de las vacunas en general (el CAV-AEP lo desaconseja con la excepción del meningococo B, que entra como se dice arriba); la habitación a 20–22 °C (no coincide con «Dormir seguro»); la medicación de rescate de una convulsión; lo que hace más probable que se repita; y lo que solo dicen las fuentes para profesionales (porcentajes de riesgo, el corte de los 21 días, la fiebre medida en casa que ya no está en la consulta).

## D73. Los dientes de leche: una fuente por par de dientes y qué entra · Sustituida por D79 (26/10/2026)

- **Contexto**: la tarea 9 de la 2.2.0 trae la referencia de los 20 dientes de leche para el mapa de Dientes (tarea 10), desde la investigación de [dientes.md](../investigacion/dientes.md). `scripts/build-content.mjs` genera `src/content/teeth.json` desde `dientes.json`, y `src/content/teeth.ts` pone a cada diente su nombre llano, por el lado de ella, y su número FDI por dentro, que nunca se enseña.
- **Una fuente por par de dientes**: la AEP no publica una ventana por diente, solo la de los primeros (de 6 a 12 meses, casi siempre los incisivos centrales de abajo). Esos dos dientes llevan la de la AEP, con su alcance («los primeros dientes») y lo mismo que ya dice Su desarrollo; los otros nueve pares, la tabla de la ADA, la única fuente para familias con una ventana por diente. La AAP reproduce la tabla de la ADA: para las ventanas no suma. Todas son orientativas y van con «no hay reglas fijas» al lado.
- **Cuando las fuentes no coinciden**: la AEP, la ADA (con la AAP) y el NHS van en «Las fuentes no coinciden» (D29). La SEOP, Familia y Salud (la AEP) y la AAPD (para profesionales) se quedan en la investigación.
- **Quién sostiene**: la AEP, el NHS y la ADA; la AAP y la FDA suman en lo que no es la tabla. La SEOP solo acompaña: tiene como colaboradoras a marcas del tema. No se ha encontrado un aviso de la AEMPS sobre geles ni collares; en eso la app sigue a la AEP (benzocaína y ámbar, no).
- **La fiebre**: la misma frase, con las mismas fuentes, que la guía de la fiebre («La fiebre no se debe a los dientes…»). Que el NHS y la AAP hablen de una temperatura algo más alta por debajo de 38 °C no la cambia, y se queda en la investigación.
- **Sin dosis (D45)**: el analgésico, solo por boca y nunca sobre las encías; cuál puede tomar a su edad y cuánto lo dicen el prospecto y su pediatra.
- **Fuera**: darle fruta y verdura cruda para morder (lo propone el NHS; choca con la AEP y con la guía de alimentación), los geles de farmacia y los de lidocaína, la primera visita al dentista, el criterio de PrevInfad para profesionales sobre cuándo un retraso es «anormal», el barniz y los suplementos de flúor, el hilo dental y cuánto flúor de los 3 a los 6 años.

## D77. El contenido que caduca: enero o al año, y una sola línea en Ajustes · Tomada (26/10/2026)

- **Contexto**: la tarea 13 de la 2.2.0 (C5) trae el calendario de revisión del contenido general: `src/content/REVISION.md` (para leer) y `src/content/revision.ts` (`CONTENT_BLOCKS`, que lee la fecha de cada módulo y nunca la copia; un test exige que la tabla diga lo mismo).
- **En enero**: vacunas (el calendario de Andalucía y el común salen a principios de año), ayudas (convocatorias e importes del año) y trámites (plazos e importes). La skill `contenido-con-fuentes` ponía los trámites «al año»; el plan de la 2.2.0 los pasa a enero, porque sus plazos e importes cambian con el año. **Al año, en su mes**: desarrollo, crecimiento (la fecha de la OMS es la de la consulta), alimentación (la más antigua de sus dos JSON), sueño, fiebre y dientes.
- **Ayudas con una fecha para todas**: la fecha de revisión de las ayudas (hoy `aidsReviewedAt`, en `src/content/ayudas/estado.ts`) sigue en el 17/10/2026 aunque la escuela infantil se revisara el 26/10 (D76): en enero se revisan todas y la fecha pasa a esa.
- **Ajustes › Acerca de, una línea**: «Guías revisadas entre el 8 y el 26 oct 2026 · la próxima revisión, en enero de 2027». Pasado ese mes sin revisar, «la revisión de enero de 2027, pendiente». Si alguna pasa de un año, en vez de la próxima, cuáles («vacunas y sueño, revisadas hace más de un año», o «todas revisadas hace más de un año»: «con más de un año» se leía como la edad de la niña), destacado en tinta y en negrita, sin rojo: es un aviso de la app sobre su contenido, no sobre la niña.
- **La regla del año**, en un solo sitio (`isStale`, `src/domain/stale.ts`): más de 365 días. La usan `GuideSource`, los artículos y Ajustes.
- **El aviso al entregar, no en cada commit**: `node scripts/check-revision.mjs` sale con error si algún bloque ha pasado su mes; lo pasa la skill `entrega` (paso 1), no `npm run check`, que no debe ponerse rojo en enero por algo ajeno al commit.

## D97. Ideas de juego por edad con fuente · Tomada (15/11/2026)

- **Contexto**: el encargo 010 (spec y plan retirados del repo en el 021). En la prueba del asistente a los 15 meses (H31, pregunta 9) la herramienta `suggest_activity` solo tenía la lista de los CDC de la edad siguiente y el modelo se inventó un juego. La investigación está en [juego.md](../investigacion/juego.md) y `juego.json`; `scripts/build-content.mjs` genera `src/content/play.json`; `src/domain/play.ts` lo lee.
- **De dónde salen**: de guías oficiales (CDC, NHS y AAP; la AEP y la Junta de Andalucía no se dejaron leer y quedan para la revisión anual), de 6 a 8 ideas por tramo de 0 a 36 meses, redactadas con palabras propias, sin objetivo de desarrollo, sin pantallas y con la advertencia dentro cuando la fuente liga la idea a un riesgo. La solidez sigue la regla de siempre: dos fuentes de primer orden, `consenso`; una, `recomendacion`; solo de apoyo, `orientativo`. Es un bloque propio de la revisión anual (`juego`).
- **El tramo actual, no el siguiente**: las ideas son las del tramo de la edad que tiene ahora (meses cumplidos, sin edad corregida); la lista de los CDC es de la edad siguiente y se queda aparte, para fijarse, no para pedirle nada. En «Su desarrollo» van en su propio bloque de guía general, «Ideas para jugar», antes de «Al llegar a los…», con las fuentes plegadas. Antes de nacer, desde los 36 meses o con el tramo vacío, no salen.
- **El asistente solo propone las de la lista**: `suggest_activity` devuelve `play` con cada idea, su solidez y su fuente; su `note` y su `description` le piden elegirlas y contarlas con sus palabras, sin añadir otras y diciendo de dónde salen. Desde los 36 meses lo dice (`playNote`) y no inventa. No hay un comprobador automático: lo mide la prueba con el modelo real (H17).
- **Marca de origen**: la herramienta devuelve un solo origen. Con ideas de juego es el de juego («Ideas para jugar a su edad», con los organismos del tramo); la fuente de los CDC sigue en el contenido. Poner las dos en la marca pide cambiar `Tool` y la conversación: queda fuera.
- **Fuera**: ideas de 3 a 5 años, una idea en Hoy, apuntar o guardar ideas, y cualquier cosa que dependa de comprar algo o de una marca.
