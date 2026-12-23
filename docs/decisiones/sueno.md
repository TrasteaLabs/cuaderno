# Decisiones · Sueño

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D16. Acceso directo de sueño en el icono, antes que el widget · Tomada (09/10/2026)

- **Qué** (IDEA-01): al mantener pulsado el icono aparece «Se ha dormido / despertado», que alterna el cronómetro sin buscar la pantalla.
- **Por qué primero esto**:
  - Cuesta muy poco: un archivo `shortcuts.xml` y un oyente.
  - Funciona en cualquier lanzador.
  - Se puede anclar al escritorio como un icono propio.
  - Un widget de verdad necesita código nativo (Kotlin) y otra vía de escritura en la base de datos. Queda para cuando la sincronización esté resuelta.
- **Seguridad**: la intención apunta explícitamente a la actividad de la app, sin un esquema de URL público, así que ninguna web puede lanzarla.
- **Ojo**: actúa sobre el cuaderno que esté abierto. Si se ha dejado abierto el de prueba, la franja lo avisa.

---

## D19. Sueño: describir su ritmo, no predecirlo · Tomada como principio (10/10/2026)

- **Contexto**:
  - La familia quiere que Sueño sea el módulo más potente: desde recién nacida hasta los primeros años, con evidencia y aspecto profesional.
  - La idea inicial eran las «ventanas de sueño».
- **Valoración**:
  - La presión de sueño es real y está medida con EEG en niños pequeños.
  - Las tablas de ventanas por edad no tienen estudios detrás: vienen de asesoras de sueño, varían mucho entre fuentes y ninguna guía oficial las recoge.
  - Usarlas para predecir daría una precisión falsa.
- **Principios del módulo**:
  1. **Describir, no predecir.** La app muestra su propio ritmo reciente en rangos («estos días suele aguantar entre A y B»), nunca «toca dormir a las X».
  2. **Solo con datos suficientes**, y diciendo con cuántos días se ha calculado.
  3. **Sin causalidad.** No se afirman relaciones («duerme peor porque…»). Como mucho, cambios frente a sus propias semanas, presentados como observación.
  4. **Sin presión.** Ni puntuaciones, ni notas de «calidad», ni avisos de «toca siesta» (la evidencia sobre el seguimiento en los padres es mixta).
  5. **Lo general, verificado y separado de lo suyo**, como en el resto de la app.
- **Orden**:
  1. investigación verificada;
  2. calidad del registro (despertares nocturnos, cronómetro olvidado, edición rápida);
  3. «Su ritmo» y la vista de semanas, cuando haya patrón (hacia los 2–3 meses);
  4. cambios respecto a sus semanas.

---

## D20. Sueño: decisiones de la familia sobre la propuesta S2 · Tomada (10/10/2026) · Cambiada en parte por D111

- **Rango en Hoy**: junto a «Lleva despierta», su rango de los últimos días a esa hora (pantalla 1 del lienzo).
- **Noche o siesta, automático**: no se pregunta nunca. La app lo deduce de las horas al guardar y lo recalcula al editar. Es una regla sencilla y explicable, ver `classifySleep`. **Desde D111** eso es solo lo que se guarda: al leer, noche o siesta se decide mirando los sueños de alrededor.
- **Pantalla de noche**: al abrir la app de noche (o con la noche en curso), se abre la pantalla oscura de la noche, con salida a la app normal.
- **Notificaciones** (locales, sin internet; Android pide permiso):
  - **Cronómetro olvidado** (activada por defecto): si un sueño lleva en marcha mucho más de lo plausible. Es un aviso sobre el dato, no sobre ella.
  - **«Sin sueño apuntado en X horas»** (desactivada por defecto; la familia elige X): para no olvidar registrar.
  - **«Avísame si duerme más de X»**: solo si la familia pone la cifra, por ejemplo por indicación del pediatra en las primeras semanas. La app no propone ningún valor.
  - **No se avisa de «duerme demasiado» ni de «lleva demasiado despierta» como recomendación general**: no hay un máximo verificado para una bebé sana. La AEP aconseja no despertarla para comer salvo indicación del pediatra.

---

## D21. Sueño: cómo se calcula «Su ritmo» y los cambios · Tomada (11/10/2026) · Cambiada en parte por D100

Son decisiones de diseño, no evidencia; están en `src/domain/sleepRhythm.ts` y tienen tests.

- **Dibujo y cálculo van por separado** (revisado el 11/10/2026 a petición de la familia):
  - **Las franjas** de Su ritmo (7 días) y Semanas (28 días) son **días naturales, de 0:00 a 24:00, con hoy arriba**. Un sueño que cruza la medianoche sale en dos filas, con el borde recto donde se corta. Es el mismo registro: no se duplica, no se modifica y al tocarlo se abre entero, con su duración completa.
  - **Para calcular**, cada noche se asigna al día en que termina: la ventana va de las 18:00 de la víspera a las 18:00 del día, para que una noche nunca quede partida en dos medias noches.
- **Día completo**:
  - ya ha terminado;
  - tiene la noche apuntada;
  - no hay ningún rato despierta de más de 8 h entre el despertar y las 18:00, porque eso casi siempre es una siesta sin apuntar.
  - Desde los 3 años no se exige siesta.
- **Datos suficientes**:
  - se usan los últimos 7 días y, si no bastan, los últimos 14;
  - cada cifra necesita 5 noches o 5 días completos;
  - los ratos despierta por momento del día necesitan 5 ratos en 4 días, como en Hoy;
  - nunca antes de las 8 semanas;
  - la pantalla dice siempre con cuántas noches y días se ha calculado.
- **Duraciones**: la noche y el total van de dormirse a despertarse. Los despertares no se restan, porque no todos tienen duración apuntada y restar solo algunos haría incomparables unas noches con otras. *Cambiado por D100 (27/11/2026): los despertares con hora de fin se restan.* Los despertares se cuentan aparte y dan el tramo seguido más largo cuando se conocen todos.
- **Periodo de 7 días** (revisado el 11/10/2026):
  - **Se mantiene.** Con 5 noches o más ya se llega a medidas razonablemente fiables:
    - con actigrafía en niños, unas 5 noches dan medidas fiables y algunas medidas piden 7;
    - con diarios de sueño de madre y bebé bastan 3 días (r ≥ 0,80).
  - **14 días no aportan lo bastante para compensar el retraso.** Darían rangos algo más estables, pero cada cambio real tardaría una semana más en verse; en los primeros meses ocurren cambios cada pocas semanas, como el paso de siestas.
  - **La evolución larga ya está en Semanas.**
  - **Si no hay bastante**, se mira 14 días y se dice.
  - **Cada cifra muestra en cuántas noches o días se apoya.** Los despertares y el tramo más largo pueden tener menos noches que la duración.
  - con 10 valores o más, del percentil 25 al 75;
  - con 7 a 9, sin el más alto ni el más bajo;
  - con menos, del mínimo al máximo.
  - Se muestra redondeado a 5 minutos.
  - Lo usan también Hoy y Semanas.
- **Cambios frente a sus semanas** (S6):
  - compara estas dos semanas con hace un mes (de 4 a 8 semanas atrás);
  - cuenta como cambio una diferencia de 30 min en la noche, 20 min en las horas de dormirse o despertarse, 45 min en el total, un despertar, o un número de siestas distinto (o empezar a alternar dos);
  - se presentan como observación («Ha pasado de 2 siestas a 1»), nunca con un porqué.
- **Semanas**: bloques de 7 días que terminan hoy (la tabla nombra cada semana por su primer día, y la actual va en negrita). Una semana con menos de 3 días completos no tiene cifra y la línea se corta.
- **Colores de los gráficos de sueño**: noche `--chart-night` y siesta `--chart-nap`, validados para daltonismo y contraste en claro y en oscuro; los despertares se ven como huecos.
- **«Cómo se durmió»** (opcional, en el formulario): en su cuna, en brazos, tomando, en el carrito o en el coche. Es solo para recordarlo: no entra en ningún cálculo, para no sugerir relaciones.

---

## D22. Sueño: despertares con hora en el formulario y fuera «¿Qué tal?» · Tomada (11/10/2026)

- **Despertares con hora y duración**:
  - **Qué se puede hacer.** En el formulario de una noche se sigue pudiendo escribir solo el número de despertares. Además, de forma opcional, se puede añadir la hora y los minutos de cada uno que se recuerde, o quitar uno mal apuntado en la pantalla de la noche.
  - **Por qué**:
    - antes el formulario no enseñaba ni dejaba corregir los despertares de la pantalla de la noche: salía el número vacío;
    - con la hora y la duración se conoce el tramo seguido más largo, que es lo que describe la guía («hacia los 6 meses muchos duermen hasta unas 5 h seguidas»).
  - **Nada se inventa**:
    - un despertar solo se guarda con hora y minutos, y tiene que caber dentro de la noche sin solaparse con otro;
    - el número total (`wakings`) y los que tienen hora (`wakes`) conviven: «3 despertares, 1 con hora»;
    - el tramo más largo solo se calcula si todos tienen hora.
  - **Los registros antiguos** siguen igual: un número sin horas cuenta como antes.
- **«¿Qué tal?» (bien / regular / mal)**:
  - **Se deja de pedir.** No entraba en ningún cálculo, resumen ni aviso: solo se guardaba y se mostraba en el detalle.
  - **Por qué.** Choca con D19 (sin notas de «calidad» ni puntuaciones) y añade un toque al formulario sin devolver nada. Para recordar cómo fue una noche están las notas.
  - **Los datos ya guardados no se borran** y se siguen viendo en el detalle de esos registros.

---

## D30. «Sueño de hoy»: el arco de Napper y una cuenta atrás en rango · Tomada (11/10/2026) · Cambiada en parte por D111 y D115

- **Contexto**: la familia pidió una pantalla del sueño del día como la de Napper, a la que se llegue desde Hoy, que se fusione con el modo noche y con mucho menos texto. Eligió entre dos versiones del [lienzo](https://claude.ai/artifact/U2AAhB1Qvnb7CNL2M9qvLg).
- **Pantalla** (`/sueno-hoy`, `SleepTodayScreen`, `SleepArc`, `src/domain/sleepArc.ts`):
  - **Arco de 270°**, abierto por abajo y en tonos noche.
    - **De día** va de que se levanta (sol) a que se acuesta (luna); **de noche**, al revés, con la medianoche marcada y los despertares como huecos. Se cambia con un interruptor.
    - Las siestas de hoy van en arena, con su hora de inicio y de fin. Si no se sabe a qué hora se levantó, el sol sale punteado y pone «Sin apuntar».
    - Sin datos, el arco va de 06:00 a 21:00.
  - **Debajo del arco**: «Se ha dormido» o «Se ha despertado» y «Uno pasado»; después, lo apuntado ese día, desplegable y abierto por defecto.
  - **Arriba**: la semana para ver días anteriores y accesos a Su ritmo (`/sueno`) y al modo noche.
  - **La noche de un día** es la que terminó esa mañana. Hoy, si ya ha empezado, la de esta tarde.
  - En las primeras semanas la noche puede estar en varios trozos: el arco los junta.
- **Siestas «esperadas»** (**retiradas por D111**: lo sombreado y la cuenta atrás salen ahora del rato que lleva despierta): eran sus siestas de los últimos 7 días, agrupadas por la hora a la que empezaron (a menos de 75 min entre sí).
  - Una siesta cuenta como habitual si se repite al menos 4 días de 7.
  - Se dibujan sombreadas, a su hora habitual de inicio y de fin, solo si aún no ha hecho una a esa hora (con un margen de 45 min) y si todavía no ha pasado.
  - Es un dato suyo, en pasado.
- **Cuenta atrás**: «Próxima siesta en 50–75 min · según sus últimos 7 días». El rango va de la primera a la última hora a la que ha empezado esa siesta estos días, redondeado a 5 minutos. Para la noche, «Noche en…», con su hora habitual de dormirse.
  - **Es un cambio consciente sobre la investigación**, que descartaba predecir la siesta (`sueno-patrones.md`, «Qué NO hacer»: no hay predictores validados).
    - La familia lo pidió sabiendo esto.
    - Se acota así: siempre un rango y nunca una cifra exacta; sale de sus datos, no de tablas por edad; si el rango ya ha pasado, no se dice nada ni se avisa («Lleva despierta» en su lugar).
    - Sin notificaciones de «ya le toca».
  - Antes de las 8 semanas, o con menos de 4 días de una siesta, no hay ni sombreado ni cuenta atrás.
- **Hoy**: el bloque de sueño queda en un arco pequeño con la cuenta atrás (o «Dormida» o «Lleva despierta»), los dos botones y el aviso de cronómetro olvidado.
  - Al tocarlo se abre «Sueño de hoy».
  - De 21:00 a 06:00, o con la noche en marcha, añade «Modo noche».
  - Fuera la franja de 24 h, los totales y la frase de su rango despierta, que ya cuenta el dibujo.
- **Modo noche** (`/noche`): el mismo arco, con un único botón grande («Se ha despertado» o «Se ha vuelto a dormir»), «termina la noche» como enlace y «qué pasó» solo tras un despertar.
  - Sigue abriéndose solo; ahora también se llega desde «Sueño de hoy» y desde Hoy por la noche, que era lo que faltaba.
- **Tras probar la 0.11.0** (11/10/2026):
  - **Horas en los extremos**: cada franja lleva la hora de inicio antes y la de fin después, siguiendo la curva, como en Napper; los despertares, la hora en que se despertó y la de volver a dormirse. Una hora que pisaría a otra, al sol o a la luna no se pone (así no se repite la de dormirse), y «Medianoche» solo sale si cabe.
  - **Se durmió antes**: en el formulario de sueño, «Sigue dormida» deja el sueño en marcha desde la hora que se ponga. Se llega con «Uno pasado», con «Se durmió antes: poner la hora» en el modo noche y tocando «desde las…» cuando hay un sueño en marcha (hasta la 0.22.1, un enlace «Cambiar la hora» debajo; ver D47).
  - **Comprobaciones al guardar un sueño** (`sleepConflict`): ni horas que aún no han llegado, ni dos cronómetros en marcha, ni dos sueños a la vez (con un minuto de margen). El mensaje dice con qué choca.

---

## D31. «Su ritmo» y «Cómo cambia»: su día tipo y los cambios en sus patrones · Sustituida por D54 y D66 (23/10/2026)

- **Contexto**: el análisis del sueño y el ritmo (retirado del repo en el 021) mostró información repetida:
  - las horas al día, 4 veces;
  - dormirse, despertar, noche y siestas, 3 veces;
  - las franjas de días, 2 veces.
  Además, había mucho texto de método. La familia eligió las opciones A del [lienzo](https://claude.ai/artifact/E5TBPrX8TewMSR4fMzwmju), con dos matices: «Cómo cambia» se centra en los cambios de sus patrones y, en las primeras 8 semanas, solo avisa de cuándo se activará.
- **Su ritmo** (`RhythmTab`):
  - **«Su día tipo»**: el arco de «Sueño de hoy» en claro, con el interruptor día / noche.
    - Cada siesta habitual es una franja: el centro, de su inicio a su fin más habituales; los bordes suaves, de lo más pronto a lo más tarde. Sus horas van en los extremos.
    - Al tocarla se abre su detalle: una línea por cada uno de los 7 días, entre qué horas empieza, cuánto dura y cuánto estuvo despierta antes. Así desaparece la tabla de ratos despierta por momento del día.
    - La noche, al tocarla, da sus horas, cuánto dura y, en segundo plano, los despertares y el tramo más largo, avisando de que son según lo apuntado.
  - **Debajo**:
    - los 7 días (al tocar uno se abre ese día en «Sueño de hoy»);
    - tres cifras: noche, siestas y total al día;
    - una sola línea de método, con «Cómo se calcula» en una hoja.
  - **Fuera de esta pestaña**: la referencia de horas para su edad (sigue en la Guía y en la gráfica de horas al día) y la tabla de ratos despierta.
  - **Antes de las 8 semanas**: «Sus primeros días», con los 7 días tal cual, las horas dormidas de cada día en barras (con cuántos sueños) y la guía de su edad. No hay día tipo.
- **Cómo cambia** (antes «Semanas», `ChangesTab`):
  - **Arriba, «Este mes»**: lo que ha cambiado en sus patrones frente a hace un mes. Al tocar un cambio se ve su gráfica.
  - **«Semana a semana»**: un selector de medida (noche, siestas, se duerme, se despierta, horas al día, despertares), con un punto en las que han cambiado, y una gráfica de 8 semanas.
    - Cada semana es una barra de lo más bajo a lo más alto y un punto en lo más habitual.
    - La referencia de su edad solo sale en horas al día.
  - **«Desde que nació»**: la franja de todos sus días, con las 8 últimas semanas de entrada y «Ver todo».
  - **Fuera**: la tabla semana a semana y la gráfica de una sola línea.
  - **Antes de las 8 semanas**: un aviso de que aún no hay patrones que comparar y de la fecha en que se activará, y su franja «Desde que nació», que son sus días, no un patrón.
- **El Diario y la franja de Su ritmo** abren ahora el día en «Sueño de hoy» (`/sueno-hoy?dia=`).
- Todo sigue siendo descriptivo y en pasado (D19, D21). Lo nuevo es dibujar la variación en vez de escribirla.
- **Tras probar la 0.11.2** (12/10/2026):
  - **«Desde que nació» sale de Cómo cambia.** En su lugar, «Semana a semana»:
    - una fila por semana con su resumen (noche, siestas y total al día);
    - las 5 últimas, y «Ver más semanas»;
    - al tocar una, su detalle en una hoja: las seis medidas con la diferencia frente a la semana anterior y sus 7 días, que abren «Sueño de hoy».
  - **Fuera la gráfica de rangos y el selector de medida**: no se entendían. Al tocar un cambio de «Este mes» se despliega su evolución en las 5 últimas semanas, en barras sencillas con la cifra encima.
    - Las barras empiezan una hora por debajo del mínimo (más la variación), para que se note la diferencia sin exagerarla.
  - **Fuera el enlace «Qué es normal a su edad»** de Cómo cambia, porque ya está en Guía.
  - **Centro del arco de Su ritmo**: una sola cifra en grande (lo más habitual) y el rango debajo, en pequeño.
  - **Pestañas**: cada opción ocupa al menos lo que mide su texto, para que «Cómo cambia» no se salga con la letra grande del móvil.

---

## D51. El widget del sueño: inicio, barra y pantalla de bloqueo · Tomada (17/10/2026) · Cambiada en parte por D111 y D115

- **Contexto**: la familia quiere el sueño visible todo el rato, esté donde esté el móvil, para apuntarlo rápido y saber cuánto lleva dormida o despierta, o hacia cuándo toca la siesta. Eligió sobre el [lienzo](https://claude.ai/artifact/PnTVWiXBzfFGeNEE2gFMxx). Amplía lo de D50 (W en TAREAS).
- **Pantalla de inicio**: el widget de 2×2, siempre en tonos noche (como el bloque de sueño de Hoy; en claro deslumbra de madrugada). Es el mismo widget estirado a una tira de 4×1. El de 4×2 con la franja del día queda para después: la franja se queda quieta hasta abrir la app y, con lo que apunte la otra persona, puede engañar.
- **Barra de notificaciones**: una notificación fija y silenciosa todo el día, despierta o dormida, no solo mientras duerme. En Ajustes › Notificaciones se elige siempre, solo dormida o nunca. Si se quita deslizándola (Android 14 lo permite), vuelve en el siguiente cambio.
- **Pantalla de bloqueo**: en un móvil, Android no admite widgets de otras apps ahí y ColorOS solo deja los suyos. Hace de widget la misma notificación, con el contenido visible y los botones usables sin desbloquear (solo guardan el toque en la cola). No sale el nombre de la niña ni nada de salud.
- **Qué dice**:
  - el reloj lo cuenta Android (`Chronometer`, sin la app ni batería), en formato reloj (42:15, 1:20:05); «42 min» obligaría a despertar la app cada minuto;
  - la próxima siesta, como **hora** en rango («siesta hacia 15:10–15:40»), no como cuenta atrás: una cuenta atrás escrita se queda vieja y una hora no. Sigue las reglas de D30 (rango de sus últimos 7 días, nada antes de las 8 semanas, desaparece cuando ha pasado); **desde D111**, es la misma propuesta que la cuenta atrás, y con un sueño en marcha no va ninguna;
  - de noche, «Se ha despertado» abre un despertar dentro de la noche; durante el despertar, «Se ha vuelto a dormir» y «Fin de la noche», como en el modo noche;
  - «Deshacer» durante 5 minutos tras cada toque, porque no se pregunta nada. **Quitado el 23/10/2026** (D67): obligaba a esperar 5 min para subir el toque; un error se corrige en la app.
- **Descartado**: la píldora con el reloj en la barra de estado, junto a la hora (Live Updates de Android 16). A la familia no le convence.
- **Cómo está hecho** (1.1.0):
  - **la app** (`src/domain/sleepWidget.ts`, `useSleepWidget`): tras cada cambio de sueño, y al abrir o volver a la app, le da a Android una foto del estado (sueño en marcha, despierta desde, siestas y noche que suelen venir hoy) y pasa al cuaderno lo tocado con `planTap`, que no inventa nada si ya no encaja (lo que apuntó antes el otro móvil) y lo dice;
  - **Android** (`SleepWidget.java` y compañía): guarda la foto y la cola de toques, aplica la cola sobre la foto para dibujar al momento y no admite un toque que no encaje con lo que se ve (doble toque o botón viejo). La app quita de la cola lo pasado y pone la foto nueva a la vez, así no se pierde ningún toque;
  - **tres tamaños**: Android elige por lo que necesita cada diseño (el cuadrado pide unos 160 dp de alto); si no, la tira (4×1) o el mínimo con el reloj y el botón (2×1);
  - **se vuelve a dibujar** al encender el móvil (el reloj de Android empieza de cero), al actualizar la app, al cambiar la hora, cada 30 minutos y cuando pasa el rango de la siesta (sin alarma exacta);
  - **permiso**: la notificación viene encendida, así que la app pregunta una vez si puede mostrar notificaciones;
  - **la letra** es la del sistema: los widgets no cargan las fuentes de la app.

---

## D52. Sueño: apuntar en el sitio, como en Napper, y la noche en el día en que empieza · Tomada (18/10/2026) · Sustituida en parte por D85

- **Contexto**: tras unos días de uso real, apuntar el sueño resultaba incómodo:
  - los despertares de la noche solo se podían apuntar en el modo noche mientras pasaban, o en el formulario cuando la noche ya había terminado, y además en minutos; para corregir había que borrar registros y rehacerlos;
  - el modo noche, que se abría solo, parecía otra app, no sincronizada con Sueño de hoy;
  - «anoche» en el domingo era la noche que empezó el sábado;
  - casi siempre se apunta con retraso, así que darle justo en el momento no sirve.
  La familia mandó dos vídeos de Napper (empezar una siesta corrigiendo la hora, pausarla y reanudarla con la barra de abajo).
- **Fuera el modo noche**: ni la pantalla `/noche` (un enlace viejo lleva a Sueño de hoy), ni se abre sola, ni los botones «Modo noche». El widget y la notificación fija no cambian (D51): ya apuntan despertares dentro de la noche con un toque.
- **La hoja del sueño**: cada toque abre una hoja en tonos noche con la hora puesta en «ahora» para corregirla:
  - la hora grande, con −1 / +1 min; al tocarla se abre el reloj del sistema y al deslizarla arriba o abajo se mueve minuto a minuto (para el lector de pantalla, un control que sube y baja con las flechas);
  - «Se ha dormido» → «Empezar» (dos toques en vez de uno, a cambio de poder corregir la hora; la familia lo prefiere). «Ya se ha despertado» añade la hora de despertar: es lo que antes era «Uno pasado» en el formulario;
  - durmiendo: «Se ha despertado» (o «Se ha levantado», de noche) termina el sueño; «Despierta un rato» abre un despertar dentro del sueño, también en las siestas;
  - despierta un rato: «Se ha vuelto a dormir» con una sola pregunta, **«Ha tomado»**. «Consuelo» ya no se ofrece; los despertares antiguos lo conservan;
  - el sueño entero (al tocar la barra, su hora en el arco o una fila de lo apuntado) enseña la hora de dormirse, cada despertar y la de despertarse, y cada una se corrige ahí mismo; un despertar también se quita ahí. El formulario queda para «cómo se durmió», notas y borrar;
  - cada guardado da «Deshacer», como el widget.
- **La barra del sueño en marcha**: mientras duerme, encima de la navegación y en todas las pestañas, con lo que es (siesta, noche o despierta), el reloj y un solo botón. Tocarla abre el sueño entero.
- **Un solo botón, «Se ha dormido» o «Se ha despertado»** (tras ver la primera versión: «pausa» y «parar», como en Napper, confundían). Lo mismo en Hoy, Sueño de hoy, la barra, el widget y la notificación:
  - en una siesta, «Se ha despertado» la termina; un despertar dentro de la siesta se apunta desde la hoja del sueño;
  - de noche, «Se ha despertado» abre un despertar dentro de la noche; durante el despertar, «Se ha dormido» lo cierra y aparece un segundo botón, pequeño, «Se ha levantado», para terminar la noche (como el widget de D51).
- **El día y su noche**: un día va de que se despierta por la mañana a que se despierta a la mañana siguiente; la noche del domingo es la que empieza al acostarla el domingo.
  - Sueño de hoy, con la noche en marcha de madrugada, se abre en el día en que empezó y en la noche; ya levantada, en el día nuevo.
  - Lo apuntado de un día incluye sus siestas y su noche.
  - Es solo cómo se enseña: Su ritmo y Semanas siguen calculando como en D21 (la noche cuenta en el día en que termina).
- **El formulario**: un despertar se añade con la hora a la que se despertó y a la que se volvió a dormir (antes, hora y minutos) y «Ha tomado», también en siestas y en un sueño que sigue en marcha.
- **Gestos** (primer paso de la línea de accesibilidad que pide la familia: moverse sin saltar de pantalla en pantalla):
  - deslizar el arco cambia de día; deslizar la semana, de semana;
  - las hojas se cierran arrastrándolas hacia abajo desde el asa o la cabecera (todas las de la app);
  - todo tiene también su botón.
- **Widget y notificación**:
  - el widget pasa a 4×2 por defecto, como el de Napper: a la izquierda qué hace («Siesta», «Noche» o «Despierta»), el reloj, desde cuándo y el botón; a la derecha, el resumen del día: siestas ya terminadas con su tiempo, la noche de esta mañana con sus despertares (o, de noche, los despertares de esta) y la siguiente siesta desde las 8 semanas. El cuadrado (2×2) y la tira (4×1) siguen;
  - el resumen se calcula en la app y Android le suma lo tocado en el propio widget (una siesta terminada desde ahí cuenta al momento). Lo que apunte el otro móvil llega cuando se abre la app o con el siguiente cambio, como el resto del widget (D51);
  - la notificación dice solo lo que hace («Siesta») y desde cuándo, como la de Napper.
- **Aspecto**: todo lo del sueño pasa a un índigo profundo con estrellas pequeñas y quietas, un resplandor arriba y el arco con brillo de neón (borde luminoso e interior apagado), como pidió la familia mirando Napper, para que no parezca plano. Lo comparten Hoy, Sueño de hoy, la hoja, la barra, el widget y **la pantalla de Sueño entera** (Su ritmo, Cómo cambia y Guía, con sus hojas): ahí se cambian los tokens de la página (`.sleep-scope`), sin tocar sus componentes. El resto de la app sigue en Salvia.
- **Cómo está hecho**: `src/domain/sleepEdit.ts` (colocar una hora de reloj, abrir y cerrar despertares, terminar, `currentSleepDay`), `SleepSheet.tsx` (hoja y `sleepActions`, lo que se ofrece en cada estado), `TimeDial.tsx` y `SleepBar.tsx`. `nightArc(fecha)` dibuja la noche que empieza esa fecha y `dayArc` dice cuál es (`evening`).

---

## D53. Sueño de hoy en dos niveles, como Napper: ahora y el día · Tomada (18/10/2026) · Cambiada en parte por D115

- **Contexto**: la familia mandó un vídeo de cómo se organiza Napper y pidió replicar su estructura, sus gestos y sus estadísticas con nuestra estética de noche (D52).
- **Ahora** (al abrir Sueño de hoy desde Hoy, el widget o la notificación): solo para apuntar. El arco de hoy (o de la noche en marcha), lo que lleva dormida o despierta y el botón. Nada más.
- **El día**, deslizando hacia abajo en «Ahora» (o con «Ver el día»): la fecha, la semana y tres vistas que se cambian con una barra flotante abajo, con ← para volver a «Ahora» y + para apuntar uno pasado:
  - **el arco**, con el día y la noche, como antes;
  - **la lista** de lo apuntado, lo más reciente arriba: la noche (con sus despertares y si tomó), las siestas por orden («Segunda siesta») y «Se despertó»; entre medias, los ratos despierta («Despierta 1 h 55»; hoy, «desde hace…»). Cada tarjeta abre el sueño en la hoja;
  - **el resumen**: dos anillos y las cifras del día. El de todo el sueño da la vuelta en 24 h y lleva por fuera la franja de la guía general de su edad (14–17 h hasta los 3 meses, OMS y NSF, del contenido verificado). El de las siestas tiene un trozo por siesta, según lo que duró, y se compara solo con sus días anteriores, porque no hay cifra verificada de siestas por edad (en el contenido es texto orientativo). Las cifras: se despertó, se acostó, de noche, de día, despertares y tomas de noche, siestas y despierta en total.
- El día sigue la regla de D52: de que se despierta a que se despierta al día siguiente, con la noche que empieza al acostarla. Su ritmo y Semanas siguen calculando como en D21.
- **Gestos**: hacia abajo, de «Ahora» al día y, otra vez hacia abajo (estando arriba del todo), del día a «Ahora», como en Napper, que va y viene con el mismo gesto para manejarlo con una mano; a los lados, otro día (en la semana, otra semana); con la barra, las vistas. Todo tiene su botón.
- Desde Su ritmo o el Diario (`?dia=`), se abre directamente el día, en el arco.
- **Cómo está hecho**: `src/domain/sleepDay.ts` (`sleepDayDetail`, `usualNapCount`, con tests) y `SleepTodayScreen.tsx` (`NowView`, `DayView` y sus tres paneles).

---

## D54. Tendencias y estadísticas, como Napper Unlimited · Tomada (18/10/2026) · Cambiada en parte por D115

- **Contexto**: la familia mandó capturas y un vídeo de las Tendencias de Napper (de pago, bloqueadas pero legibles) y pidió la misma organización con todo desbloqueado y nuestra estética de noche.
- **La pantalla de Sueño** pasa a «Tendencias y estadísticas»:
  - arriba, el periodo en una píldora fija: la semana («12 oct. – 18 oct.») o, con «Semanas», las ocho últimas, con flechas o deslizando a los lados;
  - pestañas en fila: **Resumen de sueño**, **Siestas**, **Tiempo despierta**, **Sueño nocturno**, **Tomas**, y además **Su ritmo** (su día tipo, D31) y **Guía** (D29);
  - **Cómo cambia sale**: «Semanas» ya enseña la evolución semana a semana con las mismas cifras.
- **Qué hay en cada pestaña** (cada gráfica con su promedio del periodo):
  - Resumen: todo el sueño (línea), distribución noche / día (donut con %), a qué hora se despertó y a qué hora se durmió por la noche (líneas);
  - Siestas: sueño de día (línea), duración de cada siesta por orden (una línea por siesta, con su media y su parte del sueño de día), patrón de sueño de día (una fila por día con las siestas, despertarse y acostarse; «Con relación al despertar» alinea las filas en la hora de levantarse) y duración media de las siestas según cuántas hizo ese día (barras apiladas);
  - Tiempo despierta: total despierta (línea), ratos despierta por día y por orden (filas, también con relación al despertar) y ratos despierta de media según cuántas siestas hizo (barras apiladas);
  - Sueño nocturno: la noche (línea), despierta por la noche (solo despertares con hora) y despertares por la noche (barras);
  - Tomas: tomas por la noche (los despertares con «Ha tomado», barras) y a qué hora fueron (puntos por noche).
- **Reglas**: el día es el de D52. Una cifra que necesita el día entero solo sale si está entero apuntado; si no, queda vacía y no cuenta como cero. Con «Semanas», líneas y barras son la media de la semana; las filas por día enseñan la última semana. Nada se compara con «otros bebés»: el contenido verificado no lo sostiene (D19).
- **Cómo está hecho**: `src/domain/sleepTrends.ts` (cifras por día, por orden de siesta, por número de siestas y por semanas, con tests) y `src/app/sleep/trends/` (gráficas en SVG sin librerías y las pestañas). Colores nuevos `--night-chart-3`, `--night-chart-4` y `--night-sun`.

---

## D66. Fuera «Su ritmo» · Tomada (23/10/2026)

- **Contexto**: la familia ve «Su ritmo» desfasado y difícil de entender, y pide valorar si lo que cuenta ya está en otras pestañas (PF-02).
- **Lo que enseñaba y dónde está ya**:
  - el arco «Su día tipo» con las siestas habituales: Sueño de hoy ya sombrea en su arco las siestas de sus últimos 7 días, y de ahí sale «Próxima siesta en…»;
  - la franja «Estos 7 días»: la semana de Sueño de hoy y el patrón de sueño de día de Tendencias › Siestas;
  - noche, siestas al día y total: Tendencias › Resumen y Sueño nocturno, con su promedio;
  - el rato despierta antes de cada siesta: Tendencias › Tiempo despierta (por orden y según cuántas siestas hizo).
- **Decisión** (elegida por la familia): la pestaña sale. Lo único propio, la hora habitual como rango (sin los días más raros, D21), pasa a Resumen: «Lo habitual: de 06:15 a 06:54» bajo «Se despertó» y «Se durmió por la noche», solo al ver una semana y con 5 días o más. En duraciones y en ocho semanas no se pone: con un bebé que cambia tanto, la media puede quedar fuera del rango y confunde.
- **Lo que no cambia**: los cálculos de `sleepRhythm` siguen dando «Próxima siesta», el widget y el total de horas de la Guía. Se quitan `RhythmTab`, `RhythmStrip`, las franjas del arco y sus estilos.

---

## D85. Fuera la barra del sueño: el sueño en curso se ve y se para en Hoy · Tomada (12/11/2026)

- **Contexto**: se pidió quitar la barra «Se ha dormido / Se ha despertado» que viajaba por toda la app encima de la barra de pestañas (D52) y dejar el sueño solo en el inicio (encargo 004).
- **Decisión**: la barra sale, con todo lo suyo (`SleepBar`, sus estilos, sus tokens y el hueco que reservaba a las pestañas y a los avisos). El sueño en curso se ve y se para en el bloque del sueño de Hoy, que ya salía siempre con un sueño en curso, a cualquier edad, y ya decía «Dormida», «Noche en curso» o «Despierta» con su botón «Se ha despertado» o «Se ha dormido». No se le añade nada.
- **Lo que no cambia**: la hoja del sueño, Sueño de hoy, Sueño, la hoja «+», el widget y la notificación (D51). El desenfoque queda solo en la barra de pestañas.
- **Lo que se pierde**: con Hoy desplazado o en otra pestaña, nada avisa del sueño en curso dentro de la app. Es lo que se ha pedido; el widget y la notificación siguen avisando fuera.
- **Sustituye en parte a D52**: el apartado «La barra del sueño en marcha» y la barra en la lista de sitios del botón único.

---

## D100. Una sola cuenta de «dormida» y lo raro, marcado · Tomada (27/11/2026) · Cambiada en parte por D115

- **Contexto**: tras mes y medio de uso, se ven en Tendencias y en «Su día» días con más de 24 h de sueño y medias de 22 h (encargo 013). Leyendo el cálculo salen cuatro maneras de pasarse: los despertares contaban como sueño (D21), el día de D52 puede durar más de 24 h, una noche apuntada en varios trozos solo tomaba el primero como noche (los demás caían como siestas o en ningún día), y nada impedía sumar dos veces el mismo sueño apuntado en los dos móviles o un cronómetro parado tarde.
- **Decisión**:
  - **Una sola cuenta** (`asleepMinutes` en `src/domain/sleep.ts`) para todo lo que enseña horas dormidas: «Su día», Tendencias, el resumen del pediatra, el asistente, el Diario, Hoy, el arco, el widget y la guía. Son los minutos dormidos de verdad: de dormirse a despertarse, **sin los despertares que tienen hora de fin**, sin contar dos veces un minuto aunque dos registros se pisen, y recortados a su día. Por construcción, el sueño de un día no pasa de lo que dura ese día.
  - **Cambia de D21**: los despertares con duración se restan. D21 no los restaba porque no todos la tienen; ahora casi todos se apuntan con un toque y con hora, y contar las tomas de la noche como sueño daba 2 h de más al día con seis semanas. Un despertar sin hora de fin solo se resta si el sueño sigue en marcha (está despierta ahora); en uno ya terminado no se sabe cuánto duró y no se resta.
  - **La noche en trozos es una noche**: todos los registros de noche desde que se acuesta hasta el que termina al levantarse a la mañana siguiente. No cuentan como siestas ni se pierden; cada hueco entre trozos es un despertar más (como ya hacía `sleepRhythm`).
  - **El día sigue siendo el de D52** (de que se levanta a que se levanta). Si no dura 24 h, «Su día» lo dice junto a la cifra («en 25 h»); la cifra no se escala.
  - **El Diario usa el mismo día que «Su día»**, para que la fila «Sueño 12 h» diga lo mismo que la pantalla que abre. Un sueño que no cae en ningún día va al día en que empezó (de 07:00 a 07:00), para que ninguno desaparezca.
  - **Lo raro se marca y no cuenta** (elegido por la familia): un sueño terminado que se pisa con otro, o uno que dura más de lo plausible, también si sigue en marcha (los umbrales del cronómetro olvidado: más de 4 h una siesta, más de 14 h una noche), sale en «Su día» con «Revisad este sueño» y abre su edición con un toque. El día que tenga alguno queda fuera de las medias de Tendencias, de su ritmo, del pediatra y del asistente hasta que se corrija, igual que un día a medias. Es una regla fija en `src/domain/sleepCheck.ts`, no criterio de nadie. Los umbrales son decisión de diseño, no evidencia: hablan del registro, nunca de que la niña «duerma demasiado».
- **Lo que no cambia**: la duración que se enseña en la fila de un sueño y el cronómetro siguen yendo de dormirse a despertarse (`sleepMinutes`). Nada se corrige solo: los registros de la familia no se tocan.

---

## D111. Lo que propone el sueño sale del rato despierta, y la noche se decide mirando el día · Tomada (10/12/2026) · Cambiada en parte por D115

- **Contexto**: la familia veía incoherente lo que proponía la app sobre el sueño (encargo 025). Con dos semanas inventadas de un bebé de dos meses salía «Próxima siesta en 1 h – 7 h 50» (el agrupado de D30 juntaba todas las siestas en una), «Noche en 6–10 h» a media mañana, nada sobre cuánto llevaba despierta y una noche partida por la hora fija de D20 (el trozo que empieza a las 05:30 caía como siesta y la siesta de las 19:30 como noche).
- **Noche o siesta, al leer** (`src/domain/sleepKinds.ts`, cambia en parte D20): al guardar se sigue apuntando la suposición por la hora (`classifySleep`) y ese `kind` no se toca nunca (D100: nada se corrige solo). Al leer, todas las cuentas y pantallas (el arco, «Su día», el Diario, Tendencias, su ritmo, el widget, el asistente y el pediatra) usan otro, que mira los sueños de alrededor:
  - lo que toca la madrugada (de 00:00 a 06:00) es noche, si empezó desde las 16:00 o ya de madrugada;
  - lo que empieza desde las 18:00 y llega hasta las 23:00, o dura 2 h 30 o más, es noche (al acostarse);
  - si el sueño siguiente empieza más de 8 h después (falta algo por apuntar), uno de la tarde-noche no tiene con qué compararse: vale la regla de la hora de D20;
  - un sueño separado de la noche por un **despertar corto, de 45 min o menos**, es parte de ella: hacia atrás hasta las 18:00 y hacia delante hasta el mediodía;
  - lo demás, siesta. Un sueño en marcha conserva el suyo (los botones del widget y del modo noche lo miran mientras dura).
  - La regla mira solo las horas, nunca su hora habitual, que sale de las noches. Amplía lo de D100 («la noche en trozos es una noche») a los trozos que antes caían como siesta. El umbral era de 60 min en el plan; con 60, la primera siesta de un bebé de dos meses que aguanta una hora despierto se leía como noche.
- **Lo que viene, por el rato despierta** (`proposeNext` en `src/domain/sleepArc.ts`, cambia en parte D30): despierta desde una hora conocida, se miran sus ratos despierta de los últimos 7 días (14 si no bastan) que empezaron hasta 90 min antes o después en el reloj; hacen falta 5 ratos en 4 días (D21). Los despertares de la noche no son ratos despierta, ni los huecos de menos de 10 min o de más de 8 h, y un día con algo que revisar (D100) no cuenta.
  - Qué viene es lo que vino después en al menos el 60 % de esos ratos: «Próxima siesta en» o «Noche en». Si no hay mayoría, la noche solo si cae en su hora habitual de acostarse; si no, nada.
  - El rango es el de lo que suele aguantar (`typicalRange`), sumado a la hora a la que se despertó.
  - Fuera las siestas «habituales» por la hora del reloj (`usualNaps`) y la cuenta atrás de la noche por su hora habitual de acostarse.
- **Calla cuando no lo sabe**: con un rango de más de 45 min, o del 40 % de lo que suele aguantar si es más, no hay ni cuenta atrás ni sombreado, y se ve «Lleva sin dormir», que es un hecho. Tampoco antes de las 8 semanas, sin días suficientes, con más de 8 h despierta (falta algo por apuntar), con un sueño en marcha o si el rango ya ha pasado (como en D30).
- **Una sola cosa dicha en todas partes**: lo sombreado en el arco es la propuesta (de la hora más pronta a la más tarde), la cuenta atrás dice cuánto falta para ella y el widget, esa misma hora («siesta hacia…», cambia en parte D51). Con un sueño en marcha el widget no lleva hora siguiente, porque depende de cuándo se despierte; tras tocar «Se ha dormido» en el widget, la hora que tenía deja de valer y no vuelve a salir hasta que el modo sin pantalla o la app lo repintan con la nueva. Si lo que viene es la noche, el final del arco dice esa misma hora.
- **De dónde sale**: bajo la cuenta atrás, «suele aguantar 1 h 10 – 1 h 40 sin dormir», en lugar de «según sus últimos 7 días».
- **Sigue siendo descriptivo** (D19): sale de sus datos, nunca de tablas por edad; siempre un rango; sin avisos de «ya le toca». Los umbrales (45 min, 90 min, 60 %, 45 min o 40 %) son decisiones de diseño, no evidencia, fijados con cuatro niños inventados (`src/dev/sleepProfiles.ts`, `__demo.sleepProfile`).

---

## D115. Sueño en una sola pantalla, y la misma cuenta en todas partes · Tomada (22/12/2026)

- **Contexto**: quien mantiene la app veía rara la propuesta de la siguiente siesta y no usaba las estadísticas porque no se entendían (encargo 029). Había unas diez vistas (Ahora, El día con tres pestañas, y Tendencias con cinco, por días o por semanas), varias detrás de un gesto, y la semana iba de lunes a domingo, así que casi siempre salía a medias. La misma noche daba 9 h 54 en un sitio y 9 h 31 en otro.
- **Una pantalla, Sueño** (`/sueno`, sustituye a D53 y D54), con lo mismo a tres distancias y el mismo control de fechas (`‹ fechas ›`, o deslizar a los lados):
  - **Día**: el arco, los botones para apuntar, las dos cifras (la noche y las siestas) y lo apuntado, que se toca para corregirlo. Un día pasado sale entero, de que se levantó a que se levantó.
  - **Semana**: los siete últimos días enteros, sin el de hoy, para que la media no salga a medias. La media al día con la guía de su edad, cada día dibujado de 06:00 a 06:00 y lo habitual en rangos (D21).
  - **Evolución**: las ocho últimas semanas, una barra por semana. Solo salen las gráficas con dos semanas o más, y ni los despertares ni las tomas si no se apuntan, porque un cero querría decir otra cosa.
  - Media y rango piden tres días con ese dato. Es una decisión de diseño, no evidencia.
- **La guía, aparte** (`/sueno/guia`), como la de alimentación. En Sueño solo queda lo apuntado.
- **Lo que se dice ahora mismo** es siempre un hecho y siempre lo mismo: «Durmiendo» o «Lleva sin dormir», cuánto y, debajo, desde cuándo o lo que viene en horas de reloj y con las palabras del widget («Siesta hacia las 14:05–14:40»). Antes la cifra grande era a veces lo que llevaba y a veces lo que faltaba (cambia D30 y D111). Con más de 16 h sin nada, dice desde cuándo no hay nada apuntado.
- **La propuesta** (`proposeNext`, cambia en parte D111) mira los ratos sin dormir de las dos últimas semanas y cuenta más los que empezaron a una hora parecida (campana de 90 min) y los más recientes (a los 7 días, la mitad). Antes un rato entraba o salía de golpe y la hora saltaba de un día a otro. Si la hora de reloj se repite más que el rato, como con una siesta fija, manda la hora. El rango deja fuera el 15 % de cada lado, nunca es de menos de 20 min y calla si pasa de 2 h (o de lo que suele aguantar, si es más). De madrugada también calla: si a esa hora lo suyo es volver a dormirse, sigue siendo la noche.
  - Medido con bebés inventados: con uno de dos meses muy irregular, antes proponía el 33 % del tiempo y acertaba el 41 %; ahora propone siempre y acierta el 68 %, con un rango de una hora. Con los cuatro niños de la demo, del 81 al 92 %, con un rango de unos 30 min. Son datos inventados, no una validación.
- **Cómo se lee lo apuntado** (`sleepKinds.ts`; lo guardado no se toca, D100):
  - **Un despertar de más de 45 min** parte el registro en dos, salvo que los dos trozos sean de la misma noche. La noche que se dejó abierta al levantarse termina cuando se despertó: no arrastra la mañana ni se une a la noche siguiente si en todo el día no se apunta nada.
  - **Un sueño en marcha** pasa a noche cuando ya no puede ser una siesta. Antes, acostarse entre las 18:00 y las 19:00 era una siesta toda la noche: «Se ha despertado» la terminaba y a las 4 h preguntaba por el cronómetro. Lo hacen igual la app y el widget.
  - **El hueco entre dos trozos de la noche** es un despertar, no un rato sin dormir.
  - **La noche puede empezar desde las 16:00** si llega a la madrugada, y las horas se cuentan por el reloj, también el día del cambio de hora.
- **Al apuntar** un sueño con el anterior aún abierto en un despertar, el anterior se cierra a la hora de ese despertar; «Deshacer» deshace las dos cosas. Es un cambio que pide quien apunta, no una corrección sola, y va en la misma transacción que el sueño nuevo. Con dos móviles gana el último cambio, aunque uno no hubiera recibido aún el del otro (límite conocido).
- **Un registro partido se corrige entero**: la hoja enseña todas sus horas y avisa si, al cambiar el final, se quita lo que durmió después.
- **Una sola duración y un solo nombre** (cambia el «Lo que no cambia» de D100): el reloj de «Durmiendo», el widget, su notificación, el Diario y la ficha de un sueño dicen lo dormido, sin los despertares, y la ficha lo llama noche o siesta como Sueño. Se cuenta al minuto, sin segundos: de las 15:15 a las 15:48 son 33 min. Solo el cronómetro del widget cuenta segundos.
- **Al pediatra**, los despertares por noche solo si se apuntan.
- **Lo que sale**: Ahora y El día, la lista y el resumen con anillos, las cinco pestañas de Tendencias con sus líneas y donuts, los tonos por orden de siesta, la frase «suele aguantar…» y la cuenta atrás.
- **Sigue siendo descriptivo** (D19): sale de lo apuntado, sin tablas por edad para predecir ni avisos.
