# Decisiones · Producto

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D1. App Android con Capacitor + React + TypeScript · Tomada

**Alternativas**: Kotlin con Jetpack Compose (nativo puro), Flutter, PWA.

**Por qué**:

- **Ritmo de iteración del diseño**: la interfaz se itera en el navegador con recarga instantánea y se valida en el emulador.
- **Álbumes**: HTML y CSS son la mejor herramienta para maquetar páginas de libro e imprimirlas a PDF.
- **Entorno probado**: en este equipo ya funciona la cadena completa (JDK 21, SDK 36, firma de APK y emulador).
- **Plugins propios**: lo que necesita ser nativo (biometría, cifrado por streaming, impresión, red local) se hace con plugins Java pequeños y propios.

**Coste asumido**: un WebView exige cuidar los detalles táctiles (transiciones, botón atrás, teclado). Lo compensamos con CSS cuidado y pruebas en el móvil.

**Descartadas**:

- **PWA**: no da acceso fiable a biometría ni a archivos grandes, el navegador puede vaciar el almacenamiento y no hay APK.
- **Flutter**: no está instalado y no aporta ventajas claras aquí.
- **Kotlin**: es la mejor opción nativa, pero haría mucho más lento el trabajo de diseño, que es la parte crítica de esta app.

---

## D2. Local primero, sin servidor ni cuentas · Tomada (matizada por D39 y D86)

> **13/11/2026**: si la familia activa el asistente en un móvil (D86, D87), lo que se pregunta y lo justo del cuaderno para responder va por TLS a la API del proveedor elegido, que lo lee. Sigue sin haber servidor propio, y con el asistente apagado (de fábrica) nada cambia.

> **17/10/2026**: la sincronización (D39) usa vuestra cuenta de Google como almacén cifrado. No hay servidor propio ni cuentas de la app, y sin conectarla la app sigue sin hablar con nadie.

Los datos viven en el móvil y la app funciona siempre sin conexión. No hay backend que mantener ni que pagar, ningún tercero guarda información médica ni fotos de la niña, y la app no depende de que un servicio siga existiendo dentro de 10 años.

---

## D11. Preparada para varios hijos en datos, no en interfaz · Tomada · Sustituida en parte por D103

Cada registro lleva `child_id`. La interfaz se centra en una hija, y añadir un segundo perfil más adelante no requiere migrar datos.

---

## D13. Probar antes del parto: un «cuaderno de prueba» separado · Tomada (09/10/2026)

- **Qué**:
  - En Ajustes, «Abrir el cuaderno de prueba». Abre una base de datos y una carpeta de fotos **distintas** a las del cuaderno real.
  - Trae una bebé ficticia ya nacida, con algunos meses de datos de ejemplo, para poder probar curvas, sueño, alimentación, vacunas y avisos.
  - Mientras está abierto, una franja fija avisa de «Cuaderno de prueba» y deja volver al real con un toque.
- **Por qué no las otras opciones**:
  - Marcar registros como «de prueba» dentro del cuaderno real los mezclaría con los reales y obligaría a limpiarlos con cuidado.
  - Quitar las restricciones de antes del nacimiento enseñaría curvas sin sentido.
- **Cómo protege los datos reales**:
  - Las copias de seguridad nunca incluyen el cuaderno de prueba y la sincronización no lo verá.
  - Pasar a uso definitivo es simplemente volver al cuaderno real: no hay que borrar ni migrar nada.
  - El de prueba se puede vaciar y volver a empezar, siempre con confirmación explícita.

---

## D44. La niña en cinco entradas, Salud como centro, calendario y citas cortas · Tomada (17/10/2026) · Cambiada en parte por D69

- **Contexto**: tras unos días de uso real, la familia ve demasiadas entradas en la pestaña de la niña, y Salud era solo un histórico de consultas (lo mismo que el Diario). Pide además un calendario, formularios más fáciles al apuntar una cita, y quitar los favoritos y los «Otros detalles» del hito.
- **La pestaña de la niña** (`EllaScreen`): Ficha, Salud, Alimentación, Sueño y Papeles, y Ajustes aparte. Salud dice la próxima cita o, si no hay, las vacunas que tocan.
- **Salud** (`HealthScreen`) es ahora el centro de su salud:
  - arriba, **Próximas citas** como agenda (todas, no solo los 60 días de Hoy) y «Apuntar una cita»;
  - Vacunas, Crecimiento y Médicos y centros, en una lista agrupada, cada uno con su línea de estado;
  - alergias y condiciones, si las hay;
  - las **3 últimas consultas** y «Ver todas», que abre el historial completo (`/salud/consultas`).
  - **Por qué Crecimiento dentro**: se mide en las revisiones y el pediatra lo mira como parte de su salud. Alimentación y Sueño siguen fuera porque son del día a día y tienen sus guías.
- **Cita frente a consulta** (`isAppointment` en `src/domain/calendar.ts`): un registro de salud para otro día, o para hoy a una hora que aún no ha llegado, es una cita. Una sin hora, apuntada antes de su día, lo sigue siendo ese día entero (`isComing`); apuntada el mismo día, es una consulta.
  - El formulario de una cita pide solo: qué cita es (revisión, consulta, prueba u otro), para qué, día y hora, con quién o dónde, y notas («qué preguntar, qué llevar»). Una línea explica que saldrá en Hoy y en el calendario.
  - Cuando el día llega (o se cambia la fecha a una pasada), el mismo formulario muestra lo de una consulta. Medidas, vacunas puestas y diagnóstico y tratamiento van **plegados**, con un resumen de lo escrito. En una revisión, las medidas salen abiertas. Notas e informes, siempre a la vista.
  - Tipos: los cuatro habituales a la vista y «Más…» para prueba, medicación, ingreso y otro.
  - «Médico o centro»: los guardados con un toque; «Otro sitio» abre el campo de texto. Sin ninguno guardado, el campo va directo.
  - Los enlaces de «Apuntar una cita» llevan `cita=1`: una cita para hoy aún sin hora ya es cita.
- **Otros formularios**, con el mismo criterio (lo raro, plegado):
  - vacuna suelta: lote y foto de la cartilla;
  - alergia o condición: reacción e informes;
  - documento: las fechas;
  - médico o centro: dónde atiende, dirección, email y notas.
- **Calendario** (`CalendarScreen`, `/calendario`):
  - se abre desde el Diario (icono junto al buscador) y desde «Lo próximo» en Hoy;
  - el mes en cuadrícula de lunes a domingo, con flechas o deslizando. Hoy en melocotón; el día elegido, relleno de acento;
  - **un punto por tipo de cosa** (como mucho tres), con el color de su categoría. Relleno, lo que ya pasó; solo el contorno, lo previsto. El sueño no lleva punto: estaría en todos los días;
  - lo previsto sale solo (`plannedItems`): vacunas del calendario sin registrar, cumplemeses hasta los 3 años y cumpleaños después, y plazos de trámites abiertos. Antes de nacer, la fecha prevista;
  - debajo, el día elegido: lo previsto, lo apuntado (como en el Diario) y «Apuntar una cita este día».
- **Sin favoritos**: fuera el botón «Marcar como favorito» del formulario y de cada recuerdo, el filtro «Favoritos» de Momentos y «Solo favoritas» al elegir fotos de un álbum. El destacado de Recuerdos ya no es «Vuestro último favorito», sino lo último guardado. **Los datos no se tocan**: los recuerdos ya marcados conservan la marca, que solo sigue dando preferencia a esa foto al montar un álbum.
- **Hito sin «Otros detalles»**: lo ya escrito se conserva y se sigue viendo en el hito.

## D70. Volver donde se estaba al abrir la app · Tomada (25/10/2026)

- **Contexto**: la propuesta de la 2.0 (documento 01 §6, 03 §3, N4; retirada del repo en el 021) y la tarea 3 del plan de la 2.2.0 (retirado del repo en el 021): con Android cerrando la app en segundo plano, volver a ella era empezar siempre en Hoy.
- **Qué se restaura**: la pestaña y, encima, **la última pantalla apilada** (una, no la pila entera), si se dejó la app hace **menos de 2 horas**. Las 2 horas cuentan **desde que se dejó** (al ocultarse, `pagehide` y la pausa de Android), no desde la última navegación; tras una noche, Hoy. Volver del fondo sin que la app se cerrara no cambia nada: ya estaba ahí.
- **Solo pantallas de consulta y un registro** (`RESUMABLE` en `src/app/resume.ts`): nunca un formulario (`/nuevo`, `/editar`), la cámara, la foto del día, el cuaderno de prueba, la copia ni la sincronización. Una pantalla nueva no se restaura hasta que se añade a la lista. Un registro, solo si sigue vivo: borrado en el otro móvil, la pestaña sin pila.
- **Una vez por arranque**: cambiar de cuaderno o rehacer el de prueba empieza en Hoy, como antes. Se guarda en este móvil, una clave por cuaderno; no viaja al otro ni va en las copias.
- **Lo que llega de fuera gana**: el widget o la notificación del sueño (la URL de arranque) y, en la web, una pestaña escrita en la dirección. Un aviso tocado con la app recién abierta **sustituye** a la pantalla restaurada, para que un «atrás» lleve a la pestaña.
- **La restaurada ya estaba ahí**: aparece sin subir ni oscurecer el fondo, y un «atrás» la cierra (está en el historial a profundidad 1, escrita en el mismo paso que el arranque).
- **Las lápidas ya no se abren como vivas**: la hoja de un registro borrado (aquí o en el otro móvil) dice «Este registro ya no existe», sin «Editar» ni «Eliminar», y su formulario de editar, lo mismo; antes se abría con sus botones, «Deshacer» lo resucitaba y guardar lo editado lo perdía.

## D102. Niña, niño o sin decirlo · Tomada (29/11/2026)

- **Contexto**: Cuaderno se escribió para una niña: textos en femenino, curvas de la OMS solo de niñas y el alta guardaba `sex: 'f'` siempre. El encargo 016 abre la app a cualquier familia.
- **Qué se decide**: el alta pregunta «¿Es niña o niño?» (Niña, Niño, «Preferimos no decirlo» o, antes de nacer, «Aún no lo sabemos») y la Ficha lo cambia; `null` es «sin decirlo». Los textos se escriben en neutro y, donde no se puede, pasan por la única ayuda de género (`src/domain/gender.ts`: `o/a` y `{niña|niño|neutro}`), que se resuelve al leer. Crecimiento usa la tabla de la OMS de su sexo; sin sexo enseña las medidas sin percentiles ni bandas, con un enlace a la Ficha, y no se inventa una curva mixta. Un test cazador (`src/textosGenero.test.ts`) para cualquier femenino fijo nuevo.
- **Datos**: no hay migración (`ChildData.sex` ya admitía `'m'` y `null`). Los cuadernos existentes conservan su `'f'`. Lo guardado no se reescribe: un hito apuntado sin sexo guarda su título tal como se vio. Los álbumes «Mayo en …» (con el nombre de la ciudad) guardados se conservan y se abren; solo se dejan de proponer.
- **Dónde está el detalle**: el encargo 016 (su carpeta no está en el repo público).

## D103. Varios hijos en un cuaderno · Tomada (30/11/2026)

- **Contexto**: Cuaderno tenía un solo `child` y todo cogía «el primero». El encargo 017 deja añadir otro hijo (también sin nacer, y gemelos) y cambiar de uno a otro.
- **Qué se decide**: cada móvil recuerda qué niño tiene abierto en una clave local de `meta` (`active_child`), que no viaja: un móvil no le cambia el niño al otro. Si falta o apunta a uno que no está, se abre el primero creado. Los hermanos se ordenan por fecha de alta y, a igualdad, por id (`byCreation`), el mismo orden en todos los móviles aunque dos hayan añadido un hijo a la vez. Al cambiar de niño la app se monta de nuevo sobre él (nada en memoria del anterior). Es de cada niño todo lo que lleva su `childId`, también el archivo, los documentos, las dudas, los trámites y las ayudas; es de la casa lo que la familia comparte: contactos, `family_fact` del asistente, el catálogo de alimentos y los ajustes globales. Los ajustes de un niño en `meta` y `localStorage` llevan su id en la clave; el primero lee la clave vieja mientras no tenga la suya y la vieja no se borra. Los avisos de cada niño van en su tramo de ids (el primero, los de siempre; cada hermano, +10 000), con su nombre delante cuando hay hermanos; tocar el de otro abre a ese niño. El widget del sueño enseña al niño abierto y su foto lleva el id: cada toque va al niño que se veía al tocarlo. El asistente trabaja sobre el niño abierto y solo sabe el nombre de sus hermanos. Como mucho, 8 hijos.
- **Datos**: sin migración ni registros nuevos; nada se reescribe ni se borra. Un cuaderno de un solo hijo se ve y avisa exactamente como antes; solo aparece «Añadir otro hijo».
- **Dónde está el detalle**: el encargo 017 (su carpeta no está en el repo público).
