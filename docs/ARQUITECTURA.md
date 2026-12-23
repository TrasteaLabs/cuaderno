# Arquitectura

## Visión general

```
┌──────────────────────────── App Android (APK) ────────────────────────────┐
│  Interfaz: React + TypeScript (WebView de Capacitor)                       │
│    pantallas · componentes · tokens de diseño · gráficas SVG propias       │
│  ─────────────────────────────────────────────────────────────────────    │
│  Dominio (TS puro, testeable): tipos de registro, edad, percentiles OMS,   │
│    calendario de vacunas, estado de alimentos, estadísticas de sueño,       │
│    recordatorios, álbumes, guías (contenido con fuentes)                    │
│  ─────────────────────────────────────────────────────────────────────    │
│  Almacén: registros tipados + archivos  →  capa Db  →  driver               │
│    · Android: SQLite nativo (@capacitor-community/sqlite)                   │
│    · Navegador/tests: sql.js (SQLite en WebAssembly)                        │
│  Archivos: almacenamiento privado de la app (fotos, miniaturas, PDFs)       │
│  ─────────────────────────────────────────────────────────────────────    │
│  Plugins nativos propios (Java): paquete cifrado                            │
│    (copias/traspaso por streaming), impresión a PDF, cuenta de Google       │
└────────────────────────────────────────────────────────────────────────────┘
```

No hay servidor propio, cuentas ni analítica. Los datos viven en el móvil y solo salen de él cuando lo pedís: una copia cifrada o la sincronización por vuestra carpeta de Drive, también cifrada (D39), y, si activáis el asistente en un móvil (D86), lo justo de cada pregunta hacia la API del proveedor elegido (ver «El asistente»).

**Versión web (D39)**: el mismo código, compilado con `npm run build:web` y publicado en Cloudflare (`cuaderno.trastealabs.com`, `wrangler.jsonc`, con cada estable; 022), es la app del iPhone, instalada en la pantalla de inicio. Usa sql.js e IndexedDB (como en desarrollo) y un service worker propio (`src/sw/`) para abrir sin conexión y actualizarse sola al publicar (D43). Cada cuaderno se abre en una sola pestaña (`src/store/db/notebookLock.ts`): la base de datos entera está en memoria, y dos se pisarían. Lo nativo de Android (avisos, widget, archivo, actualizador) no está en la web; el PDF de un álbum sale allí por el diálogo de impresión del navegador.

## Modelo de datos

Es un **almacén de registros tipados** sobre SQLite. Una sola tabla de registros más la tabla de archivos:

```sql
records(
  id TEXT PRIMARY KEY,          -- UUID
  type TEXT NOT NULL,           -- 'child' | 'note' | 'milestone' | 'monthly' | 'health' | 'measurement'
                                -- | 'vaccine' | 'health_fact' | 'food_try' | 'food' | 'sleep'
                                -- | 'procedure' | 'document' | 'contact' | 'album' | 'reminder'
                                -- | 'interview' | 'daily' | 'medication' | 'dose'
                                -- | 'word' (2.2.0; 'temperature' y 'tooth', de la 2.2.0, se
                                --   leen como «Registro» desde la 2.2.1, D79)
                                -- | 'question' y 'family_fact' (2.5.0, el asistente, D91)
  child_id TEXT,                -- a qué hijo pertenece (preparado para más de uno)
  parent_id TEXT,               -- p. ej. medidas, vacunas y medicinas de una visita; tomas de una medicina
  date TEXT,                    -- fecha local 'YYYY-MM-DD' que lo sitúa en la línea temporal
  time TEXT,                    -- 'HH:MM' opcional
  data TEXT NOT NULL,           -- JSON validado por el tipo (versión de esquema incluida)
  search TEXT NOT NULL,         -- texto normalizado (minúsculas, sin acentos) para buscar
  created_at, updated_at TEXT,  -- ISO
  deleted_at TEXT,              -- borrado lógico (lápida para sincronizar)
  hlc TEXT NOT NULL,            -- reloj lógico híbrido: ordena cambios entre dispositivos
  device TEXT NOT NULL          -- dispositivo que hizo el último cambio
)
files(id, mime, name, ext, size, width, height, has_thumb, taken_at, created_at, deleted_at, hlc, device)
meta(key, value)                -- ajustes locales (no se sincronizan) y versión del esquema
```

- **Por qué una tabla genérica y no una por concepto**: los conceptos van a cambiar durante años. Con una tabla genérica, añadir un tipo o un campo no exige migrar SQL, sino validar el JSON en TypeScript. La sincronización y las copias son genéricas: un registro es un registro. Además, el Diario sale de una sola consulta ordenada por fecha. Los índices `(type, date)`, `(child_id, date)` y `parent_id` cubren las consultas habituales.
- **Volumen esperado**: unos pocos miles de registros al año. SQLite con estos índices va sobrado, y la búsqueda se hace con `LIKE` sobre la columna `search`, sin depender de FTS.
- **Archivos**: son inmutables, con nombre `<id>.<ext>` más una miniatura. Un registro los referencia en `data.files`.
  - Las fotos se guardan con **calidad de archivo**: lado largo de 2560 px y JPEG de alta calidad, suficiente para imprimir un álbum a página completa.
  - Los PDF se guardan tal cual.
  - El original sigue en vuestra galería.
- **Borrado**: siempre lógico (`deleted_at`). La papelera se puede vaciar a mano, con confirmación.

## Añadir un tipo de registro

Cada tipo vive en dos sitios (C1, 2.2.0): su **descripción** pura en `src/domain/types/<tipo>.ts` (`TypeSpec`: nombre, categoría, `summarize`, `validate`, `prepare`, los tipos de sus hijos, si sale en el Diario y sus filas de «+») y su **módulo** de interfaz en `src/app/types/<tipo>/index.tsx` (`TypeModule`: icono, hoja de detalle, fila del Diario, acciones de «+» y formulario). Los dos `registry.ts` solo los reúnen. Añadir uno es, exactamente:

1. **Sus datos**, en `src/domain/types.ts`: la interfaz `XData`, el tipo en `RecordType` **al final de la unión** y su línea en `DataByType`. Sin migración SQL: la tabla es genérica.
2. **Su descripción**, `src/domain/types/<tipo>.ts`, y su línea en `TYPE_SPECS` (`src/domain/types/registry.ts`). El orden de `TYPE_SPECS` es el de sus filas dentro de cada grupo de «+». Con `childTypes` si tiene hijos; `inTimeline` si sale en el Diario; `capture` con sus filas de «+» (cada una, un `CaptureKind` nuevo en `src/domain/capture.ts`). La descripción no importa de `kinds.ts` ni de `capture.ts`, que derivan de ella (lo vigila `src/domain/layers.test.ts`).
3. **Su módulo**, `src/app/types/<tipo>/index.tsx`, y su línea en `TYPE_MODULES` (`src/app/types/registry.ts`): `view` (obligatoria; `{}` es la hoja común con el subtítulo de `summarize`; si no, `Body`, `Lead`, `kicker`, `addedOn`, `editable`, `removable` o una página propia con `Page`), `timeline` si su fila del Diario no es la común (destacada, icono relleno, lo que dice en la fila de su padre con `inParent`, o varios del mismo día en una sola fila con `day`, como las palabras), `capture` con lo que hace cada fila suya de «+» (casando por `kind`; lo comprueba `registry.test.tsx`) y `editor` si se apunta a mano. Las piezas comunes de la hoja (`Block`, `Facts`, `Text`) están en `src/app/types/view.tsx`. Un módulo no importa nada que cargue el registro (`EntryScreen`, el editor, `capture/actions`…) salvo tipos: lo vigila `src/app/types/layers.test.ts`.
4. **Su icono**, en `TYPE_ICON` de `src/ui/icons.tsx`.
5. **Si tiene pantalla propia**, su ruta en `to` (`src/domain/paths.ts`) y su pantalla en `src/app/routes.tsx`.

Nada más: `TYPE_LABEL`, `TYPE_CATEGORY`, `TIMELINE_TYPES` y `summarize` (`kinds.ts`), las filas de «+» (`capture.ts`) y sus acciones (`CAPTURE_ACTIONS`), `CHILD_TYPES` del detalle, la cuenta de registros de Hoy (`TOTAL_TYPES`) y la lista de avisos del guardado derivan de lo anterior. Lo que es de un apartado y no del tipo sigue en su sitio: una loseta de «+» (`TILE_OF_TYPE`), lo próximo de Hoy (`UPCOMING_TYPES`) o los recuerdos (`MEMORY_TYPES`). Un tipo que este móvil todavía no conoce (de una versión más nueva, por Drive) se lee como «Registro», en Otros, sin editar ni eliminar (`specOf` y `moduleOf`). Esto existe desde la 2.2.0: un móvil con una versión anterior no lo tiene y se rompe al buscar si encuentra un tipo nuevo, así que **una versión que traiga un tipo nuevo se instala en el Android el mismo día que se publica la web** (que se actualiza sola, D43), y no se apunta ese tipo en el iPhone hasta entonces (D78).

## Sincronización y copias: un único mecanismo

Todo cambio lleva un **HLC** (reloj lógico híbrido) y el id del dispositivo. Fusionar dos copias es determinista: por registro, **gana el cambio más reciente** según el HLC, y los borrados son lápidas. Que los dos editéis el mismo registro a la vez es raro en esta app. Si ocurre, se queda la última edición, con tres cuidados para no perder archivos: el formulario aplica a la lista de archivos de ahora solo lo que se añadió y se quitó en él (`saveDraft`), si aquí se había cambiado un archivo por otro, el registro que gana se queda con el nuevo (`swapsLost`, en `merge.ts`), y uno que solo se borró vuelve si el registro que gana aún lo usa (`settleDeletedFiles`).

Sobre esa fusión se construyen:

1. **Copia de seguridad cifrada**: un archivo `.cuaderno` que contiene todos los registros y archivos.
   - Se cifra con AES-256-GCM por bloques, con una clave derivada de una frase de paso familiar (PBKDF2-SHA256).
   - Se genera **por streaming** en nativo, para que años de fotos no agoten la memoria.
   - **Restaurar es fusionar**: importar una copia antigua nunca pisa datos más nuevos.
2. **Sincronización entre los dos móviles** (D39, `src/sync/`): la misma fusión, a través de una carpeta en el Google Drive de la familia.
   - `cambios/`: cada móvil sube sus cambios en paquetes cifrados y numerados que nunca se reescriben. Cada móvil recuerda hasta qué número ha aplicado de cada uno de los demás (`sync_applied`) y desde qué HLC ha enviado lo suyo (`sync_pushed_hlc`); lo que acaba de llegar no se devuelve.
   - `archivos/`: cada archivo y su miniatura, cifrados por separado. Android baja todos los originales; el iPhone, solo las miniaturas, y cada original al abrirlo (`withRemoteFiles`).
   - Cifrado: el formato de las copias, con una sal común por carpeta (`cuaderno.json`) para derivar la clave una sola vez. `cuaderno.json` lleva un texto cifrado que comprueba la frase de paso antes de leer o subir nada.
   - Transporte: la API REST de Drive v3 con el permiso `drive.file` (`googleDrive.ts`). En desarrollo, `npm run dev` sirve una nube falsa en `/__fakedrive` (carpeta `.fakedrive/`) para sincronizar el navegador con el emulador sin cuenta.
   - Cuenta: plugin `GoogleAuth` en Android (servicio de autorización de Google Play) y, en la web, el flujo implícito de OAuth por redirección, con un permiso de una hora y sin secreto (`auth.ts`, D106).
   - Liberar espacio (D40): con `sync_keep_months`, Android borra el original de lo antiguo cuando está entero en la carpeta (`encryptedSize`) y lo trae al abrirlo; `backupSource` hace que la copia completa lo lea de Drive sin guardarlo (si no falta nada en el móvil, la copia no necesita conexión).
   - Casi en tiempo real (D41): con la app a la vista, `Remote.peek` cada 10 s pregunta qué se ha creado en la carpeta desde la última vez; si no lo ha creado este móvil (`SyncResult.created`), se sincroniza.
   - Al abrir, todos los paquetes pendientes se bajan en paralelo y se aplican en una sola fusión (D65); `SyncStatus` dice si quedan cambios propios por subir (`unsent`), si se está comprobando (`checking`) y cuándo subió lo último cada otro móvil (`peers`). Hoy lo muestra junto a la fecha, con un icono fijo y una línea reservada para los avisos (`HoySync`, D112).
   - Subir y reintentar (D112): `syncOnce` sube miniaturas, luego el paquete de cambios y al final los originales, así que lo apuntado nunca espera a un vídeo; un original que falla queda pendiente sin marcar la vuelta como fallida. El otro móvil enseña la miniatura hasta que llega el original. Tras `red`, `otro` o un 5xx, o con algo por subir, `SyncService` reintenta con espera creciente (5 s, 15 s, 60 s, 5 min) mientras la app está a la vista, y al volver la conexión; los fallos que necesitan a la familia no se reintentan solos. La subida por partes (`putStream`) pregunta a Drive hasta dónde llegó una parte cortada y sigue; `put` busca el nombre antes de volver a subir para no crear duplicados, y de los archivos con el mismo nombre en `cambios/` se fusionan todos (también sin pantalla). En la web, el permiso de una hora se renueva sin avisar antes de caducar (`auth.ts`), solo con la página quieta y como mucho cada 10 min; sin servidor, así que tras horas cerrada puede pedir volver a entrar.
   - Compactar y archivos grandes (D42, D113): fotos del cuaderno `snap-<móvil>-<total>.cdc` cada 100 paquetes, con las que empieza un móvil nuevo o uno atrasado al que le faltan paquetes; lo que está dentro de las dos más completas va a la papelera de Drive, poco a poco, tras pasar la carpeta a `format: 2` y esperar una semana. Cada vuelta pide solo lo creado desde su cursor (`sync_cursor`, por `createdTime` con 10 min de solape) y repasa solo los archivos que pueden haber cambiado; las listas enteras, una vez al día, tras un fallo, al cargar una copia y al cambiar qué se guarda en el móvil (`restartCursor`); por encima de 8 MB, en Android, los archivos se suben en partes y se bajan por rangos (plugin `AppFiles` para leer trozos). Lo que entra grande del WebView (un vídeo elegido) se escribe en bytes por el canal `cuadernoBytes` del mismo plugin, no en base64 por el puente; sin canal, como siempre. Un vídeo elegido en el selector ni se copia: `PickClient` (el selector de Capacitor, que recuerda lo elegido) da su URI y `Media.transcode` lo lee donde está. Las descargas y lo que trae una copia pasan por `tmp/`.
   - Con la app cerrada (D67 y D110, solo Android): `SleepSyncJob` (JobScheduler, con conexión) lleva dos trabajos y abre `headless.html` en un WebView sin pantalla: uno tras tocar el widget o la notificación del sueño (a los 3 s) y otro periódico cada 15 min (`CATCH_UP_JOB_ID`), que la app programa si la sincronización está conectada. Es la propia app (`src/headless/main.ts` solo llama a `src/headless/run.ts`), con dos modos: `toques` (pasa los toques al cuaderno con `applyWidgetTaps` y sube lo nuevo con `pushInBackground`, en una serie aparte, `<móvil>w-<n.º>.cdc`, que no choca con la de la app) y `al-dia` (`?modo=al-dia`: además baja con `pullInBackground`, que fusiona los paquetes nuevos de los otros móviles con su propio cursor `sync_applied_bg`, y repinta el widget). Habla con Android por `HeadlessBridge` (SQLite con SQLCipher, la misma biblioteca que el plugin; token de Drive; cola del widget). Solo sube y baja registros: si hay fotos nuevas, la subida espera a la app, y las fotos y los bytes borrados los trae y quita la app al abrirse. Si a un móvil le falta un paquete (la carpeta se ha compactado, D113), deja ese móvil para la app, que carga la foto del cuaderno.
   - Puesta en marcha: [sincronizacion.md](sincronizacion.md).

## Seguridad y privacidad

- **Lo que queda en el móvil**:
  - Está en el almacenamiento privado de la app, que ninguna otra app puede leer.
  - Android lo cifra con la clave del dispositivo.
  - La app no lleva bloqueo propio: basta con el del móvil (D50).
- **Lo que sale del móvil**: siempre cifrado de extremo a extremo con vuestra frase de paso. Los paquetes de copia y de sincronización no se pueden leer sin ella.
- **Sin copia automática de Android** (`allowBackup=false`): la información médica no se sube a la nube de Google sin que lo decidáis.
- **Internet, para Google Drive, para mirar si hay versión nueva (solo Android) y, si se activa, para el asistente** (D39, D107, D87): la APK tiene el permiso por eso, y la versión web tiene una política de seguridad (`connect-src` de `web/_headers`) que solo le deja hablar con Google y con las tres API de los proveedores (`api.anthropic.com`, `api.openai.com` y `generativelanguage.googleapis.com`, exactas y sin comodines; lo vigila `src/csp.test.ts`). Sin conectar la sincronización ni activar el asistente, la app no envía nada del cuaderno: en Android solo pide a GitHub, una vez al día, la lista pública de versiones, y se apaga en Ajustes › Actualizaciones. El detalle, en [PRIVACY.md](../PRIVACY.md).
- **Lo que sale por el asistente no va cifrado con la frase de paso** (C4, D86): va por TLS al proveedor, que lo lee. Por eso es lo mínimo (la pregunta, el nombre, la edad, los hechos y lo que piden las herramientas), nunca fotos ni los números de la Ficha (D92), y solo con el asistente activado en ese móvil.
- **Recuperación**:
  - Si se pierde un móvil, el otro tiene todo.
  - Si se pierden los dos, queda la última copia cifrada.
  - **Si se pierde la frase de paso, las copias no se pueden abrir**. La app lo explica al configurarla y recomienda guardarla en un gestor de contraseñas.

## Contenido orientativo

Está en `src/content/`, versionado: en JSON (lo que genera `scripts/build-content.mjs` y las tablas de la OMS) o en TypeScript (vacunas, ayudas, trámites, alarmas y guías). Cada afirmación incluye:

- la fuente: id y URL;
- la solidez: `consenso`, `recomendacion` u `orientativo`;
- la fecha de revisión.

El contenido sin verificar **no se incluye**. La interfaz lo muestra siempre en el bloque «Guía general», visualmente distinto de los datos de ella.

Las guías de Sueño y Alimentación son **artículos** (`src/content/guides/`, D29): texto redactado en el que cada frase declara de qué punto verificado sale (`from`). De ahí salen sus fuentes numeradas, su fecha y si es orientativa. Un test comprueba que cada frase encaja con un punto y que ningún punto verificado se queda fuera. Si cambia la investigación y una frase deja de encajar, el test falla: hay que revisar la redacción. La guía de la fiebre y la referencia de los dientes que trajo la 2.2.0 salieron en la 2.2.1 (D79); su investigación sigue en `docs/investigacion/`.

Las **ideas de juego** (010, D97) siguen el mismo camino que el resto del contenido con fuente: `docs/investigacion/juego.md` y `juego.json` → `scripts/build-content.mjs` → `src/content/play.json` (generado) → `src/domain/play.ts` (`playBand`, `bandLabel`, `bandSources`). Las leen `suggest_activity` (`src/assistant/tools/activities.ts`, con `play` y `playNote`) y el bloque «Ideas para jugar» de `DevelopmentScreen`. Bloque `juego` de la revisión anual.

**Calendario de revisión** (D77): `src/content/REVISION.md` dice de cada bloque cuándo se revisó y cuándo toca (vacunas, ayudas y trámites cada enero; lo demás al año). `src/content/revision.ts` (`CONTENT_BLOCKS`) lee la fecha de cada módulo sin copiarla, y un test exige que la tabla diga lo mismo. La regla del año está en un solo sitio (`isStale`, `src/domain/stale.ts`); Ajustes › Acerca de lo resume en una línea, y `scripts/check-revision.mjs` avisa al publicar (skill `publicar`), no en cada `npm run check`.

## Interfaz

- **Pila técnica**: React 19 y TypeScript. Un enrutador propio mínimo, con pila de pantallas y botón atrás de Android. CSS con tokens (variables) y sin librería de componentes. Gráficas en SVG propias.
- **Aspecto**: Cristal, el lenguaje de la casa (D82, [DISENO.md](DISENO.md)), con Google Sans Flex en la interfaz y DM Serif Display, Newsreader y Caveat solo en sus momentos, todo desde `src/ui/tokens.css`. Las fuentes van incluidas en la app, sin peticiones a internet. Modo claro y oscuro.
- **Accesibilidad**: zonas táctiles de 48 px o más, contraste AA, `prefers-reduced-motion` y textos escalables. En Android el WebView agranda la letra del sistema sin que los `rem` de anchos y consultas de contenedor se enteren: `src/ui/textScale.ts` pone el tramo en `<html>` (`data-text`) para las reglas que dependen de ella (D69).
- **Rutas con tipos** (D69): cada ruta sale de `to` en `src/domain/paths.ts` y lleva el tipo `Path`, que solo fabrica `to`. `nav.push`, `nav.replace` y los `path` del dominio (lo próximo, el calendario, las sugerencias, los avisos) lo exigen, así que `tsc` señala cualquier cadena escrita a mano. Las pantallas están en `src/app/routes.tsx`; una ruta guardada por una versión anterior (un aviso ya programado) se comprueba con `isKnownPath` antes de abrirla.
- **Pestañas con `<Activity>`** (`src/app/Shell.tsx`): cada pestaña visitada se queda montada; las ocultas, en pausa (sin efectos ni suscripciones, con su DOM y su estado). Cada una es un `TabRoot` que guarda su scroll al ocultarse y lo repone al volver. `push` va en `startTransition` después de escribir el historial; «atrás», `replace`, el final de un gesto y el cambio de pestaña, no. `useNav()` es un objeto estable (para navegar) y `useNavState()` da la pestaña y la pila que se pintan (solo el armazón lo lee), para que navegar no repinte cada pantalla. `src/ui/clock.ts` pone al día la hora y el día de una pestaña al volver a enseñarla.
- **Volver donde se estaba** (D70, `src/app/resume.ts`): al navegar y al dejar la app (`visibilitychange`, `pagehide`, la pausa de Capacitor) se guarda en `localStorage` la pestaña y la última pantalla apilada, una clave por cuaderno (no viaja ni va en las copias). Al arrancar, `launchPlace` decide una vez: si se dejó hace menos de 2 horas, la pantalla está en `RESUMABLE` (consultas y registros, nunca formularios) y, si es un registro, sigue vivo, `ResumingRouter` la pasa al enrutador, que la monta ya apilada (sin subir) y escribe su entrada del historial en el mismo paso que la del arranque. La URL de arranque (widget, notificación) y la pestaña escrita en la dirección ganan; un aviso tocado la sustituye.
- **Suscripciones por tipo** (`useLive` en `src/app/services.tsx`): cada consulta dice qué tipos de registro escucha y solo se repite cuando cambia uno de ellos. Una sola suscripción al almacén cuenta los cambios por tipo (`ChangesContext`); al volver a enseñarse una pestaña, cada consulta solo se repite si algo suyo cambió mientras estaba oculta. Las pestañas raíz y lo que pintan nunca escuchan `'all'` (lo vigila `src/app/subscriptions.test.tsx`); solo las pantallas apiladas que cuentan todo (Ajustes, Almacenamiento, Buscar, Su archivo, Copia) y las tarjetas de la conversación (`CitedRecord`, `PhotoCard`), que viven mientras están abiertas. Hoy (`useTodayFacts`) y su pestaña leen todo de una vez, una consulta por grupo de tipos, y sus bloques solo pintan. El detalle de un registro escucha su tipo y los hijos que puede ganar, fijos por tipo de padre (`CHILD_TYPES`).
- **Piezas comunes**: una sola fila (`Row`, `HubRow`, `ThumbRow` en `src/ui/rows.tsx`) y una sola cabecera de pestaña (`TabHeader`), con el engranaje de Ajustes en Hoy y en su pestaña.
- **CSS por módulo**: los estilos base están en `src/ui/` (`tokens.css`, `base.css`, `app.css`, `rows.css`…); cada pantalla rehecha en la 2.0 lleva su CSS al lado y lo importa (`hoy/hoy.css`, `expediente/expediente.css`, `timeline/timeline.css`, `capture/capture.css`, `settings/settings.css`). Lo que aún queda en `app.css` saldrá al tocar su pantalla.
- **Lógica de pantalla en el dominio**: lo que decide qué se enseña (los bloques de Hoy, `src/domain/today.ts`; las losetas y filas de «+», `src/domain/capture.ts`; la línea de Vacunas, `vaccineSummary`) es TypeScript puro con sus tests, y la pantalla solo lo pinta.

## El asistente (D86 a D92, 2.5.0)

Tres capas; cada una solo importa de la de abajo:

1. **`src/assistant/`**, sin React ni pantallas, probado entero con Vitest y sin red:
   - `provider.ts`, la interfaz común (mensajes, herramientas, respuesta por trozos, cancelar y errores con tipo); `providers/`, un adaptador por proveedor con `fetch` directo (`anthropic.ts`, `openai.ts`, `gemini.ts`), el lector SSE común (`sse.ts`), el proveedor de mentira (`fake.ts`, solo con las herramientas de desarrollo) y `index.ts`, que da la lista que se puede elegir y carga cada adaptador con `import()` al enviar la primera pregunta. Los adaptadores se prueban con respuestas grabadas a mano (`providers/fixtures/`).
   - `models.ts` (los nombres de modelo, uno por línea), `settings.ts` (los ajustes del aparato en `meta`: `assistant_enabled`, `_provider`, `_turtle`, `_speak`, `_notice` y la clave en `assistant_key_<proveedor>`; no viajan), `key.ts` (enmascarar y quitar la clave de cualquier texto).
   - `ask.ts`, una pregunta: la alarma primero, el contexto, las vueltas de herramientas con sus topes (6 vueltas, 8 herramientas por vuelta, 6.000 caracteres por resultado, 60 s sin datos), cancelar y los errores. `context.ts`, `instructions.ts`, `origin.ts` (la marca de origen y qué se guarda como duda), `alarms.ts` y `ficha.ts` (la tarjeta local y `redactFicha`).
   - `tools/`, las herramientas de solo lectura: reciben un `ReadStore` (`list`, `get`, `listWithChildren`, `count`, `getFiles`), así que escribir no compila, y dan las cifras hechas con `src/domain/`. `writes.ts` es lo único que escribe (una duda o un hecho aceptado); lo vigila `onlyWrites.test.ts`.
2. **`src/content/alarms.ts`**: las señales de alarma, contenido con fuente (C6).
3. **`src/app/assistant/`** y sus pantallas: la tortuga (`Turtle`, `TurtlePerch`, la burbuja de `bubbleRules.ts` y el viaje de `TurtleFlyer`), la conversación (`/asistente`, que vive en `useConversation` y no se guarda), Ajustes › Asistente con su aviso (`src/app/settings/`) y Dudas (`src/app/doubts/`). `Shell` y las pantallas con tortuga solo cargan `settings.ts` y lo de la tortuga; ni proveedores ni herramientas (lo vigila `src/assistant/layers.test.ts`).

- **Los dos tipos**, `question` (Duda) y `family_fact` (Lo que sabe de vosotros), con la receta de arriba; no están en el Diario, Hoy, el calendario ni los recuerdos.
- **ChatGPT** no se ofrece en la versión de la familia mientras su API no deje leer desde la web el rechazo de una clave (sin `Access-Control-Allow-Origin` en el 401; D87). Sigue en «Cuaderno dev».

## Apuntar, la voz y el resumen para el pediatra (D93 a D95, 2.6.0)

- **Apuntar** (`src/assistant/tools/entries.ts`, `src/domain/spoken.ts`): `propose_entries` no escribe; le da al modelo solo un recuento y la app saca la propuesta por el evento `proposal`. `spoken.ts` resuelve lo dicho en filas (día y hora completos, duración, unidades, alimento del catálogo) y marca lo que no cuadra. La tarjeta es `EntryProposalCard` (con `ProposalRow` y la casilla `src/ui/Checkbox.tsx`); «Corregir» abre el formulario de siempre con la fila (`src/app/editor/handoff.ts`, `/nuevo/<tipo>?propuesta=`). Lo único que escribe sigue siendo `src/assistant/writes.ts`, ahora con tres caminos (`saveQuestion`, `acceptFact` y `commitProposal`, un `batch`; `undoCommitted` borra en lógico justo esos ids), y lo fija `onlyWrites.test.ts`.
- **La voz** (`src/native/voice.ts`, plugin `VoicePlugin.java` con `VoiceErrors.java`): un solo plugin `Voice`. **Dictar**: `createOnDeviceSpeechRecognizer` en es-ES (Android 12 o más); `recognizer()` da el del plugin en Android y uno vacío (`unsupported`) en la web; `useDictation` y `MicButton` lo pintan dentro del campo y nunca envían. **Leer**: `speaker()` da `speakerBridge` sobre `TextToSpeech` en Android (`speakAvailable`, `speak`, `stopSpeaking` y el evento `spoken`, con una voz `es` que no pida red ni falte por instalar) y `webSpeaker` sobre `speechSynthesis` con voces `es-*` locales; `SpeakButton` lo usa solo al tocar. Ambos tienen su mentira para los tests y `__demo` (`fakeRecognizer`, `fakeSpeaker`, `overrideRecognizer`, `overrideSpeaker`). `src/native/voice.ts` se carga con `import()` desde `useDictation`, `SpeakButton` y Ajustes. El audio no se escribe en ningún fichero ni se pasa a JS: solo texto.
- **El resumen** (`src/domain/pediatrician.ts`, `src/app/pediatrician/`, `src/assistant/tools/pediatrician.ts`): `buildSummary` y `summaryText` calculan todo con `src/domain/`; `PediatricianScreen` (con `PeriodSheet`, `SummarySection`, `ShowCover` y `ShareDialog`) no usa red. `src/assistant/draftSummary.ts` (solo con el asistente activado, cargado con `import()`) redacta el párrafo a partir de ese texto, sin herramientas, con el tope hondo, y `checkNumbers` lo rechaza si trae una cifra que no está (con su unidad). `src/native/screen.ts` y `ScreenPlugin.java` mantienen la pantalla encendida en «Enseñar».
- **Ajustes del aparato nuevos** (en `meta`, no viajan): `assistant_speak` (`'0'` apaga la lectura; sin clave está encendida si hay voz).

## Borradores para los recuerdos (D96, 2.7.0)

Tres capas, como el pediatra, sin tipos de registro, campos, migraciones ni tokens nuevos; nada se escribe en el cuaderno hasta el «Guardar» de siempre.

- **La app calcula** (`src/domain/memoryDraft.ts`, puro): `captionFacts`/`captionText` (lo escrito en una nota o un hito: el nombre de pila de ella, fecha, edad de ese día con `formatAge`, tipo, título, texto, «con quién», lugar solo si está escrito y los pies de las otras fotos; nunca ids, ficheros, `geo` ni la foto; `null` si no hay nada que contar) y `monthFacts`/`monthText`/`monthChips` (el mes de vida con `buildSummary` para medidas, vacunas y alimentos, así que cada cifra es la de su pantalla; sin lo `private`, las cartas, la salud que no sean vacunas, el sueño, lo borrado ni el texto de la propia foto del mes).
- **El modelo redacta** (`src/assistant/draftSummary.ts`): `runDraft(system, text, deps, opts)` es el cuerpo común (un solo mensaje, sin herramientas, `MAX_OUTPUT_TOKENS.deep`, el corte es corte, `checkNumbers`); `draftSummary`, `draftCaption` (`CAPTION_INSTRUCTIONS`, con `single: true`) y `draftMonth` (`MONTH_INSTRUCTIONS`) lo usan. `leaksReasoning` rechaza con `{ ok: false, rejected: '', reason: 'reasoning' }` un texto en inglés o, en un pie, con más de una frase (H12, desliz 1). Se carga con `import()` desde `src/app/assistant/useDraftRun.ts`, que los formularios no arrastran (`layers.test.ts`).
- **La pantalla**: `useDraftRun` (estado: reposo, pensando, propuesta, rechazada, sin conexión, cortada, fallo), `AiMark` y `DraftProblem` (compartidos con `DraftBlock` del pediatra) y `src/app/memories/MemoryDraft.tsx` (botón, bloque, «Usar», «Otra vez», «Descartar», el diálogo de sustituir), montado por `CaptionsField` en la nota y el hito y por el formulario de la foto del mes. La marca vive en el formulario, no en `draft.data`. La tortuga tiene la pantalla `'recuerdo'` (sin ruta) y solo se apoya en el bloque abierto. `window.__demo.memoryDraft({ where, state })` pinta cualquier estado en el cuaderno de prueba (solo en desarrollo y en `perf`).
- **El proveedor de mentira** (`providers/fake.ts`: `CAPTION_SCRIPTS`, `MONTH_SCRIPTS`) lleva un guion por desliz de H12; la batería con el modelo real y su resultado eran del encargo 007 (retirados del repo en el 021).

## Recuerdos (D32)

- **Lógica pura** en `src/domain/memories.ts` (meses, capítulos, «Tal día como hoy», cartas cerradas) y `src/domain/album.ts` (las páginas de los álbumes, D34), con sus tests; pantallas en `src/app/memories/` y `src/app/albums/`.
- **Vídeo y audio**: el audio se guarda tal cual, escrito por trozos (`FileStore.writeBlob`). El vídeo, de 60 s como mucho, se convierte en Android a 1080p y solo el fragmento elegido (D36); en la web, o si el móvil no puede convertirlo y no se había elegido fragmento, se guarda tal cual. El vídeo lleva su fotograma como miniatura; la duración se lee del archivo al mostrarlo (sin columna nueva en `files`).
- **Plugins propios** (Java, `android/app/src/main/java/com/trastealabs/cuaderno/`):
  - `Printer`: escribe la propia página en un PDF, sin diálogo y con su tamaño de página (`savePdf`). Los álbumes se maquetan con CSS de impresión (`.album-print`, 21 × 21 cm, D34).
  - `Archive`: ZIP cifrado con AES-256 (formato WinZip AE-2, ZIP64) escrito por trozos desde la carpeta de la app (`AesZipWriter`).
- **Permisos**: micrófono, cámara y ubicación (dónde se hacen los recuerdos, D35), pedidos al usarlos (el micrófono también para dictar, D94; leer en voz alta no pide ninguno). Internet, para Drive (D39), el asistente si se activa (D87) y las versiones nuevas (D107), que además necesitan el permiso de instalar paquetes. La lista completa, en [PRIVACY.md](../PRIVACY.md).

## Pruebas

1. **Tests automáticos (Vitest)**: dominio (edad, percentiles, estadísticas), almacén (migraciones, fusión, HLC) y formato de paquete.
2. **Tests de interfaz** (desde la 2.0.0): Vitest con jsdom y Testing Library. `vite.config.ts` deja el entorno en `node`; cada `*.test.tsx` empieza con `// @vitest-environment jsdom`. `src/test/render.tsx` monta una pantalla como en la app: `testServices({ ageDays, born, demo })` crea un cuaderno en memoria (sql.js) con su niña, y `renderScreen(ui, ctx)` la monta con todos sus proveedores y devuelve `nav()` (el hash). Se afirma sobre texto y roles, nunca sobre clases; la fecha se fija con `vi.setSystemTime` antes de `testServices`. Como no hay `globals`, `src/test/setup.ts` limpia entre tests (Testing Library, relojes, `localStorage` y el hash). Los flujos de la pila (hoja, atrás, pestañas) están en `src/app/Shell.test.tsx`, y el guardia de suscripciones en `src/app/subscriptions.test.tsx`. Los **dorados** de `src/app/types/golden/` (2.2.0) guardan lo que sale de cada tipo sobre el cuaderno de ejemplo (resúmenes, borradores, `validate`, la ida y vuelta del guardado, los campos de cada formulario, la hoja de detalle, las filas del Diario y las acciones de «+»): un cambio en un tipo que altere un texto los pone en rojo, y si el cambio es a propósito se reescriben y el diff dice qué cambió. `src/domain/layers.test.ts` y `src/app/types/layers.test.ts` vigilan que el dominio no importe de `app` ni de `ui` y que ningún módulo de tipo cargue el registro (un ciclo rompería el arranque).
3. **Sobras** (023): `npm run check:sobras` pasa [knip](https://knip.dev) con `knip.json` y falla si aparece un fichero, una exportación, un tipo o una dependencia que nadie usa. Sus entradas son las páginas (`index.html`, `headless.html`), el service worker, los scripts y los hooks; los tests cuentan como uso. `crypto.ts` y `migrate.ts` quedan fuera (formato de los datos). Lo que solo se usa dentro de su fichero no se exporta; una función que solo usa su test sale con su test, salvo que guarde una regla (privacidad, contenido, versión).
4. **Verificación en el navegador** con el panel del navegador (sql.js), para iterar en la interfaz. `__seed(días, { reset, noSleep })` vacía y siembra el cuaderno de prueba a la edad que se quiera (solo el de prueba y solo en el navegador de desarrollo).
5. **En el emulador y, al final, en el móvil de pruebas por depuración inalámbrica** (D81, skill `pruebas-en-movil`): lo nativo (SQLite, archivos, cámara, widget, plugins) con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`, la de depuración, que convive con la publicada) en cada encargo que lo toque. Lo publicado llega por el actualizador (D107).

## Estructura del código

```
src/
  app/        arranque, enrutador, armazón (pestañas), pantallas
    hoy/        Hoy por bloques (useTodayFacts y un archivo por bloque)
    expediente/ su pestaña, su expediente (cabecera y secciones)
    capture/    la hoja «+» y su tabla de acciones (que reúne las de los módulos)
    types/      un módulo por tipo de registro (icono, hoja, fila del Diario, «+», formulario)
    screens/    Diario, Recuerdos, el detalle de un registro y otras pantallas
    assistant/  la tortuga, su burbuja y su viaje, y la conversación
    …           una carpeta por apartado (health, growth, food, sleep, memories, papers, settings, doubts…)
  ui/         componentes y estilos base (tokens, filas, cabecera de pestaña)
  test/       arnés de los tests de interfaz (render.tsx, setup.ts)
  assistant/  el asistente sin pantallas: proveedores, ajustes, herramientas y una pregunta (D87, D88)
  store/      db (drivers), registros, archivos, HLC, fusión
  domain/     lógica por concepto (edad, crecimiento, vacunas, alimentos, sueño...)
  content/    contenido con fuentes (JSON y TypeScript)
  native/     puentes a los plugins propios
android/      proyecto Android (Capacitor) + plugins Java propios
docs/         producto, arquitectura, decisiones, encargos, investigación
```
