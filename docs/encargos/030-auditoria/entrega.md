# 030 · Entrega

22/12/2026 · en `main` · vuelta atrás: etiqueta `antes-030` · beta: 2.23.1

## Qué hace ahora
No hay nada nuevo que aprender: es la misma app con unos 60 fallos menos. Cada uno se reprodujo con el código de verdad antes de tocarlo. Los que más pesan:

**Medicinas y avisos**
- Al corregir la hora de una medicina ya empezada, la app podía volver a pedir una toma ya dada.
- «Dada» en la notificación apuntaba otra vez la toma si la otra persona ya la había dado. Ahora no apunta nada y dice quién la dio y a qué hora.
- La última toma del tratamiento desaparecía a medianoche aunque faltara por dar.
- Abrir el cuaderno de prueba borraba los avisos de las medicinas y las citas de verdad.
- Una cita sin hora no avisaba si ese día se abría antes la app, y una vacuna con fecha futura contaba como puesta.

**Datos y sincronización**
- Si en un móvil se recortaba una foto o se aligeraba un vídeo mientras en el otro, sin conexión, se editaba ese registro, la foto podía perderse. Ahora se quedan la edición y la foto nueva.
- Guardar un formulario abierto podía pisar los archivos que el otro móvil acababa de cambiar.
- Una copia traída mientras se sincronizaba, o cortada a mitad, podía no llegar al otro móvil.
- En la web, con el cuaderno abierto en dos pestañas, la última en guardar borraba lo de la otra. Ahora solo se abre en una.

**Recuerdos**
- La cámara perdía la foto recién hecha si se volvía al formulario, y pasar un momento a hito perdía parte de lo escrito.
- Una carta para el futuro se podía leer antes de su fecha desde otras pantallas.
- El título y los pies de un álbum no se guardaban al salir con el gesto de atrás.

**Asistente**
- Frases como «ha dejado de respirar», «se ha puesto azul» o «37 y medio» no sacaban el aviso de alarma, y «a las 16:40» o «percentil 40» lo sacaban sin motivo.
- Un número de documento escrito en una nota podía salir hacia el proveedor. Ahora se tapa, también en los textos que redacta de fotos, meses y el resumen para el pediatra.
- «Apuntar» podía proponer dos veces lo mismo o leer mal una hora.

**Sueño y navegación**
- Con la app cerrada, el widget podía seguir contando la noche que se había dejado abierta en vez de empezar la siesta.
- Tras «Seguir editando», el siguiente atrás cerraba el formulario y se perdía lo escrito sin preguntar.
- «Su voz» se guardaba sin la grabación si se tocaba «Guardar» antes de «Parar».

## Cómo verlo
En el uso normal. Lo único nuevo a la vista es la pantalla «Abierto en otra pestaña» de la web y el aviso «Esa toma ya está apuntada».

## Comprobado
- `check`: `Tests 3315 passed` · `Decisiones: 115 en 11 archivos, todas en el índice.`
- Los tests nuevos se pasaron contra la 2.23.0 sin arreglar: 155 fallan, repartidos en los 50 ficheros tocados. Los de la revisión final, contra los arreglos de antes de la revisión: también fallan.
- Tests de Java del widget, en verde.
- En el navegador: las pantallas del cuaderno de prueba que se abren solas (60), sin errores ni textos rotos, y el cuaderno en dos pestañas con los bloqueos de verdad.
- Revisión: `becario:revisor` y `revisor-de-datos`. Encontraron diez fallos, algunos en los propios arreglos (el más serio, que cambiar la hora de una vitamina diaria no servía), y están arreglados con su prueba.
- Sin comprobar en un Android: los avisos y el atrás del sistema están probados con el plugin simulado.

## Pendiente
- Del usuario: publicar la estable (`ESTADO.md`).
- Límites conocidos, en `ESTADO.md` («Del 030»).

## Decisiones tomadas por el camino
- Lo que no se pudo reproducir se descartó, sin tocar nada.
- En una medicina de varias tomas al día, corregir la hora nunca adelanta la siguiente a menos de un intervalo de la última. En las de una vez al día manda la hora nueva (D55).
- Si en un móvil se cambia un archivo y en el otro se edita el registro, se queda el archivo nuevo con el texto editado (D36).

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| Búsqueda por zonas y arreglos | construcción y agentes | Opus |
| Revisión | `becario:revisor`, `revisor-de-datos` | |
