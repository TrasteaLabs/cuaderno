# Cuaderno: instrucciones para Claude

Cuaderno es el cuaderno de un bebé: reúne su expediente, su seguimiento y sus recuerdos. Es una app de Android (y su versión web) de Trastea Labs, abierta (GPL-3.0) y para cualquier familia de España. No es un producto comercial: sin cuentas, sin anuncios y sin servidores. Español en la interfaz, la documentación y los commits; código e identificadores en inglés.

Se lleva con **Becario** (D80): lo nuevo o grande empieza con `/becario:encargo`, que lanza quien mantiene la app; lo pequeño (un texto, un color, una línea) se pide y se hace directamente, con el `check`.

Lo que es solo de la casa de quien la mantiene (quién la usa, en qué móviles, la web de la familia, el repo privado) va en `CLAUDE.local.md`, que no entra en git.

## Quién la usa
- Familias con un bebé en España: el calendario de vacunas y las ayudas son los de su comunidad (D104, D105); la app no da por hecho si es niña o niño (D102) y admite varios hijos (D103).
- En Android, la APK de las releases de GitHub, que se actualiza desde Ajustes › Actualizaciones (D107). En el iPhone, la versión web. Dos móviles de una misma familia se sincronizan por una carpeta cifrada en su Google Drive (D39).

## Comandos
- **`npm run check`** lo pasa todo (unos 75 s): `check:eol` (falla si el código tiene CRLF), `typecheck`, `lint` (resumido; el detalle, con `npx eslint .`), `check:sobras` (knip: ficheros, exportaciones y dependencias que nadie usa, con `knip.json`; tope cero), `check:tokens`, `check:textos`, `npm test` (Vitest), `test:hooks` y `check:decisiones`. Tiene que pasar antes de dar nada por hecho. En GitHub lo pasa `.github/workflows/check.yml` en cada push, con los tests de Java.
- `npm run dev` arranca la web en el puerto 5174, con sql.js en el navegador. En desarrollo existen `window.__seed()`, `window.__services` y `window.__nav` (`__nav.push('/vacunas')`), la nube falsa de Drive (`/__fakedrive`) y el GitHub falso del actualizador (`/__fakegithub`). En el navegador se prefieren las comprobaciones en texto (`get_page_text` y JS) a las capturas.
- Entorno: Node 24, JDK 21, SDK de Android en `%LOCALAPPDATA%\Android\Sdk`. Los tests van con la hora de España (`vite.config.ts`), en cualquier máquina.
- Android: durante la construcción se prueba en el emulador (siempre `adb -s emulator-<puerto>`) con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`). El móvil de pruebas, solo para una pasada corta al final si el encargo depende de lo que el emulador no ve (rendimiento, widget, ColorOS, TalkBack, cámara): skill `pruebas-en-movil`, y antes `sh scripts/adb-keepalive.sh` en segundo plano. En ese móvil conviven la app de la familia (`com.trastealabs.cuaderno`, con datos reales) y «Cuaderno dev».
- Herramientas de prueba (solo en desarrollo y en la compilación `perf`, nunca en la publicada): `window.__demo` pinta cualquier estado en el cuaderno de prueba (`theme`, `state('cargando')`, `empty(true)`, `sleep('dormida')`, `region('galicia')`, `region('pais-vasco', 'bizkaia')`, `update('hay-nueva')`, `sync('sin-conexion')` (estados de la sincronización en Hoy, 026), `sleepProfile('dos-meses')` (dos semanas de sueño inventado de un niño tipo, D111), `open('15')`, `screens()`; la lista de pantallas, en `docs/pantallas.md`). La compilación `perf` es «Cuaderno dev» como la publicada (release, no depurable, con CDP): `npm run build:perf`, `npx cap sync android` y `./gradlew assemblePerf`. Con ella, `node scripts/capturas.mjs --tema claro --salida entregas/capturas/<carpeta> --solo 1,4,15`, `python -I scripts/hoja.py <carpeta> <hoja.png>` y `node scripts/fotogramas.mjs Hoy` (% de fotogramas lentos al desplazar).
- PDF de un álbum sin el móvil: con `npm run dev` en marcha y `npm install --no-save playwright-core`, `node scripts/album-pdf.mjs "Su primer año" salida.pdf`; después, `python -I scripts/pdf_check.py salida.pdf hoja.png`.
- ESLint: cada `eslint-disable` lleva su porqué tras `--`; los avisos de `react-hooks/refs` y `set-state-in-effect` tienen un tope en `scripts/lint.mjs` que solo puede bajar.

## Para saber más
- [ESTADO.md](ESTADO.md): dónde está el proyecto. Léelo al empezar.
- [docs/PRODUCTO.md](docs/PRODUCTO.md), [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) y [docs/DECISIONES.md](docs/DECISIONES.md): qué es, cómo está hecha y por qué.
- [docs/DISENO.md](docs/DISENO.md): la guía de diseño, **Cristal** (D82). Obligatoria para cualquier pantalla que se toque. [DESIGN.md](DESIGN.md) y [PRODUCT.md](PRODUCT.md) son sus resúmenes para la construcción y las auditorías; si chocan con `docs/`, manda `docs/`. [docs/pantallas.md](docs/pantallas.md), la lista de pantallas con su número de `__demo`.
- Encargos: en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`), la carpeta de trabajo de Becario. Desde el repo público (022) son públicos: hablan de «quien mantiene la app» y de «la familia», sin nombres ni nada de casa, y el cazador (`src/casaFuera.test.ts`) los mira.
- Las reglas de cada parte del código están en `.claude/rules/` y se cargan solas al tocar sus archivos: datos sagrados, contenido médico, diseño, asistente y Android nativo. Donde hablen de «paquetes» o «puertas», léase bloques del plan y la entrega.

## No se toca (solo lo cambia quien mantiene la app)
- **Producto.** Cuaderno es el cuaderno de un bebé para su familia. Lo que no está aquí, en `docs/PRODUCTO.md` ni en un plan aprobado no se construye: se propone en `ESTADO.md`.
- **Android y web.** Toda versión sale para las dos: la APK en las releases de GitHub y la web.
- **Los datos de la familia son sagrados**: borrado lógico siempre para los registros (los bytes de un archivo quitado o sustituido sí se borran en el momento, D36); migraciones solo añadiendo al final; restaurar una copia es fusionar, nunca reemplazar. El hook `guard-sagrado` lo vigila: si te frena, no lo rodees, pregunta.
- **La app de la familia** (`com.trastealabs.cuaderno`, con los datos reales) nunca se desinstala, se para ni se vacía; no se cierran a la fuerza otras apps del móvil.
- **Privacidad**: sin analítica ni servidores. Nada sale del móvil sin que lo pidan, y lo que sale va cifrado. Dos excepciones, contadas en `PRIVACY.md`: el asistente de IA (D86), apagado hasta que la familia lo activa con su propia clave, que en cada consulta envía al proveedor solo lo que esa pregunta necesita; y el actualizador (D107), que una vez al día pregunta a GitHub por versiones nuevas sin enviar nada del cuaderno, y se apaga en Ajustes.
- **Datos reales fuera del repo**: no se copian a tests, documentación ni commits; a los tests van datos inventados (`window.__seed()`). El test `src/casaFuera.test.ts` falla si entra algo de casa (nombres, correos, rutas del PC).
- **Contenido médico**: en `src/content/`, con fuente, solidez y fecha de revisión. Lo «NO VERIFICADO» no entra. Ni la app ni el asistente valoran ni diagnostican (D89): comparan con referencias publicadas y citan; lo que no sale del cuaderno o de las guías va marcado «Respuesta de IA, sin revisar». Las señales de alarma son reglas fijas, no criterio del modelo.
- **La clave de firma** (`~/.cuaderno/cuaderno-release.jks`) y sus contraseñas (`~/.gradle/gradle.properties`, `CUADERNO_*`) nunca entran en el repo ni se leen o copian desde Claude; a GitHub las sube quien mantiene la app con `tools/subir-secretos.ps1`. Su huella, pública, está en `firma.sha256`. **Si se pierde la clave, no se pueden instalar actualizaciones encima** sin desinstalar y perder los datos que no estén en una copia.
- **Versión**: la nueva siempre es mayor que la última estable publicada (`versionCode = major·10000 + minor·100 + patch`).
- **Diseño**: todo lo visual sale de los tokens de `src/ui/tokens.css` (`npm run check:tokens` cuenta lo escrito a mano, con un tope que solo baja). La guía es Cristal; lo que se toque, en Cristal. Nunca skills que generen un look ajeno: de Impeccable, solo auditar (`audit`, `critique`, el detector), nunca `craft`, `bolder` ni `overdrive`.

## Trampas
- Para deshacer un cambio temporal (una medida, una prueba), revierte solo esas líneas con Edit; nunca `git checkout <fichero>`, que se lleva también los cambios sin confirmar.
- Mira cada captura del móvil antes de guardarla en el repo: puede colarse una notificación personal. Las capturas públicas se hacen con datos de demo.
- En un rediseño visual, lo primero son herramientas de demo en «Cuaderno dev» (pintar cualquier estado con datos inventados).
- Si un test pasa solo y falla en el `check` por tiempo, es carga del PC: dale margen en su `describe` (`{ timeout: … }`), no lo quites. No se pasa el `check` con `npm run dev` y su pestaña abiertos, ni dos `check` a la vez (ni el de una sesión con los revisores de otra); con otra sesión trabajando, `VITEST_MAX_WORKERS=4`.
- Un test de interfaz que espera a que algo se escriba en el almacén (apuntar, «Corregir», la tortuga que vuelve a estar quieta) nace con `waitFor` con `timeout: 5000` y espera a un estado final visible.
- Un test que compara una fecha escrita a mano con «ahora» (o usa «hoy»/«ayer») nace con el reloj fijo: `vi.useFakeTimers({ toFake: ['Date'] })` y `vi.setSystemTime`.
- Un test que dice «ningún texto lleva X» nace con la expresión completa y con una prueba de que caza lo que promete. Lo que el plan pide sobre el texto se vuelve test antes de escribir el contenido.
- `Input.synthesizeScrollGesture` no termina nunca en el WebView de Android: para desplazar, `adb shell input swipe`.
- La APK `perf` no expone `window.__services` ni tiene recarga en vivo: si hace falta escribir en el cuaderno de prueba desde CDP, `VITE_DEBUG_SERVICES=1 npm run build:perf`; para depurar con Vite, la receta de `pruebas-en-movil`.
- El código de `src/`, `scripts/` y `.claude/hooks/` va en LF (`.gitattributes`) y Python en Windows escribe CRLF (`open(..., 'w')` sin `newline=''`): lo para `npm run check:eol` y nombra el fichero. Desde Windows, `gradlew` y los `.sh` entran sin permiso de ejecución: `git update-index --chmod=+x`.
- Un fallo que solo se da en el móvil de pruebas no se arregla a ciegas: se mide allí antes de la revisión, no después de entregar. Para generar imágenes en el móvil, `toDataURL` o `convertToBlob` en un worker, no `toBlob` en el hilo principal (`src/store/media.ts` e `imageEncode.ts`). «Empezar de cero › Rehacer con datos» tarda unos 25–32 s; la consola de «Cuaderno dev» enseña el avance.
- Al quitar una pieza de la interfaz, busca también los textos que mandan a ella, por cómo la llama la familia. Y un criterio de «el `grep` no devuelve nada» deja fuera los tests.
- En comandos de borrado, rutas escritas tal cual, sin variables ni `$(…)`.

## Hooks (`.claude/settings.json`)
- `guard-sagrado`, antes de Edit, Write, Bash y PowerShell: bloquea borrados físicos nuevos, cambios en migraciones publicadas, tocar `migrate.ts` o `crypto.ts` desde la terminal, leer o copiar la clave y las contraseñas, `git push --force` y parar, vaciar o desinstalar la app de la familia desde la terminal («Cuaderno dev», `adb install` y `am start` pasan). Una orden que junte ese nombre con parar, vaciar o desinstalar se bloquea aunque sea un `grep` o un mensaje de commit.
- `tipos-tras-editar`, en segundo plano tras editar un `.ts` o `.tsx` de `src/` que no sea un test: si hay errores de tipos, avisa.
- De Becario: los `.env` no se editan y, al terminar un turno en el que se ha tocado código, corre el `check` de `.claude/becario.json`: si falla, no deja terminar. No acabes un turno con otro `check` corriendo en segundo plano: chocan.

## Cómo trabajar aquí
- `ESTADO.md` se lee al empezar y se reescribe (corto, sin acumular) al terminar una tarea.
- Todo va a `main`: commit y push al acabar, con el `check` en verde. Sin pedir permiso. Nunca `git push --force` ni reescribir el historial.
- Tests donde hay lógica o datos que pueden romperse, y primero.
- Revisión, una vez al final: `becario:revisor`. Si se ha tocado el almacén, la sincronización, el cifrado, las migraciones o el modo sin pantalla, además `revisor-de-datos`; si se han tocado pantallas, la skill `revisar-pantalla` (cinco estados) y `revisor-de-diseno`.
- Publicar (D107): cada cambio de la app que llega a `main` sale solo como beta en las releases de GitHub (`.github/workflows/beta.yml`); la estable, con la skill `publicar` (`/publicar`, «publica la estable»), que sube la etiqueta con `tools/publicar.sh`. La versión sale de `package.json`.
- Skills externas copiadas en `.claude/skills/` tras leerlas, con su repositorio, commit, licencia y nota «En Cuaderno». No se actualizan solas.
- Trabaja en silencio y avisa solo si hay una decisión de quien mantiene la app, un bloqueo o riesgo de perder algo. Al terminar, pocas líneas en lenguaje llano: quien mantiene la app no es programador de oficio.

# Compact instructions
Al compactar, conserva el encargo y el bloque en curso, los archivos tocados, las decisiones tomadas en la sesión, lo que falta por comprobar y cualquier regla que haya bloqueado un hook. Descarta el contenido de archivos leídos y las salidas de tests que ya pasaron.
