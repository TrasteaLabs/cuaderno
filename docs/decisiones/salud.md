# Decisiones · Salud

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D8. Calendario de vacunas: Andalucía como referencia única · Sustituida por D104 (30/11/2026)

- La familia vivía en Andalucía, así que el calendario de referencia es el de Andalucía 2026. Se ha verificado contra el PDF oficial de Andavac.
- Desde la 0.2.0 no hay que elegir: se usa siempre el andaluz (MEJ-03). El común del Consejo Interterritorial queda solo en el contenido, para los tests.
- En Vacunas hay un acceso directo al PDF oficial de la Junta, con la fecha en que se comprobó; se abre en el navegador, así que la app sigue sin permiso de internet (MEJ-04).
- **Actualizar el calendario**: es un archivo de datos (`src/content/vaccines.ts`). Cuando la Junta publique uno nuevo, se verifica contra el PDF y sale en la siguiente versión, sin tocar el resto de la app.
- Las dosis se registran siempre como datos de ella. El calendario solo sirve para comparar y avisar.
- En diciembre de 2026 se publicará el calendario de 2027: hay que revisarlo en enero.

---

## D104. Calendario de vacunas: el de la comunidad donde vivís · Tomada (30/11/2026)

- **Dónde vivís**: lo decís al crear el cuaderno y en la Ficha («Dónde vivís»). Es de la casa: se escribe en todos los hijos y un hijo nuevo lo hereda.
- **Cómo se guarda**: en `vaccinePlan` del `child`, sin migración. Sin valor es Andalucía (los cuadernos de antes); un valor que la versión no conoce, el común. «Prefiero no decirlo» es el común.
- **Los calendarios**: 20 (el común, 17 comunidades, Ceuta y Melilla), transcritos de `docs/investigacion/vacunas-comunidades/`, con su fuente y su fecha.
  - Ceuta enseña el común con un aviso: solo tiene publicado el de 2025 y se contradice.
  - Aragón, Asturias, Cataluña y La Rioja tienen un documento de otro año que su organismo da por vigente; la pantalla lo dice.
- **El modelo**: dosis por cohorte (`bornFrom`/`bornUntil`), por rango o curso (`when`), «en vigor desde» (`since`), notas para grupos y la campaña de VRS y gripe de cada temporada. Lo no verificado manda al centro de salud.
- **Ids estables** entre calendarios. Lo puesto que el calendario elegido no tiene sale en «Fuera de este calendario» y nunca desaparece; cambiar de comunidad no reescribe ninguna vacuna.
- **Revisión**: cada enero los 20 calendarios y cada septiembre las 20 campañas (`REVISION.md`).
- **No entra**: ayudas y trámites por comunidad (019), adultos, embarazo, rescates, vacunas no financiadas ni otros países.

---

## D14. Médicos y centros: personas y centros, sanidad pública o privada · Tomada (09/10/2026)

- **Qué** (MEJ-02):
  - Cada contacto es **una persona o un centro**.
  - Tiene un tipo de una lista corta, con «Otro» de texto libre en lugar de una categoría genérica.
  - Los especialistas llevan su **especialidad**.
  - Se indica si es de la **sanidad pública o la privada**.
- **Cómo se ve**: la Ficha y «Médicos y centros» los agrupan por pública, privada y sin indicar. Ya no se elige «el pediatra» y «el centro»: aparecen todos.
- **Contactos anteriores**: siguen funcionando; se deduce si son persona o centro por su tipo.
- **Seguro privado** (MEJ-01): la sección se ve siempre en la Ficha, con número de póliza y, aparte, el número de tarjeta.

---

## D45. Visitas por motivo, medicación con pauta y avisos de salud · Tomada (17/10/2026)

- **Contexto**: la familia ve difuso cómo apuntar revisiones, consultas y medicinas. Se va al médico por tres motivos (una revisión, porque está mala o para consultar algo) y, cuando está mala, os mandan medicinas con una pauta que no se puede olvidar. Pide además que las citas y lo que tenga plazo lleguen como aviso, con un par de días de antelación.
- **Por qué fuisteis**: Revisión · Está mala · Consulta, a la vista; urgencias, prueba, ingreso y otro, tras «Más…». En una cita, también «Está mala».
  - **Revisión**: «Qué os dijeron», con la pista «Si todo está bien, no hace falta escribir nada». Medidas, vacunas y medicación, plegadas.
  - **Consulta**: por qué fuisteis y qué os dijeron; el diagnóstico, plegado.
  - **Está mala**: qué le pasa, el diagnóstico y la **medicación a la vista**.
  - «Medicación» deja de ser un tipo de visita. Las antiguas (`kind: 'medicacion'`, con su texto de pauta) se siguen viendo y editando igual. El «tratamiento» en texto libre solo sale si ya tenía algo escrito (o como «otras indicaciones» en consulta, urgencias o ingreso).
- **La medicina es un registro propio** (`medication`). Cuelga de la visita en que la mandaron (`parentId`) o va suelta, por ejemplo la vitamina D que indican en una revisión. Se apunta desde la visita, desde el «+» o desde Salud → Medicación.
  - Campos: nombre, «cuánto cada vez» en texto («2,5 ml»), cada cuánto (24, 12, 8, 6 o 4 h, o «solo si hace falta»), la primera toma (la fecha y la hora del registro) y cuánto dura (3, 5, 7 o 10 días, hasta un día o sin fecha de fin). En «si hace falta», las horas mínimas entre tomas si la pauta las dice.
  - Los días cuentan desde la primera toma: «7 días cada 8 h» son 21 tomas. Las horas van en hora de reloj, así que la vitamina de las 10 sigue a las 10 tras el cambio de hora.
  - **La app no calcula ni propone dosis**: repite la pauta que apunta la familia.
- **Cada toma dada es otro registro** (`dose`, hijo de la medicina), con la hora, la toma prevista que cubre y quién la dio (la firma de «Este móvil»).
  - **Por qué registros y no una lista dentro de la medicina**: si los dos móviles marcan a la vez, una lista se pisaría al sincronizar; dos registros se suman.
  - Dar una toma cubre la prevista más cercana dentro de un margen (la mitad del intervalo y como mucho 3 h). Fuera de ese margen, se apunta como «fuera de pauta».
  - Una toma que pasó sin marcar no se reclama: se sigue con la siguiente. La última del último día sigue a la vista ese mismo margen, aunque ya sea el día siguiente.
  - **Para no dar una toma dos veces**: si ya hay una apuntada en ese margen, o si es «si hace falta» y no han pasado las horas de la pauta, «Dada» pregunta antes, con quién la dio y a qué hora.
- **Dónde se ve**: mientras dura, una fila por medicina en Hoy y arriba en Salud, con lo que toca («Toca ahora, la de las 14:00»; «Dada a las 14:05 (la otra persona) · la siguiente, a las 22:00») y el botón «Dada». Salud → Medicación reúne lo de ahora y lo anterior. La ficha de una medicina muestra la pauta, las tomas apuntadas (se pueden quitar), la visita en que la mandaron y «Dejar de darla», que termina los avisos sin borrar nada.
- **Avisos** (Ajustes → Notificaciones, encendidos por defecto porque salen de lo apuntado o del calendario oficial):
  - **cada toma**, a su hora exacta (permiso `USE_EXACT_ALARM`, que se concede al instalar), con el botón «Dada», que la apunta aunque la app esté cerrada. Se programan las de los próximos 7 días y se recalculan al abrir la app, al volver a ella y con cada cambio, también con lo que llega del otro móvil;
  - **citas**: 2 días antes a las 20:00 (se puede elegir el mismo día, uno, dos o tres días antes) y el mismo día, dos horas antes, o a las 9 si no tiene hora; nunca antes de las 7;
  - **vacunas que tocan**: el día que toca una dosis del calendario de Andalucía sin registrar, salvo si hay una cita apuntada 10 días antes o después;
  - **plazos de trámites abiertos**: 3 días antes y el último día, a las 10.
  - **Límite**: en el iPhone (la versión web) no hay avisos. Quien usa el iPhone ve en Hoy y en Salud lo que toca, y lo que marque llega al Android al sincronizar. Un aviso ya programado en el Android puede sonar aunque el otro móvil haya dado ya la toma, si aún no ha llegado la sincronización; al abrirlo, se ve quién la dio, y si ya ha llegado, su «Dada» no apunta otra.
- **De paso**: en Hoy, «Lo próximo» ya no muestra una visita de hoy que ya pasó (solo las citas, como en Salud).

---

## D55. Tomas a otra hora: el horario se mueve · Tomada (19/10/2026)

- **Contexto**: el horario de una medicina se contaba siempre desde la primera toma. Si se olvidaba una y se daba una hora tarde, la siguiente seguía a su hora de siempre, demasiado pronto.
- **Decisión** (la familia eligió preguntar solo cuando hace falta, con 15 minutos de margen):
  - «Dada» a menos de 15 minutos de su hora se apunta como siempre, de un toque;
  - si no, una hoja en el sitio pregunta por esa toma: **«Se la acabo de dar»** (esa toma y todas las siguientes se corren a esa hora: cada 8 h desde las 11 en vez de desde las 10), **«Se la di a su hora»** (se olvidó apuntarla; el horario no cambia) o **«A otra hora…»** (la mueve si está a más de 15 minutos de la suya). Cada opción dice cómo queda la próxima;
  - **el número de tomas no cambia**: el final del tratamiento se corre lo mismo («7 días cada 8 h» siguen siendo 21 tomas);
  - una toma olvidada cuenta como esa toma dada tarde, no como la siguiente adelantada, salvo que la siguiente esté a menos de 15 minutos;
  - «Deshacer» quita la toma y deja el horario como estaba. Quitarla después en la ficha, también, si fue la última en moverlo y la siguiente no queda antes de tiempo.
- **Al corregir la pauta con tomas ya dadas**: si cambia el día, la hora o la frecuencia, lo que se había movido el horario se olvida. Una toma cuya hora prevista ya no existe cubre la prevista más cercana a cuando se dio, así no se pide otra vez. En las de una vez al día manda la hora nueva desde la siguiente toma. En las de varias al día, la siguiente nunca toca antes de un intervalo desde la última que se dio (con 15 minutos de margen): si no, el horario se mueve desde ahí, salvo que esa última sea tan vieja que el intervalo ya haya pasado. Al cambiar solo la frecuencia a mitad de tratamiento, cuenta justo desde esa última toma.
- **Cómo está hecho**: `shifts` en la medicina (desde qué toma y cuántos minutos; se suman). `slotsBetween` y `medEnd` los aplican, y los avisos se recalculan solos. Sin migración: es un campo opcional.
- **Sin valorar**: la app no dice si conviene darla tarde o saltarla; eso lo dice el pediatra. Solo apunta lo que se hizo y recoloca el horario.
- **El aviso de la barra** («Dada» en la notificación) no pregunta: apunta la toma como hasta ahora. Si esa toma ya estaba dada, no apunta nada y dice quién la dio y a qué hora.

---

## D72. La fiebre: el episodio en casa, uno solo y que se cierra · Sustituida por D79 (26/10/2026)

- **Contexto**: la familia apunta «38,2» a las tres de la mañana sin pensar en «Está mala», y al día siguiente va al pediatra y apunta la visita. Si cada cosa fuera por su lado, la enfermedad quedaría partida en dos y las temperaturas, sueltas.
- **La temperatura es un registro propio** (`temperature`: la cifra, cómo se midió y una nota), y **cuelga siempre de un episodio**: una visita `enfermedad`. Nunca queda suelta.
- **«+ → Fiebre» en tres toques**: «+», «Fiebre» (fila de «Salud y crecimiento», ya nacida), la cifra con el teclado ya abierto y «Guardar». Cómo se midió (el de la última vez), cuándo (ahora) y el episodio vienen puestos.
  - **El episodio** es el abierto en la fecha de la temperatura o, si no hay, uno nuevo **en casa**: «Fiebre» (se puede cambiar el título), con esa fecha, sin hora (nunca es una cita), sin lugar ni médico. D45 ya admitía una enfermedad sin visita; este es su caso de todos los días. En el formulario se llama «Enfermedad» y solo sale si hay una abierta: la abierta o «Una nueva». Si la elegida se borró entre tanto (aquí o en el otro móvil), la temperatura va a una nueva, nunca a una lápida.
  - **Abierto** es una enfermedad que no ha llegado a «Ya está bien» (o lo puso hoy) y que empezó hace 10 días o menos, o tiene una temperatura de los últimos 3. Una cita «Está mala» que aún no ha llegado nunca lo es.
  - **La cifra no se valora**: es obligatoria y, con dos cifras escritas y fuera de 35–42 °C, el formulario avisa de que puede estar mal escrita, sin impedir guardar (como las medidas: rangos imposibles, no salud). El tipo se llama «Temperatura»: un 37,0 no es fiebre.
  - El teclado se abre solo en Android; en el iPhone (la web), Safari no lo abre sin un toque: allí son cuatro.
- **Un episodio es uno solo**: una visita nueva «Está mala» con un episodio abierto pregunta «¿Es la misma enfermedad?». Al decir que sí, el formulario pasa a editar el episodio y lo dice: conserva su fecha de inicio, su hora, su motivo, su médico si tenía y sus temperaturas y medicinas, y gana el sitio, el médico si no tenía, el diagnóstico, las indicaciones, las notas, las medicinas y los archivos de la visita. «Es otra» crea otra como siempre. «Urgencias» no lo pregunta: sus medidas y vacunas son de ese día y, unidas, se guardarían con la fecha de inicio. Dos episodios ya creados no se unen (dos móviles que apunten a la vez la primera temperatura dejan dos «Fiebre»): no se pierde nada, queda partido.
- **Se cierra con «Ya está bien»**, en la hoja del episodio abierto: pone la fecha de hoy como «ya bien desde» (es una edición; «Deshacer» quita solo esa fecha, sobre lo que haya entonces, para no pisar lo que llegue del otro móvil). No se cierra solo a los 10 días a media enfermedad: mientras tenga temperaturas recientes sigue abierto.
- **En «+»**, «Fiebre» pasa a loseta solo con una temperatura en las últimas 48 horas (una otitis sin fiebre no la pone diez días), en el sitio de la menos apuntada y justo después de la foto; con el sueño en marcha, foto, fiebre y sueño. Está una sola vez: loseta o fila.
- **En el Diario**, la fila del episodio dice cuántas temperaturas lleva («3 temperaturas»), sin la máxima.
- **Cómo está hecho**: `src/domain/episode.ts` (`openEpisode`, `episodeTimeline`, `saveTemperature`, que guarda la temperatura y, si hace falta, su episodio en una sola transacción). Sin migración: la tabla es genérica y el tipo va al final de `RecordType`. Las temperaturas y las tomas son hijas y nietas de la visita (`childTypes`), así que su hoja se entera de las dos. La curva, «Cuándo consultar» y la fila de Hoy son de la tarea siguiente; hasta entonces, la hoja del episodio dice cuántas temperaturas lleva.
- **Un móvil con la 2.0.0** no conoce el tipo y no tiene el genérico de la 2.2.0 (punto de revisión 8 del plan): una búsqueda que encuentre una temperatura rompe su pantalla. No tiene arreglo hacia atrás: el móvil Android se actualiza el mismo día que la web (guía de instalación, tarea 17).

---

## D114. Los percentiles, día a día y solo con las curvas de la OMS · Tomada (22/12/2026)

- **Contexto**: a la familia no le coincidían los percentiles de la app con los de la consulta. Las cifras de la OMS eran las publicadas, pero la app unía con una recta las filas mensuales y se separaba de la tabla oficial en la primera semana (peso) y justo antes de los 24 meses (longitud e IMC). Lo que de verdad explica la diferencia es otra cosa: en España se usan varias curvas, y con las de la Fundación Orbegozo la misma medida da percentiles bastante distintos (`docs/investigacion/who-crecimiento.md`).
- **Decisión**:
  - la app calcula con las **tablas diarias** de la OMS, las de su programa oficial, a menos de 0,05 puntos de percentil cualquier día;
  - sigue usando **solo las de la OMS**, y lo dice: Crecimiento explica por qué el percentil puede no ser el de la consulta y qué preguntar;
  - las curvas de Orbegozo no entran: sus autores no permiten reproducirlas sin permiso. Quien mantiene la app decidió el 22/12/2026 seguir solo con la OMS, sin pedir el permiso ni apuntar a mano el percentil del pediatra.
- **Cómo está hecho**: `scripts/who/build_daily.py` escribe `who-girls.json` y `who-boys.json` con filas `[día, L, M, S]`; `lmsAt` (`src/domain/growth.ts`) interpola entre ellas. El salto de la longitud tumbada a la talla de pie son dos filas seguidas (días 730 y 731).
