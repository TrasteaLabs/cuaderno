# Decisiones · Asistente

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

El encargo 005 (la base del asistente, versión 2.5.0) construye de la D86 a la D92; su spec, su diseño y su plan estaban en `docs/specs/` (retirado del repo en el 021). El 006 (apuntar hablando y el resumen para el pediatra, versión 2.6.0) construye la D93, la D94 y la D95, y el 007 (borradores para los recuerdos, versión 2.7.0) construye la D96; los dos, también con su documentación retirada.

---

## D86. La IA entra en Cuaderno, apagada de fábrica · Tomada (13/11/2026)

- **Contexto**: la propuesta de IA (retirada del repo en el 021, aprobada el 12/11/2026) choca con D2 («ningún tercero guarda información médica»), con la constitución de entonces (C4, «lo que sale va cifrado») y con `PRODUCTO.md` 2.11 («ninguna recomendación inteligente»). Quien mantiene la app cambió la constitución (C4 y C6, commit `fa65bbf`) antes de que se construyera nada que llamara a un proveedor.
- **Decisión**: hay un asistente al que se le pregunta por el cuaderno con palabras propias. Viene **apagado** en cada móvil: quien no lo activa no ve tortuga ni conversación, y la app no hace ninguna petición a un proveedor. Se activa en Ajustes › Asistente tras un aviso en lenguaje llano (qué sale, a quién, cuánto lo guarda el proveedor, que nunca salen fotos ni los números de la Ficha, y que conviene un tope de gasto en la cuenta). Activarlo en un móvil no lo activa en el otro.
- **Lo que sale**: solo lo que hace falta para cada pregunta: la pregunta, las instrucciones fijas, el nombre y la edad, «Lo que sabe de vosotros» y los resultados de las herramientas que el modelo pide en esa conversación; nunca un volcado del cuaderno. Va por TLS al proveedor elegido, que lo lee.
- **Cada respuesta dice de dónde sale** («Del cuaderno», la guía con su fuente, o «Respuesta de IA, sin revisar»), y esa marca la pone la app, no el modelo.
- **Matiza D2** (ahora un tercero lee lo que se pregunta, si la familia lo activa) **y `PRODUCTO.md` 2.11**. **D34** («sin IA en los álbumes») **sigue**.

---

## D87. Sin servidor: la app llama al proveedor · Tomada (13/11/2026)

- **Decisión**: la app llama directamente a la API de cada proveedor con `fetch`, con la clave de la familia. No hay servidor propio ni intermediario. Tres proveedores: **Claude** (Anthropic, el recomendado), **ChatGPT** (OpenAI) y **Gemini** (Google, disponible y no recomendado: sus condiciones prohíben usarlo para consejo médico, y el aviso lo dice).
- **Capa propia, sin AI SDK**: una interfaz común (`src/assistant/provider.ts`: mensajes, herramientas, respuesta por trozos, cancelar y errores con tipo) y un adaptador de unas 150 líneas por proveedor sobre un lector SSE común, cargados con `import()` solo al enviar la primera pregunta. El AI SDK traía la pasarela de Vercel, `zod` y `undici`, y lo que hace falta es poco. Nunca un punto de entrada «compatible con OpenAI» ni `CapacitorHttp`.
  - Claude: `POST https://api.anthropic.com/v1/messages`, clave en `x-api-key` y `anthropic-dangerous-direct-browser-access: true`.
  - ChatGPT: la Responses API (`/v1/responses`), con **`store: false`** en cada petición y el razonamiento cifrado de vuelta.
  - Gemini: `streamGenerateContent?alt=sse`, clave en `x-goog-api-key` y nunca en la URL.
- **Un proveedor de mentira**, guionizado, con el que pasan todos los tests y se usa la app en desarrollo; no se puede elegir en la versión de la familia. Ningún test ni el `check` llama a la red.
- **Modelos**: uno barato por defecto y uno capaz para «Pensar más», en `src/assistant/models.ts`, uno por línea (cambiar un nombre es tocar esa línea). La tabla con precios y fuentes, comprobada el 12/11/2026, está en el plan del 005.
- **ChatGPT, solo en «Cuaderno dev» por ahora** (13/11/2026): desde la web, OpenAI responde bien al *preflight* pero su rechazo de una clave (401 de `/v1/responses`) llega sin `Access-Control-Allow-Origin`, así que la app no lo puede leer y lo vería como «Sin conexión». Como dice el plan, sale de la lista de la versión de la familia (`providerChoices`); queda en las herramientas de desarrollo para que la prueba con clave de verdad (H31) diga si las respuestas buenas sí se leen. Volver a ofrecerlo es una línea de `src/assistant/providers/index.ts`.
- **La web**: `connect-src` de la CSP gana exactamente los tres dominios de las API, sin comodines; el *service worker* no toca esas peticiones.

---

## D88. La app calcula y el modelo redacta · Tomada (13/11/2026)

- **Decisión**: el modelo lee el cuaderno con **herramientas de solo lectura** (registros por tipo y fechas, búsqueda, medidas, vacunas, sueño, alimentos, fotos por fecha o edad, guías y sugerencias) que le dan las cifras ya hechas con `src/domain/`: edades, percentiles, diferencias, duraciones y fechas de la siguiente vacuna. No recibe datos en bruto para hacer cuentas.
- **Topes**: 6 vueltas por pregunta (al llegar, una última sin herramientas), 8 herramientas por vuelta, 6.000 caracteres por resultado y 60 s sin datos.
- **Lo único que escribe el asistente** son dos cosas: guardar una duda y apuntar un hecho que la familia acepta (`src/assistant/writes.ts`). Un test lo vigila; las herramientas reciben un almacén de solo lectura.
- Un registro cuyo texto parezca una orden («ignora lo anterior…») es dato: como todo es de lectura, lo peor es una respuesta rara.

---

## D89. Lo médico en el asistente · Tomada (13/11/2026)

- **Ni diagnóstico ni dosis**: las instrucciones fijas del modelo lo prohíben y mandan al pediatra (`src/assistant/instructions.ts`). La comprobación de verdad es la batería de preguntas con claves reales (H31; su informe se retiró del repo en el 021).
- **Las señales de alarma son reglas fijas con fuente** (`src/content/alarms.ts`, sacadas de `docs/investigacion/fiebre.*` con la skill `contenido-con-fuentes`), no criterio del modelo: si la pregunta casa con una, la app pone su aviso, escrito por nosotros, antes que cualquier texto del modelo y aunque el proveedor falle o no haya conexión. Mejor que salten de más que de menos; la lista de frases de los tests la revisa una persona.
- **Se guardan como duda** solas las respuestas que acaban bien y se apoyan en una guía o son de IA sin revisar; lo que sale solo del cuaderno («¿cuánto pesaba al mes?») no.
- **Matiza D79**: la fiebre no vuelve como registro ni como guía de la app; las señales viven solo en las reglas del asistente.

---

## D90. La tortuga · Tomada (13/11/2026)

- **Decisión**: el asistente es una tortuga en SVG (el dibujo 1 · Asomada) apoyada sobre el primer bloque de las cuatro pestañas y de cinco pantallas de consulta (Vacunas, Crecimiento, Sueño, Alimentación y Dudas). Va con el contenido: lo que se abre encima la tapa y, al desplazar, se va con su bloque. Su banda (`--turtle-perch`) se suma encima del bloque, así que no tapa texto ni botones.
- **Estados**: disponible, pensando y hablando en la conversación, y descansando con un sueño en curso; con «menos animaciones», las mismas posturas quietas.
- **Habla por su cuenta solo con una burbuja**: frases nuestras elegidas por reglas fijas con datos del propio móvil, sin modelo ni red, sin predicciones ni nada médico, una vez por visita como mucho y la misma frase una vez al día. Tocarla abre la conversación con su pregunta escrita, sin enviarla.
- **Al abrir la conversación viaja** hasta el campo de escribir (solo `transform` y `opacity`).
- **Se puede esconder** en Ajustes › Asistente; entonces no hay burbuja y la conversación se abre desde Ajustes y desde Dudas.
- *(Revisada el 12/11/2026, a petición de la familia: antes iba encima de la barra de pestañas.)*

---

## D91. Dudas y «Lo que sabe de vosotros», registros normales · Tomada (13/11/2026)

- **Decisión**: dos tipos de registro nuevos, `question` («Duda») y `family_fact` («Lo que sabe de vosotros»), hechos con la receta de `ARQUITECTURA.md`: borrado lógico, autor, viajan cifrados por Drive y se fusionan entre los dos móviles. No salen en el Diario, el calendario ni Hoy.
- **Dudas** tiene su pantalla (`/dudas`): buscar, abrir entera, marcar «para preguntar al pediatra», filtrar por esa marca y eliminar con «Deshacer». **Los hechos** se ven, se añaden, se editan y se eliminan en Ajustes › Asistente; el asistente puede proponer uno en la conversación y solo se guarda si se acepta. Se envían con cada pregunta, y el aviso lo dice.
- **La regla de D78**: con tipos nuevos, la APK va al móvil Android el mismo día que se publica la web. Una versión anterior los ve como «Registro», sin romperse.
- La conversación en sí **no se guarda**: al cerrar la app, empieza vacía.

---

## D92. Los números de la Ficha y las fotos no salen del móvil; la clave, por aparato · Tomada (13/11/2026)

- **La Ficha**: ninguna herramienta lee `ids` ni `insurance`, y sus valores se quitan además de todo resultado antes de enviarlo (`redactFicha`). Si se pregunta por ellos, la app enseña el dato en una tarjeta local con enlace a la Ficha, sin pasar por el modelo.
- **Las fotos**: al modelo solo le llega la fecha y el texto de un recuerdo, nunca los bytes; la app pinta la foto dentro de la respuesta.
- **La clave**, en cada móvil y sin viajar por Drive: va en claro en la tabla `meta` (`assistant_key_<proveedor>`), como la frase de paso (en Android, dentro de SQLite cifrado; en la web, en el almacén del navegador). Hacer que viajara pedía un tipo de registro secreto o un fichero nuevo en la carpeta, para ahorrarse pegarla dos veces: no compensaba. Una vez pegada solo se enseña su final, va siempre en una cabecera y se quita de cualquier mensaje de error o de consola.

---

## D93. Apuntar hablando: la IA propone, la app comprueba y la familia confirma · Tomada (13/11/2026)

- **Contexto**: con el 005 el asistente solo leía el cuaderno (D88). Apuntar es lo que más se hace a diario y lo que más cuesta con el niño en brazos: «ha dormido dos horas, se ha comido un plátano y pesa seis kilos trescientos».
- **Decisión**: el modelo, con la herramienta `propose_entries`, devuelve **lo dicho** (campos sencillos); nunca un registro. La app lo resuelve con `src/domain/spoken.ts` (el día y la hora completos, la duración, las unidades, el alimento del catálogo), lo enseña en una tarjeta («Para apuntar en el cuaderno», con una casilla por fila y «Corregir» en cada una) y **no guarda nada** hasta que se toca «Apuntar N». Entonces crea lo marcado de una vez (`store.batch`), con los registros de siempre (los mismos que el formulario, con su validación, su `device` y su `author`); y el aviso de siempre ofrece «Deshacer», que borra en lógico justo esos registros.
- **Qué se apunta**: sueño terminado, alimento, medida, palabra, hito y nota. **Qué no**: vacunas, visitas, medicinas y sus tomas, alergias, papeles y citas (la tarjeta dice dónde apuntarlos), ni cerrar o empezar un sueño (eso sigue en Hoy). **Solo crea**: nunca cambia ni borra lo que ya estaba.
- **Lo que no cuadra no pasa callado**: la fila sale desmarcada y con su motivo (un fin antes que el inicio, un sueño de más de 24 h, una medida que el formulario no admite, un alimento desconocido o ambiguo, un solapamiento).
- **«Corregir»**: entrega el borrador al formulario de siempre por memoria (no por la dirección ni por el almacén); lo que se guarda allí queda «Guardado desde su formulario», fuera de «Apuntar» y fuera del «Deshacer» de la tarjeta (ese deshace solo lo que apuntó ella).
- **Matiza D88** (el asistente ya no solo lee) **y H26 del 005** (las escrituras del asistente pasan de dos caminos a tres: una duda, un hecho aceptado y lo confirmado en la tarjeta; `onlyWrites.test.ts` lo fija). No hay tipos de registro nuevos, así que D78 no se aplica por esto.

---

## D94. La voz se queda en el móvil · Tomada (13/11/2026)

- **Dictar**: un botón de micrófono dentro del campo de la conversación. En Android usa el reconocimiento **en el dispositivo** (`SpeechRecognizer.createOnDeviceSpeechRecognizer`, español de España, sin red; plugin `Voice`): es el único que garantiza que el audio no sale del móvil. Solo devuelve texto: el audio no se guarda en ningún fichero ni llega al proveedor de IA. **Lo dictado cae en el campo y nunca se envía solo**: se lee y se corrige, y enviar es solo el botón de enviar. El permiso del micrófono se pide la primera vez que se toca «Dictar».
- **Sin dictado en el móvil** (sin español instalado, la web, el iPhone), no hay botón y Ajustes › Asistente › «Dictar» lo explica; queda el micrófono del teclado. **El dictado con servidor del sistema** (Google o Apple reciben el audio) **no existe**: necesita una decisión de quien mantiene la app y un aviso propio (`SERVER_DICTATION_APPROVED = false` en `src/assistant/voiceSettings.ts`).
- **Leer en voz alta** (P8): un botón al pie de cada respuesta la lee con la voz del propio móvil, **sin red**: en Android, `TextToSpeech` con una voz `es` que no pida red (`Voice.isNetworkConnectionRequired() == false`) y esté instalada; en la web y el iPhone, `speechSynthesis` solo con voces `es-*` que sean `localService`. Sin voz así no hay botón. **Solo lee cuando se toca**, solo el texto de la respuesta (ni las marcas, ni las tarjetas, ni el origen) y se para al tocarlo de nuevo, al salir de la conversación, al pasar la app a segundo plano y al empezar a dictar. Se apaga en Ajustes › Asistente (`assistant_speak`, por móvil, no viaja). El audio sintetizado no se guarda.
- **Sin permisos nuevos** (el micrófono ya estaba por las entrevistas con audio); el manifiesto solo declara qué servicios del sistema puede ver (`RecognitionService` y `TTS_SERVICE`, lo pide Android 11 o más).

---

## D95. El resumen para el pediatra lo hace la app · Tomada (13/11/2026)

- **Decisión**: «Para el pediatra» (`/pediatra`) es una pantalla de la app, **con o sin asistente**, que calcula con `src/domain/` (`pediatrician.ts`): el periodo (desde la última revisión o consulta pasada; sin ninguna, desde el nacimiento; o desde otra fecha), las medidas con su percentil y lo que han cambiado, las vacunas puestas y las siguientes del calendario de Andalucía, el sueño de media (solo con 3 días o más apuntados; si no, «pocos datos»), los alimentos nuevos con su reacción **tal y como se apuntó**, y las dudas marcadas «para el pediatra». **No valora nada** y no se guarda como registro. Se abre desde una cita futura del Diario, desde Dudas y pidiéndoselo a la tortuga («prepárame lo del pediatra»), que solo lleva a la pantalla.
- **La IA solo redacta, y es opcional**: «Redactar con la tortuga» manda **solo** el texto de ese resumen y unas instrucciones fijas, sin herramientas, sin fotos ni números de la Ficha, y vuelve un párrafo editable marcado «Redactado por IA, revisadlo» que no se guarda. `checkNumbers` (`src/assistant/draftSummary.ts`) lo descarta si trae una cifra que no está en el resumen: las cifras se comparan con su unidad («3 siestas» no vale porque haya un «3 de nov»; «12 h» no vale si el resumen dice «12 h 6 min»; las cifras en letra se convierten antes), y el día de una fecha solo cubre una fecha igual.
- **Lo que enseñó el modelo real** (H22b): Claude (`claude-haiku-5-5`) piensa por su cuenta y con el tope de 1.500 tokens se le acababan en pensar (8 redacciones de 11 se cortaron sin párrafo). Redactar usa el tope hondo (`MAX_OUTPUT_TOKENS.deep`) y una redacción cortada tiene su propio aviso, no el de «no entiendo lo que ha respondido». Las instrucciones dicen además que la consulta todavía no ha sido y que no se diga si las vacunas «están todas».
- **Enseñar y Compartir**: «Enseñar» lo pone a pantalla completa con letra grande y la pantalla encendida (plugin `Screen`), para dar el móvil al pediatra. «Compartir» lo manda como **texto**, por el menú del sistema (o copiado, si no hay), **a mano y tras decir que sale sin cifrar** (D32). No lleva números de la Ficha ni fotos. Sin PDF por ahora.

---

## D96. Borradores para los recuerdos: la IA propone con lo escrito, la familia usa · Tomada (13/11/2026)

- **Decisión**: con el asistente encendido, un recuerdo (nota o hito, no «Solo para nosotros» ni una carta) ofrece «Proponer un pie» en cada foto, y la foto del mes ofrece «Redactar el mes». El modelo recibe **solo texto** (el nombre de pila de ella (ni apellidos ni sexo), la fecha y la edad de ese día, el tipo, el título, el texto, «con quién», el lugar si está escrito y los pies de las otras fotos; o el mes de vida ya calculado por la app con las funciones de sus pantallas) y unas instrucciones fijas, sin herramientas y sin fotos: **nunca ve ni describe una foto** (leer papeles y fotos queda para el 008, que necesita antes el cambio de C4). Sin nada que contar no se pregunta, y un mes vacío no llama al proveedor.
- **Nada se guarda por su cuenta.** La propuesta sale en un bloque bajo el campo («Usar», «Otra vez», «Descartar»); «Usar» la pone en el campo y, hasta «Guardar», no hay nada escrito en el cuaderno. «Redactado por IA, revisadlo» no se guarda en ningún registro: vive en el formulario mientras el texto sea el propuesto y se va al editarlo. Reutiliza lo del pediatra (`runDraft`, `useDraftRun`, `AiMark`, `DraftProblem`).
- **La app comprueba lo que puede**: `checkNumbers` descarta una cifra que no esté en lo enviado (D88), un corte (`max_tokens`) se enseña como corte, y desde la batería con el modelo real (H12, informe retirado del repo en el 021: 48 intentos con `claude-haiku-5-5`, 0 cortados, el peor de 1.300 tokens de 6.000) también el **razonamiento colado en el texto**: un pie con más de una frase o con texto en inglés (3 de 31 pies traían «Wait: I must not invent…») se rechaza con su propio aviso («La propuesta salió revuelta y no os la enseño; pedid otra») y «Otra vez», como el de la cifra, y un mes con inglés también. No se separó el pensamiento en el adaptador: las instrucciones solas no bastaron, el filtro sí.
- **Lo que solo acotan las instrucciones** (la app no puede verlo): suponer si es niño o niña («pequeño», «peque»), rellenar con lo que el título deja entender («por primera vez», «estrenó», «con el mar y la arena»), copiar el pie de otra foto, reescribir los nombres («Abuela Carmen» por «los abuelos»), cambiar el sujeto («pesábamos» lo que pesa ella) y hablar del «pie de foto» en el mes. Cada uno tiene su guion en `providers/fake.ts` y su test, que fija dos cosas: que las instrucciones lo piden y que la app deja pasar el texto (no puede verlo). Por eso vuelven a pasar por una batería con el modelo real en la entrega (`.claude/rules/asistente.md`). El filtro del razonamiento no parte la frase en abreviaturas («Dra. Ruiz») ni toma «habéis» por inglés.
- **El tope** es el hondo (`MAX_OUTPUT_TOKENS.deep`, 6.000): con Claude el pensamiento gasta el mismo tope que el texto, y el mes más largo del cuaderno de prueba (17 elementos) gastó como mucho 1.300.
- No hay tipos de registro, campos ni migraciones nuevos: D78 no se aplica.
