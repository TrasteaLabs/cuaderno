# 029 · Entrega

22/12/2026 · en `main` · vuelta atrás: etiqueta `antes-029` · beta: 2.23.0

## Qué hace ahora
**Una sola pantalla de Sueño** en vez de unas diez vistas. Tiene tres pestañas y en las tres se cambia de fechas igual, con las flechas o deslizando a los lados.
- **Día**: el arco, los botones para apuntar, cuánto durmió de noche y de día, y lo apuntado, que se toca para corregirlo.
- **Semana**: los siete últimos días enteros. La media al día junto a la guía de su edad, cada día dibujado y lo habitual en rangos (acostarse, despertarse, siestas).
- **Evolución**: las ocho últimas semanas, una barra por semana. Solo salen las gráficas de lo que se apunta.

La guía del sueño por edades está aparte, como la de alimentación.

**La siguiente siesta.** Se propone siempre como una hora de reloj, con las mismas palabras en Hoy, en Sueño y en el widget («Siesta hacia las 12:10–12:35»). Mira las dos últimas semanas y cuenta más los días recientes y los ratos que empezaron a una hora parecida. Antes la hora saltaba de un día a otro y muchas veces no decía nada. La cifra grande es siempre lo que lleva dormido o sin dormir.

**La misma cuenta en todas partes.** La misma noche da la misma cifra, y el mismo nombre (noche o siesta), en Hoy, Sueño, el Diario, la ficha del registro, el resumen para el pediatra, el widget y su notificación. Lo ya apuntado no se ha tocado, solo se lee mejor (D115).

**Menos texto.** Fuera las explicaciones del sueño y, en el resto, «Cómo leer las curvas» (Crecimiento) y la campaña de VRS y gripe (Vacunas) quedan plegadas.

**Errores arreglados.**
- Acostarse entre las 18:00 y las 19:00 contaba como siesta toda la noche, y a las cuatro horas la app preguntaba por el cronómetro.
- La noche que se dejaba abierta por la mañana arrastraba horas despierta como si durmiera, y podía unirse a la noche siguiente.
- La media de la semana mezclaba días a medias.
- El día del cambio de hora se contaba con una hora de más o de menos.
- De las 15:15 a las 15:48 salían 34 min por los segundos, y el widget y la app podían diferir en un minuto.
- Al pediatra se le decía «0 despertares» cuando lo que pasaba es que no se apuntan.

## Cómo verlo
1. Hoy › la tarjeta del sueño abre Sueño en el Día.
2. Semana y Evolución, en las pestañas de arriba. Con menos de tres días enteros apuntados, lo dicen y no dan medias.
3. El widget, con la app cerrada.

## Comprobado
- `check`: `Tests 3121 passed` · `Decisiones: 115 en 11 archivos, todas en el índice.` Los tests de Java del widget, en verde.
- La propuesta, con bebés inventados: con los cuatro niños de la demo acierta entre el 81 y el 92 % de las veces, con un rango de unos 30 min. Con uno de dos meses muy irregular, el 68 %, con un rango de una hora; antes proponía el 33 % del tiempo y acertaba el 41 %.
- En el navegador: las tres pestañas, la guía, la hoja y Hoy, con siesta en marcha, de noche, sin dormir y sin nada apuntado, en claro y oscuro, a 360–430 px y con la letra al 200 %.
- En el emulador (Android 16): Hoy y las tres pestañas, la notificación, y el widget puesto en la pantalla de inicio, con las mismas cifras que la app. «Se ha despertado» tocado con la app cerrada llega al cuaderno, y el widget enseña la hora propuesta. El arreglo del minuto es posterior y está comprobado solo con tests.
- Revisión: `becario:revisor`, `revisor-de-datos` y `revisor-de-diseno`. Arreglado todo lo que encontraron, salvo el límite de abajo.

## Pendiente
- Del usuario: publicar la estable (`ESTADO.md`).
- Límite conocido: con dos móviles, si uno apunta un sueño nuevo sin haber recibido que el otro ya había cerrado el anterior, gana el último cambio. Se corrige tocando el sueño en el Día.
- La hora propuesta se ha medido con bebés inventados. Falta verla con lo apuntado de verdad unos días.

## Decisiones tomadas por el camino
- D115, que cambia en parte D30, D53, D54, D100 y D111.
- Media y rango piden tres días con ese dato. Es una decisión de diseño, no evidencia.
- La semana son los siete últimos días enteros, no de lunes a domingo, para que nunca salga a medias.

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| Medida, dominio, pantallas, widget y textos | construcción | Opus |
| Revisión | `becario:revisor`, `revisor-de-datos`, `revisor-de-diseno` | |
