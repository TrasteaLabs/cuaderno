# 025 · El sueño que propone la app, coherente

Aprobado: 10/12/2026 · Uso semanal al empezar: 38 %

## Qué se quiere y por qué
Quien mantiene la app dice que lo que la app propone sobre el sueño («Próxima siesta en…», «Noche en…», lo sombreado en el arco, la hora del widget) «no parece coherente». Tiene razón. Con dos semanas inventadas de un bebé de dos meses (ratos despierta de 60–100 min, siestas de 30–110 min, la noche en tres trozos) sale:

1. **Todas las siestas, en una.** `usualNaps` (`src/domain/sleepArc.ts`) agrupa las siestas encadenando las que empiezan a menos de 75 min de la anterior. Con horas que se mueven cada día se encadenan todas: una sola «siesta habitual» de 09:00 a 15:51 y «Próxima siesta en 1 h – 7 h 50».
2. **Tras la primera siesta, se rinde.** Esa única habitual queda «hecha» y a media mañana ya dice «Noche en 6–10 h».
3. **Solo mira el reloj.** No cuenta cuánto lleva despierta, que es lo que de verdad se repite a esta edad.
4. **Noche o siesta, por hora fija.** `classifySleep` (de 19:00 a 04:59, noche). Un trozo de la noche que empieza a las 05:30 se guarda como siesta y una siesta larga a las 19:30 como noche. De ahí «se duerme 19:30–23:00, se despierta 05:30–06:30», que no es lo que pasa.

Cuando esté hecho, lo que la app proponga tiene que salir del **rato que lleva despierta**, comparado con lo que ella misma ha aguantado despierta estos días a esa altura del día; tiene que **callar cuando no lo sabe** (un rango ancho no ayuda a nadie); y **noche y siesta** tienen que ser las que una persona diría mirando el día, las mismas en todas las pantallas. Vale para un bebé de dos meses y para un niño de año y medio con una siesta fija.

Sigue siendo descriptivo (D19): sale de sus datos, nunca de tablas por edad; siempre un rango; sin avisos de «ya le toca».

## Qué no entra
- Tablas de «ventanas de sueño» por edad, ni ninguna cifra que no salga de su cuaderno (D19, `docs/investigacion/sueno-patrones.md`).
- Notificaciones nuevas.
- Cambiar los registros guardados: nada se corrige solo (D100). El `kind` guardado no se reescribe.
- Tendencias, «Su día» y el resumen del pediatra no se rediseñan: solo heredan la noche y la siesta bien decididas.
- Pantallas nuevas. Cambian el texto del centro del arco, lo sombreado y la línea del widget.
- El `classify` de `SleepWidget.java` (noche por hora al tocar «Se ha dormido» desde el widget) se queda: es la primera suposición, como `classifySleep` al guardar.

## Cómo se hace

**Cómo está hoy**
- `src/domain/sleepArc.ts`: `usualNaps` → `dayArc().expected` (lo sombreado) → `nextSleep` (la cuenta atrás). `usualBed` y `usualWake` salen de `sleepRhythm` (`src/domain/sleepRhythm.ts`).
- `src/app/sleep/arcStatus.ts`: los textos («Próxima siesta en», «Noche en», «según sus últimos 7 días», «Lleva sin dormir»). No tiene test.
- Lo usan `src/app/hoy/SleepBlock.tsx`, `src/app/sleep/SleepTodayScreen.tsx`, `src/domain/sleepWidget.ts` (el widget y el modo sin pantalla: `expected` con rangos de hora; Android escribe «Siesta hacia…» y «Noche hacia…») y `src/domain/sleepDay.ts`.
- `awakeIntervals` (`src/domain/sleep.ts`) ya da los ratos despierta con su momento del día; hoy solo los usa `sleepRhythm` y no se enseñan.
- `kind` se guarda en el registro y se recalcula con `classifySleep` en cada guardado (`src/domain/types/sleep.ts`, `prepare`). «Su ritmo» ya no es pestaña (`SleepScreen.tsx`), pero `sleepRhythm` sigue dando la hora habitual de dormirse y despertarse a los arcos y el total a la Guía.

**Enfoque elegido**

1. *Noche y siesta, al leer.* Una función pura del dominio que, a partir de todos los sueños, dice cuál es noche y cuál siesta, y una vista de los sueños con ese `kind` que usan **todas** las cuentas y pantallas (arco, «Su día», Diario, Tendencias, su ritmo, widget, asistente, pediatra). Regla propuesta: la noche es la cadena de sueños, separados por despertares cortos, que cubre la madrugada; lo demás son siestas. Así el trozo de las 05:30 que sigue a la noche es noche, y la siesta de las 19:30 tras la que vuelve a estar un buen rato despierta antes de acostarse es siesta. Para un sueño en marcha, o sin nada alrededor, vale la regla de la hora de hoy (`classifySleep`), que sigue siendo lo que se guarda. Extiende lo de D100 («la noche en trozos es una noche») a los trozos que hoy caen como siesta. El umbral de «despertar corto» lo fija quien construye con los perfiles de prueba (para empezar, 60 min, y nunca antes de las 18:00 ni pasado el mediodía); es decisión de diseño y se documenta.
   - Ojo con `rhythmDay`, que solo cuenta como noche lo que empieza entre las 18:00 y las 06:00: la hora de despertarse tiene que ser el final del último trozo.
   - Ojo con los botones del widget y del modo noche (`nightWake` frente a `wake`), que miran el `kind` del sueño en marcha: no cambian.
2. *La próxima siesta, por el rato despierta.* Con ella despierta desde una hora conocida, la propuesta es `despierta desde + lo que suele aguantar a esa altura del día` (sus ratos despierta de los últimos 7 días, 14 si no bastan, con las reglas de D21: 5 ratos en 4 días, `typicalRange`, nada antes de las 8 semanas). Si lo que suele venir entonces es la noche (por cómo acabaron esos ratos, o porque cae en su hora habitual de acostarse), dice «Noche en»; si no, «Próxima siesta en». Una sola fuente para las dos. Los cuatro tramos de `awakeSlot` sirven de partida; si con los perfiles salen bastos, se afinan.
3. *Callar.* Si el rango es ancho, no hay cuenta atrás ni sombreado: se ve «Lleva sin dormir 1 h 20 · desde las 14:05», que ya existe y es un hecho. Umbral de partida: ancho mayor que 45 min o que el 40 % de lo habitual, lo que sea más. Si ya ha pasado el rango, tampoco se dice nada (como en D30).
4. *Una sola cosa dicha en todas partes.* Lo sombreado en el arco es lo mismo que dice la cuenta atrás (la próxima, no una lista de «habituales» por reloj), y el widget dice esa misma hora. `usualNaps` y el agrupado por reloj se retiran (con `check:sobras` a cero). Con un sueño en marcha, el widget no lleva una hora «siguiente» calculada de antemano, porque depende de cuándo se despierte: tras un toque en el widget, el modo sin pantalla lo repinta con la hora nueva (comprobar que lo hace; si no, que no diga nada hasta que se abra la app, nunca una hora vieja).
5. *El texto dice de dónde sale.* Bajo la cuenta atrás, en vez de «según sus últimos 7 días», algo como «suele estar despierta 1 h 10–1 h 40». Una línea, en la voz de la casa; no sube el tope de `check:textos`.

**Descartado:** arreglar solo el agrupado (grupos más estrechos). Seguiría mirando el reloj, y un bebé sin horas fijas se quedaría sin nada; y no arregla la noche.

**Decisión nueva: D111**, «Lo que propone el sueño sale del rato despierta, y la noche se decide mirando el día», en `docs/decisiones/sueno.md` con su línea en `docs/DECISIONES.md`. Cambia en parte D30 (siestas esperadas y cuenta atrás), D20 (noche o siesta) y D51 (la hora del widget); se anota en cada una, como se hizo con D21 y D100. Recoge los umbrales como decisiones de diseño, no evidencia.

## Bloques
Construcción: Opus, esfuerzo **alto** (arreglos en código existente con muchos casos límite). Una sesión.

1. **Perfiles de prueba y lo que tiene que cumplirse** · normal · Antes de tocar nada: un generador de sueños inventados con semilla fija (`src/test/`) para cuatro perfiles (dos meses sin horas fijas y la noche en trozos; cinco meses con tres siestas; diez meses con dos siestas fijas; año y medio con una), y los tests de coherencia de «Cómo se comprueba», que hoy fallan. Reloj fijo. Tests de `arcStatus`, que no tiene.
2. **Noche y siesta al leer** · normal · La función, la vista, y todas las cuentas leyendo de ella; un mismo sueño se llama igual en todas las pantallas. `sleepRhythm` da horas de dormirse y despertarse creíbles en los cuatro perfiles.
3. **Lo que propone** · normal · La próxima siesta o la noche por el rato despierta, callar si es ancho, lo sombreado igual que la cuenta atrás; fuera `usualNaps`.
4. **Pantallas y widget** · normal · Textos de `arcStatus`, el sombreado en `SleepArc` (Cristal, tonos noche, sin tokens nuevos si se puede), `widgetSnapshot` y lo que pinta Android tras un toque. `window.__demo` gana una forma de pintar cada perfil para verlo en el navegador y en el emulador.
5. **Documentación** · rutinario · D111 y las notas en D20, D30 y D51; `docs/PRODUCTO.md` si describe la cuenta atrás; «Cómo se calcula» y el artículo de las ventanas de sueño (`src/content/guides/sleep.ts`, `wakeWindowsNote`) solo si dicen algo que deja de ser verdad; `ESTADO.md`.

## Cómo se comprueba
- `check` en verde (con otra sesión trabajando en el PC, `VITEST_MAX_WORKERS=4`).
- Tests nuevos, sobre los cuatro perfiles y recorriendo un día entero de hora en hora:
  - nunca hay una propuesta con un rango más ancho que el umbral (hoy: «1 h – 7 h 50»);
  - nunca dice «Noche en…» a media mañana ni con horas de margen por delante en un bebé que aún tiene siestas por hacer;
  - la propuesta cambia con la hora a la que se despertó (misma hora de reloj, distinto rato despierta, distinta propuesta);
  - pasado el rango, calla; antes de las 8 semanas o sin datos suficientes, calla;
  - en el bebé de dos meses, el trozo de noche que empieza a las 05:30 es noche y la siesta de las 19:30 es siesta; su hora de dormirse y de despertarse caen dentro de lo que el perfil genera;
  - en el niño de una siesta fija, la propuesta cae sobre su siesta de verdad;
  - los casos límite: sin nada apuntado hoy, un sueño en marcha, un hueco de más de 8 h (falta algo por apuntar), dos registros que se pisan (D100: ese día no cuenta);
  - lo sombreado, la cuenta atrás y la foto del widget dicen la misma hora;
  - los tests que ya hay de `sleepArc`, `sleepRhythm`, `sleepDay`, `sleepTrends`, `sleepWidget` y el asistente siguen pasando o se cambian con motivo escrito (los que fijaban el agrupado por reloj se van con él).
- En el navegador (`npm run dev`, cuaderno de prueba): con cada perfil pintado, Hoy y «Sueño de hoy» dicen algo que una persona daría por bueno mirando los días de al lado; el Diario, «Su día» y Tendencias llaman igual a cada sueño.
- En el emulador («Cuaderno dev»): el widget, despierta y tras tocar «Se ha despertado», dice la hora que toca o nada.
- Revisión: `becario:revisor`; por las pantallas, `revisar-pantalla` y `revisor-de-diseno`; si se toca `src/headless`, también `revisor-de-datos`.
- Lo que no se ve con datos reales queda en la entrega como «solo con datos inventados».

## Ayudas externas
Ninguna.

## Trampas
- **El emulador puede estar ocupado por otra sesión** (pasó el 10/12/2026 con `emulator-5556`). Antes de tocar uno, `adb devices` y mirar qué app tiene delante; si no es de Cuaderno, arrancar un AVD propio en otro puerto. Nunca toques a ciegas.
- **El `kind` guardado no se toca.** Ni migración ni reescritura en bloque: la vista es de lectura. Si `guard-sagrado` frena, no se rodea.
- **Circularidad.** La noche no puede depender de «su hora habitual», que a su vez sale de las noches: la regla mira los sueños y sus huecos, no el ritmo.
- **Blast radius del `kind`.** Lo leen muchas piezas (también `summarize` del tipo, para el Diario). Inventariar con `grep` todo lo que lee `data.kind` antes de empezar el bloque 2 y decidir en cada una si lee la vista.
- **Fechas en los tests**: reloj fijo (`vi.useFakeTimers({ toFake: ['Date'] })`), hora de España.
- **Textos**: al quitar «según sus últimos 7 días» y las siestas «habituales», buscar los textos y comentarios que mandan a ellas (también en la Guía y en la hoja «Cómo se calcula»).
- **Versión**: sube a 2.21.0 (cambio visible).

## Del usuario
- Nada antes. Después de la entrega, con la beta puesta: mirar un par de días si lo que propone cuadra con lo que hace la niña (va a `ESTADO.md` › Del usuario).
