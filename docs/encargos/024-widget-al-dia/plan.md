# 024 · El widget del sueño, al día con lo que apunta el otro móvil

Aprobado: 04/12/2026 · Uso semanal al empezar: 84 %

## Qué se quiere y por qué
Cuando la otra persona de la familia apunta un sueño desde su móvil (hoy, el iPhone con la versión web), el widget del sueño del Android no se entera hasta que se abre la app. Quien mantiene la app quiere que el widget «se actualice a la par que la app»: mirar el widget y ver que la niña está dormida (o despierta) aunque lo haya apuntado el otro.

Hoy no puede pasar: con la app cerrada o en segundo plano nadie baja nada de Drive. El modo sin pantalla (D67, `src/headless/main.ts` + `SleepSyncJob.java`) solo **sube** lo tocado en el widget; la regla de `.claude/rules/datos-sagrados.md` dice «nunca baja». Y el sondeo cada 10 s de la app (`PEEK_MS` en `src/sync/service.ts`) solo corre con la app a la vista.

Instantáneo no se puede sin un servidor que avise al móvil (push), y Cuaderno no tiene servidores. Quien mantiene la app ha elegido: **mirar Drive cada 15 minutos con la app cerrada** (el mínimo de Android para trabajos periódicos), sabiendo que con el móvil en reposo puede retrasarse algo más.

## Qué no entra
- Avisos instantáneos (push, Firebase Cloud Messaging o cualquier servidor): fuera por privacidad y por D2.
- Sondear más a menudo mientras duerme, o un servicio en primer plano con notificación fija: descartado en la conversación.
- Bajar fotos o documentos con la app cerrada: siguen siendo cosa de la app.
- Reprogramar los avisos de sueño desde el modo sin pantalla: la app ya lo hace al volver si algo se escribió con ella cerrada (D67); hay que asegurarse de que la bajada también lo marca.
- iPhone/web: no tiene widget; no cambia nada allí.

## Cómo se hace
**Enfoque:** el modo sin pantalla de D67 aprende a **bajar registros**. Un segundo trabajo de Android, periódico, abre la misma `headless.html` en modo «poner al día»: baja los paquetes nuevos de los otros móviles, los fusiona en el cuaderno (la misma fusión de siempre, por HLC, con lápidas), y pinta el widget con `currentWidgetSnapshot`. Nada de lógica de sincronización en Java: la regla de D67 (una sola copia de la lógica, la de TypeScript) se mantiene.

**Cómo está hoy:**
- `SleepSyncJob.java` (JobScheduler, `JOB_ID` 6701, 3 s tras un toque, con red) abre `headless.html` y recibe el resultado por `finish`. `HeadlessBridge.java` da la base de datos (SQLCipher, la misma que el plugin), el token de Google y la cola del widget.
- `src/headless/main.ts` aplica toques y llama a `pushInBackground` (`src/sync/engine.ts:525`), que sube en una serie aparte `<móvil>w-<n.º>.cdc`.
- La sincronización completa de la app es `syncOnce` (`src/sync/engine.ts:207`), con sus cursores por móvil en `meta`.

**Lo que hay que construir:**
1. En `engine.ts`, una `pullInBackground` (nombre libre) que reutilice la bajada y la fusión de `syncOnce`, **solo registros**: si un registro nombra un archivo que no está aquí, se fusiona el registro y el archivo lo baja la app después (comprobar cómo lo resuelve hoy la app con `fetchRemoteFile`; si la app no lo recupera sola, el modo sin pantalla no fusiona esos registros y los deja para ella). Nunca borra bytes ni archivos. Usa los mismos cursores que la app para no bajar dos veces, **o** los suyos propios si compartirlos puede pisar a la app: lo decide quien construye, con un test que pruebe que la app, al abrirse después, queda igual que si hubiera bajado ella sola. La fusión es idempotente; un paquete bajado dos veces no hace daño, un cursor que avanza de más sí (se perdería algo): el cursor solo avanza tras fusionar.
2. Al terminar, si entró algo, la misma marca que hoy usa D67 para que la app, al volver, vuelva a leer el cuaderno y reprograme los avisos.
3. `headless/main.ts` acepta el modo (toques + subida, como hoy; o poner al día). En el modo periódico, también sube lo pendiente si lo hay (es barato y deja al otro al día).
4. Java: un trabajo periódico de JobScheduler (15 min, con red, `setPersisted(true)` para sobrevivir a un reinicio, con su permiso `RECEIVE_BOOT_COMPLETED`), otro `JOB_ID`. Se programa desde la app al arrancar si la sincronización está conectada y se cancela al desconectarla (por el plugin del widget o el que encaje). Si la app está delante, no hace nada (lo hace ella), igual que `SleepSyncJob`. Si ya corre un trabajo sin pantalla, no se abren dos WebViews a la vez: el que llega espera o se salta esa vuelta.
5. Sin cuaderno, esquema distinto (la app se actualizó y no se ha abierto), sin sincronizar, o Google pide volver a entrar: no hace nada, como D67.
6. Nueva decisión **D110** («Con la app cerrada, el móvil baja lo del otro cada 15 min») que matiza D67, en `docs/decisiones/datos-y-sincronizacion.md` y su línea en `docs/DECISIONES.md`; actualizar `.claude/rules/datos-sagrados.md` (el modo sin pantalla ya baja registros, nunca archivos ni migra), `docs/ARQUITECTURA.md` y, si dice cuándo se sincroniza, `PRIVACY.md` y `public/privacidad.html` (no sale nada nuevo: solo se lee la misma carpeta cifrada más a menudo).

## Bloques
Construcción: Opus, esfuerzo **alto** (sincronización y datos de la familia). Una sesión.

1. **Bajar en segundo plano** · normal · `pullInBackground` en `engine.ts`, con tests con dos móviles (`engine.test.ts`): llega lo del otro, el cursor no se adelanta si falla a mitad, la app al abrirse queda igual, lápidas respetadas, registros con archivo sin bytes.
2. **Modo poner al día** · normal · `headless/main.ts` con el modo nuevo y el widget repintado tras fusionar; la marca para que la app relea al volver.
3. **Trabajo periódico de Android** · normal · el `JobService` periódico, programar/cancelar desde la app, no solaparse con `SleepSyncJob` ni con la app delante, sobrevivir a reinicios.
4. **Decisión y documentación** · rutinario · D110, regla de datos, ARQUITECTURA, privacidad si hace falta, ESTADO.

## Cómo se comprueba
- `check` en verde.
- Tests nuevos: los del bloque 1 (dos móviles, cursor, fallo a mitad, archivos) y el modo nuevo de `headless/main.ts` si se deja probar.
- En el emulador con «Cuaderno dev» y la nube falsa de desarrollo (`/__fakedrive`, backend `dev`): la app conectada y **cerrada del todo**; en el navegador, como el otro móvil, se empieza un sueño; se fuerza el trabajo con `adb -s emulator-<puerto> shell cmd jobscheduler run -f com.trastealabs.cuaderno.dev <JOB_ID>` y el widget pasa a «dormida» con la hora del otro. Luego se termina el sueño en el navegador y el widget vuelve a «despierta». Se comprueba también: con la app delante el trabajo no hace nada; con la sincronización desconectada el trabajo no está programado (`adb shell dumpsys jobscheduler | grep cuaderno`); tras reiniciar el emulador sigue programado. Al abrir la app después, nada duplicado ni perdido.
- Revisión: `becario:revisor` y **`revisor-de-datos`** (obligatorio: se toca la sincronización y el modo sin pantalla).

## Ayudas externas
Ninguna.

## Trampas
- JobScheduler no garantiza los 15 min: en reposo (Doze) y en ColorOS sin permiso de segundo plano se retrasa. Es lo esperado; que la entrega lo diga.
- El WebView sin pantalla y la app pueden abrir la base a la vez (app en segundo plano). Hoy `SleepSyncJob` ya convive con eso; mirar cómo y no empeorarlo.
- La regla `datos-sagrados.md` decía «nunca baja»: se cambia con la decisión, no se rodea. Si `guard-sagrado` frena algo, se pregunta.
- `migrate.ts` y `crypto.ts` no se tocan.
- `cmd jobscheduler run -f` ignora las condiciones: probar también una vez sin forzar (esperar a que corra solo, con el emulador sin reposo) para ver que el periódico está bien montado.

## Del usuario
- Nada durante la construcción.
- Después, en su app publicada (cuando salga la versión): con la app cerrada, que la otra persona apunte un sueño y ver que el widget cambia en un rato (hasta ~15 min). Si en un móvil con ColorOS no cambia nunca, mirar en Ajustes de ColorOS › Batería que Cuaderno tenga permitida la actividad en segundo plano.
