# 028 · Entrega

22/12/2026 · en `main` · vuelta atrás: etiqueta `antes-028` · beta: 2.22.0

## Qué hace ahora
**Crecimiento.** Los percentiles salen de las tablas de la OMS por día, no por mes. Había dos desajustes propios: el peso en los días 1 a 6 (hasta 4,5 puntos) y la longitud y el IMC entre los 23 y los 24 meses (hasta 8,5 puntos). Ahora la mayor diferencia con la OMS es de 0,05 puntos (D114). Fuera de esos días las cifras ya eran las de la OMS, así que lo que no cuadra con el pediatra viene casi seguro de que mira otras curvas (en Andalucía, las de la OMS o las de Orbegozo). Con 12 meses, 8,95 kg es el percentil 50 de la OMS y cerca del 27 de Orbegozo. La pantalla lo explica, con su fuente.

**Textos.** Todas las pantallas, repasadas: una sola palabra para cada cosa, una sola forma de escribir duraciones, medidas, percentiles y fechas, «vosotros» en todo, y sin explicaciones que sobraban.

**Diseño.** Gráficas y tablas que aguantan la letra al 200 %, pliegues con flecha, estados vacíos iguales, ejes con pasos redondos y toques de 48 px.

**Errores arreglados.**
- El asistente no apuntaba nada, y sin avisar, si se tocaba «Apuntar» justo después de corregir una fila.
- Nueve pantallas decían «no hay nada apuntado» cuando lo que pasaba es que no se había podido leer.
- Una ayuda con el plazo ya pasado seguía ofreciéndose como si se pudiera pedir. Las que se admiten tarde dicen «Aún se puede pedir».
- El widget, si no se abría la app, daba por de hoy las siestas y el rato despierto de otro día.
- La tarjeta sanitaria se llamaba «NUHSA» también fuera de Andalucía.
- La política de privacidad no contaba lo de la ubicación de los recuerdos y el servicio de direcciones.

## Cómo verlo
1. Crecimiento, con una medida: el percentil y, debajo, por qué puede no coincidir con el del pediatra.
2. Con la letra del móvil al máximo: Crecimiento y Tendencias del sueño.

## Comprobado
- `check`: `Tests 3090 passed` · `Decisiones: 114 en 11 archivos, todas en el índice.`
- Los percentiles, contra las tablas de la OMS por día, niñas y niños (`scripts/who/`, `src/domain/growth.test.ts`).
- En el navegador: todas las pantallas a tamaño normal y con la letra al 200 %, sin sexo indicado, con 4 meses, todos los formularios, y los estados vacío y de error.
- En el emulador: «Cuaderno dev» compila, se instala y arranca hasta la bienvenida. Los tests de Java del widget, 6 de 6.
- El fallo del asistente: fallaba 1 de cada 7 repeticiones del test; con el arreglo, 24 de 24 bien.
- Revisión: `becario:revisor` (dos vueltas), `revisor-de-datos` y `revisor-de-diseno`. Arreglado todo lo que encontraron, incluidos dos bloqueantes que habían entrado con este repaso (la frase de paso no se podía ver con la sincronización conectada y el botón de las ayudas).

## Pendiente
- Del usuario: lo del «Del usuario» de `ESTADO.md` (publicar la estable, las curvas y la ubicación).
- Sin comprobar: el widget puesto en la pantalla de inicio (solo sus tests).
- El pago único vasco por parto múltiple: la web del Gobierno Vasco no dice si se admite pasados los tres meses. Al pasar el plazo el botón se quita; hay que preguntarlo en Zuzenean (012).

## Decisiones tomadas por el camino
- D114: las tablas de la OMS por día, generadas con `scripts/who/build_daily.py`.
- Las curvas de Orbegozo no se añaden: su fundación prohíbe reproducir las tablas sin permiso.
- Una pantalla que no puede leer lo dice (`useLiveOrFail`), no enseña el estado vacío. Regla nueva en `docs/DISENO.md`.
- La letra al 200 % en las gráficas sale de un solo sitio (`textZoom`, `src/ui/svgScale.ts`).

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| Recorrido y lectura por zonas | subagentes y construcción | Sonnet y Opus |
| Crecimiento, textos, diseño y errores | construcción | Opus |
| Revisión | `becario:revisor` (dos vueltas), `revisor-de-datos`, `revisor-de-diseno` | |
