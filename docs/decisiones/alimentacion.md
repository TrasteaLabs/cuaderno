# Decisiones · Alimentación

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D17. Mapa de alimentos: reglas que ordenan lo verificado, sin añadir nada · Tomada (09/10/2026)

- **Qué** (MEJ-06):
  - Cada alimento del catálogo tiene un nivel: «puede», «con cuidado al prepararlo», «con moderación» o «todavía no, desde X».
  - El nivel sale de su cautela verificada (`feeding.json`) y de la lista de qué evitar.
  - En la ficha se enseña siempre esa cautela, con sus fuentes.
- **Por qué no edades por alimento**: las guías (AEP, OMS, ESPGHAN, NHS) coinciden en que desde los ~6 meses no hay orden obligatorio. Inventar un calendario «a los 7 meses, X» sería falso; lo que sí existe son excepciones con edad (miel, sal, pescados grandes, frutos secos enteros…), y eso es lo que muestra el mapa.
- **Comprobación**: un test exige que cada regla corresponda a un alimento con cautela verificada.

---

## D23. Alimentación: decisiones de la familia sobre el análisis · Tomada (11/10/2026)

Análisis de alimentación (retirado del repo en el 021).

- **Imágenes**: pictogramas propios de corte y forma, y las fotos de la familia de cada intento. Sin fotos compradas.
- **Alérgenos**:
  - Fuera el contador «X de 14». Esa lista es la de etiquetado (UE 1169/2011), no una lista de introducción.
  - En su lugar, **una lista de los alérgenos que conviene ir introduciendo**, marcando a cuáles se ha expuesto ya y cuáles faltan. La familia lo pidió «según la etapa».
  - **Qué alérgenos y con qué edades** saldrán de la investigación A1. Por ahora, lo verificado es que se introducen desde el inicio, sin retrasarlos y de uno en uno (AEP 2018, ESPGHAN 2026), y que el gluten se introduce entre los 4 y los 11–12 meses. Si las fuentes no dan una edad para cada alérgeno, la lista no se reparte por etapas: se muestra entera desde los ~6 meses (D17).
- **«¿Cómo le sentó?»**:
  - La familia propuso «sin reacción / intolerancia / alergia», más notas.
  - **Se ajusta así**:
    - «Sin reacción»;
    - «Notamos algo» (qué, en las notas);
    - «Alergia o intolerancia diagnosticada».
  - **Por qué**: alergia e intolerancia son diagnósticos. En la mesa solo se puede saber que se notó algo, y la app no diagnostica. La tercera opción es para cuando el pediatra lo confirme. Ese diagnóstico se apunta también en la Ficha, que es donde se consulta en una urgencia.
  - **Las notas** recogen el detalle, como quería la familia.
  - **No hay escala de gravedad**: los registros antiguos con leve, moderada o grave se siguen viendo igual.
  - Se aplica en A4.
  - **Confirmado por la familia el 11/10/2026**: se queda así, en lugar de «sin reacción / intolerancia / alergia».
- **Arreglos A0** sin entrega propia: irán en la siguiente versión del módulo.

---

## D24. Alimentación: la ficha de un alimento es «cómo ofrecérselo» · Tomada (11/10/2026)

- **Contexto**: la familia revisó las fichas de BLW Ideas (zanahoria, huevo, pollo) y les sobra información. Análisis de alimentación, §13 (retirado del repo en el 021).
- **Qué entra**:
  - **Cómo ofrecérselo**: lo primero, rápido y visual, por forma de comer;
  - **Cómo prepararlo**;
  - **Conservación**;
  - debajo, en corto: las etiquetas, los motivos plegados, las fuentes y sus veces.
- **Qué no entra**:
  - vídeos ni enlaces a Shorts;
  - «cuándo ofrecerlo» (va en la guía por edad), salvo un límite de edad de seguridad, como una sola línea;
  - recetas (por ahora);
  - características nutricionales y curiosidades.
- **Aspecto**:
  - la ficha es la pantalla principal del módulo;
  - pictogramas propios del corte, con una mano como referencia de tamaño;
  - se diseña en un lienzo antes de programarla.
- **Contenido**: sale de la investigación A1, con fuente y fecha. **La conservación también** (AESAN, EFSA, USDA o FDA), con lo específico de bebés (restos del plato, recalentar, congelar raciones) solo si está verificado.

---

## D25. Alimentación: cómo queda el módulo (A2–A6) · Tomada (11/10/2026)

- **La ficha de un alimento es una pantalla propia** (`/alimento/:id`), no una hoja:
  - es la protagonista del módulo y en una hoja no cabía con aire;
  - se puede volver a ella con «atrás»;
  - la búsqueda se conserva al volver.
- **Sin lienzo previo.** D24 preveía un lienzo, pero la familia pidió avanzar sin parar salvo decisiones imprescindibles. Se ha diseñado directamente en la app, con la guía de Salvia, y se revisa sobre la app real. Si algo no convence, se cambia.
- **Orden de la ficha**:
  1. nombre, etiquetas («rico en hierro», «alérgeno: …») y su historial en una línea;
  2. si aún no puede: «Todavía no: desde…», con los motivos;
  3. **Cómo ofrecérselo**: puré o chafado · con la mano · trocitos, con un pictograma y el texto; debajo, la línea de atragantamiento, con fondo arena (llama la atención sin ser una urgencia);
  4. cómo prepararlo;
  5. conservación;
  6. «Más sobre este alimento», plegado: edad, cantidad, alérgeno, etiqueta, contaminantes, discrepancias y fuentes con fecha;
  7. sus veces y «Apuntar».
- **Forma elegida**:
  - la que se toque;
  - si no, la última con que lo tomó;
  - si no, la última elegida en otra ficha (se guarda en el móvil);
  - al principio, «con la mano» (desde el año, «trocitos»).
  - Es una preferencia de pantalla, no una pauta por edad: las fuentes dicen avanzar según lo que maneja.
- **Tipos de alimento** (verdura, fruta blanda, fruta dura, fruta pequeña, carne, ave, pescado, marisco, huevo, legumbre, cereal, pasta y pan, lácteo, queso, fruto seco, semilla, procesado):
  - dan la preparación general y las formas;
  - lo propio de cada alimento (su línea de seguridad y sus cautelas) va encima;
  - donde no hay indicación verificada para una forma (por ejemplo, el marisco con la mano), esa forma no aparece.
- **El mapa se calcula con los motivos**:
  - «con cuidado al prepararlo» solo si el alimento tiene una línea propia de atragantamiento o de preparación;
  - el gluten, el yogur o la etiqueta ya no cuentan;
  - entran los nuevos del CDC: maíz en grano, fresa, legumbres enteras, queso en tacos;
  - lo comprueban dos tests.
- **«¿Cómo le sentó?»** (D23):
  - «Sin reacción», «Notamos algo» o «Alergia o intolerancia diagnosticada»;
  - el historial se cuenta como hechos: «El 21 ene notasteis algo · después, 1 vez sin reacción»;
  - «Notasteis algo» va en melocotón; el rojo queda para «diagnosticada» y las urgencias.
- **«Cómo lo tomó»** pasa a ser una elección entre las tres formas. El texto libre antiguo se sigue viendo y editando.
- **Alérgenos que se introducen**: la lista del NHS (12), con cuáles ha probado, desde cuándo y la última vez, y «mejor no retrasarlo» en huevo y cacahuete. Sin calendario por etapas.
- **«Cada vez que come»** (la toma): 3 puntos visibles y «Ver todo», en la guía de cada etapa a partir de los 6 meses.

---

## D26. Alimentación: el registro de la niña primero; la guía, aparte · Tomada (11/10/2026)

Tras probar la 0.8.0, la familia vio que el módulo se había desviado hacia una guía por edad. Decisiones (respuestas 1–11 de la revisión):

- **Pantalla principal**:
  - el buscador arriba;
  - «Sin probar» (se abre por defecto) y «Probados», con filtro por grupo;
  - **sin selector de etapa**: el conjunto de alimentos no cambia por edad;
  - la edad solo aparece como excepción («Todavía no · desde los 2 años»), con su edad real, y esos alimentos van al final;
  - «Alérgenos que se introducen» queda como una fila plegada («6 de 12»).
- **Guía de alimentación** (`/alimentacion/guia`), en segundo plano, con un índice arriba:
  - por etapa (el selector vive aquí);
  - **qué evitar y hasta cuándo** (sale de la pantalla principal; se conservan sus fuentes);
  - cada vez que come;
  - alérgenos: cómo introducirlos.
- **Fuera el apartado de reacciones** («Si parece una reacción», síntomas y llamada al 112). Decisión de la familia: ante una reacción, irán al médico. El contenido verificado sigue en `feeding.json`, pero la app no lo muestra.
  - Se mantiene, porque es otra cosa, el punto de la guía de 6–8 meses que distingue arcada de atragantamiento.
- **Ficha**:
  - «Más sobre este alimento» desaparece; lo práctico pasa a **«A tener en cuenta»** (edad, cantidad, alérgeno, etiqueta, contaminantes salvo «bajo en mercurio», y las discrepancias entre fuentes);
  - **las fuentes, plegadas al final**;
  - «Sus veces» pasa a llamarse **«Registro»**.
- **Aviso al apuntar antes de tiempo**:
  - si se apunta un alimento antes de la edad que indica la información verificada, el formulario lo dice, con el motivo que aplica a su edad (la miel a los 8 meses, por el botulismo; a los 15, por el azúcar);
  - **no bloquea**: «Podéis guardarlo igualmente; si os lo indicó su pediatra, anotadlo en las notas».
- **Sin espera entre alimentos.** Nada impide apuntar ni sugerir otro alimento por haber probado uno.
  - Lo que dicen las fuentes: «de uno en uno», sobre todo los alérgenos (NHS, ESPGHAN, AEP). Solo el CDC y la AAP dan una cifra (3–5 días); la AEP dice «unos días» y el NHS no fija ninguna. No hay consenso sobre el plazo.
- **La idea de Hoy** (`domain/foodIdea.ts`):
  - **Una sola**, con «Otra» (vuelve en 7 días) y «Ahora no» (en 30). Cuando la idea es un alérgeno, se aparta el alérgeno entero.
  - **Orden**:
    1. alérgenos sin probar de la lista del NHS, con el alimento más fácil (crema de cacahuete, yogur, pasta…). Huevo y cacahuete van primero, porque las fuentes piden no retrasarlos;
    2. ricos en hierro;
    3. el resto.
  - Si hay un alérgeno nuevo de los últimos 3 días sin anotar cómo fue, los alérgenos pasan al final de la cola (de uno en uno). Solo cambia el orden; no bloquea nada.
  - **Nunca sugiere**: lo ya probado, lo que todavía no puede tomar, lo «con moderación» o procesado, lo de «Otros», lo apartado, ni lo que comparte alérgeno con algo en lo que «notasteis algo» o hay un diagnóstico.
  - **Ritmo** (cuándo aparece). Es una decisión de diseño para no insistir; no es un plazo médico ni una espera para ver reacciones:
    - con 3 alimentos nuevos o más en los últimos 60 días, su propio ritmo: la mediana de días entre alimentos nuevos, entre 2 y 14;
    - si no, uno de partida por etapa: 3 días hasta los 9 meses, 4 hasta el año, 7 hasta los 2 años y 14 después;
    - hay idea cuando han pasado esos días desde el último alimento nuevo. Repetir uno ya probado no cuenta;
    - de los 6 a los 36 meses.
  - **Lo apartado se guarda como ajuste del cuaderno** (`food_idea_dismissed`), no como registro, para no llenar el Diario. Cada móvil tiene el suyo mientras no haya sincronización.
  - Antes, las «ideas ricas en hierro» solo miraban las 30 últimas pruebas y podían sugerir algo ya probado. Ahora se mira todo.
- **Avisos de alimentación** (Ajustes → Avisos), los dos **apagados por defecto**:
  - **«¿Qué tal le sentó?»**: al día siguiente de apuntar un alimento sin anotar cómo fue, a la hora elegida. Se cancela al anotarlo. Es para completar el registro, no una espera;
  - **«Una idea para probar»**: una vez por semana, el día y la hora elegidos. Usa la misma función y los mismos datos que Hoy, así que no puede proponer algo distinto. Si ese día Hoy no tendría idea, no hay aviso. Se recalcula al abrir Hoy, al apuntar y al apartar una idea.
- **Indicaciones del pediatra**: sin campo propio, por ahora; van en las notas de la consulta.

---

## D28. Alimentación: una sola acción en la idea de Hoy y sin 112 · Tomada (11/10/2026)

- **«Otra idea»** sustituye a «Otra» y «Ahora no». La familia vio que hacían lo mismo. Aparta la idea dos semanas (si era un alérgeno, el alérgeno entero) y propone la siguiente.
- **Sin ninguna referencia al 112** en Alimentación. El punto de arcada y atragantamiento de la guía de 6–8 meses dice ahora «es una emergencia», sin indicar a quién llamar. El cambio está hecho en la investigación (`alimentacion.json`) para que no vuelva a entrar al regenerar el contenido.
