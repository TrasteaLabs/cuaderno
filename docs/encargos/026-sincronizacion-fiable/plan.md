# 026 · Sincronización fiable y discreta

Aprobado: 11/12/2026 · Uso semanal al empezar: 53 %

## Qué se quiere y por qué
La familia apunta algo y a veces no llega al otro móvil: sale un aviso y hay que tocar «Volver a conectar» o esperar a que se arregle. Quien mantiene la app quiere que eso deje de pasar: que lo apuntado llegue solo, que la app se recupere sola de un corte o de un permiso caducado, y que solo pida ayuda cuando de verdad no puede seguir.

Además, en Hoy el estado de la sincronización molesta: «Poniéndose al día…» ocupa más que «Al día», la línea de la fecha se parte en dos y toda la pantalla baja y vuelve a subir. Se quiere discreto: que no mueva nada.

Es el mismo motor de siempre (D39): paquetes cifrados en la carpeta de Drive y fusión por HLC. No se cambia de motor ni de formato; se arregla lo que falla alrededor. La limpieza de la carpeta y el pedir solo lo nuevo van en el encargo siguiente (027).

## Qué no entra
- Un servidor para renovar el permiso de la web (va contra D2). Se descarta aquí y se dice en la decisión.
- Limpiar la carpeta de Drive y listar solo lo nuevo: 027.
- Cambiar el formato de los paquetes, de `cuaderno.json` o el cifrado. Nada de migraciones.
- Avisos con la app cerrada en el iPhone.

## Cómo se hace
Cómo está hoy, con lo que se ha encontrado leyendo el código y mirando una carpeta en uso:

1. **Permiso de la web (D106)**, `src/sync/auth.ts` y `src/sync/service.ts`. Dura una hora. `renewSilently` solo se llama en `init` y al volver a la app (`onVisible`), y solo si la página está tranquila (`pageIsQuiet`) y no se ha intentado ya en esta apertura (`silentTried`, que solo se borra tras una renovación con éxito de 10 min o más). Si caduca con la app en uso, la vuelta siguiente lanza `caducado`, se guarda como fallo (`META_SYNC_ERROR`), Hoy dice «Volver a conectar» y `peek` deja de mirar. Si el intento silencioso falla una vez, no hay otro hasta cerrar la app.
   - Se quiere: renovar **antes** de que caduque (al volver a la app con poco margen, por ejemplo menos de 10 min, y con la página tranquila); si no se puede salir en ese momento (hay una hoja abierta, un campo con el cursor), reintentar en cuanto la página quede tranquila, no solo en el próximo `visibilitychange`; permitir un intento silencioso nuevo pasado un rato (por ejemplo, uno cada 10 min como mucho: nunca un ir y venir seguido); y mientras la app aún tenga un intento silencioso por hacer, el estado no es un aviso sino «falta enviar» tranquilo. «Volver a conectar» solo cuando Google ha dicho que no (`error=` en la vuelta silenciosa) o el permiso está retirado (`auth`).
   - Una vuelta no sale nunca de la página a mitad (eso se mantiene).

2. **Sin reintento tras un fallo**, `SyncService.run` (catch) y `start`. Tras `red` u `otro` nadie vuelve a intentarlo hasta el siguiente cambio o `visibilitychange`; `peek` solo dispara si el otro móvil sube algo. No se escucha `online`. En el iPhone, iOS congela la vuelta al bloquear el móvil y al volver, si la última empezó hace menos de 5 s, no se programa otra.
   - Se quiere: con cambios por enviar o tras un fallo recuperable (`red`, `otro`, 5xx), reintento con espera creciente (por ejemplo 5 s, 15 s, 60 s, 5 min, tope 5 min) mientras la app esté a la vista; reintento inmediato en `online`; y al volver a la app, si hay algo por enviar o la última vuelta falló, una vuelta aunque la anterior sea de hace menos de 5 s. Sin reintentos con la app oculta (salvo el envío al salir, que ya existe).

3. **Los archivos van antes que los apuntes**, `syncOnce` en `src/sync/engine.ts` (paso 2 antes del 3, por D41: «el otro móvil recibe cada recuerdo con su foto»). Un vídeo grande, o una subida que se corta (`red`, `caducado`), deja sin enviar lo apuntado después. `putStream` (`src/sync/googleDrive.ts`) no reintenta una parte y, si falla, la subida empieza de cero.
   - Se quiere: el orden miniaturas → paquete de cambios → originales. Así lo apuntado nunca espera a un vídeo y el recuerdo llega con su miniatura. Comprobar qué ve el otro móvil mientras falta el original: `withRemoteFiles.url` ya cae a la miniatura si el original no está; mirar el visor y los vídeos (que no quede un hueco roto ni un error, sino la miniatura y, al llegar el original, el original). Un original que falla no impide que el paquete suba ni marca la vuelta como fallida si lo demás fue bien: queda en `pending` y se reintenta.
   - Reanudar: en la subida por partes, ante un fallo de red de una parte, preguntar a la sesión hasta dónde llegó (`Content-Range: bytes */<total>`, respuesta 308 con `Range`) y seguir desde ahí, con dos o tres intentos por parte; la sesión no se guarda entre vueltas (si la vuelta muere, se empieza de cero como hoy).

4. **Nombres repetidos en `cambios/`**. En una carpeta en uso hay un paquete dos veces con el mismo nombre y tamaño: `call()` reintenta el POST cuando la respuesta se pierde y Drive crea otro archivo. Hoy `syncOnce` y `pendingPackages` se quedan con el primero de cada nombre (`seenNames`, `seen`). Si alguna vez dos archivos con el mismo nombre llevaran contenido distinto (dos pestañas de la web abiertas, que comparten `device` y numeración), uno se perdería en silencio.
   - Se quiere: bajar y fusionar **todos** los archivos de un mismo nombre (la fusión es idempotente; el cursor avanza igual); y no crear el repetido: antes de reintentar una creación en `cambios/` o `archivos/` tras un fallo de red, mirar si el nombre ya está (`find`) y darlo por subido si su tamaño cuadra. Contra las dos pestañas: que el número de paquete se decida con la lista recién pedida y, si al terminar de subir aparece otro archivo con ese nombre que no es el propio, no pasa nada (se fusionan los dos); basta con el test que lo demuestra.

5. **Hoy**, `HoySync` en `src/app/hoy/HoyScreen.tsx`, `SyncBadge` y `syncBadge` en `src/app/settings/SyncScreen.tsx`, `.sync-badge` en `src/ui/app.css`. Va en línea tras la fecha, con texto siempre.
   - Se quiere: cuando todo va bien o está trabajando («Al día», «Poniéndose al día…», «Enviando…»), solo el icono, de tamaño fijo y en el mismo sitio (`cloud_done`, `sync`, `cloud_upload`), con su `aria-label` completo y la misma zona de toque; sin giro ni animación en bucle (Cristal: nada se mueve solo). Con texto solo cuando la familia tiene algo que saber o hacer: sin conexión («Sin conexión · lo apuntado se guarda aquí», que ya existe), «Volver a conectar» y «Revisar sincronización». Ese texto no puede empujar la pantalla: va en una línea propia con el sitio ya contado o de forma que la cabecera no cambie de alto entre estados (medirlo: la posición del primer bloque bajo la cabecera es la misma en los cinco estados, a 375 y 430 px y con letra grande). Que no parpadee: un estado de trabajo que dura menos de un instante no tiene por qué pintarse.
   - El detalle (cuándo fue lo último, qué falta) sigue en Ajustes › Sincronización, que no cambia salvo el texto de ayuda de `caducado` y `red` si deja de ser verdad («se reintentará sola al volver a abrir la app»).

Decisión nueva **D112** en `docs/decisiones/datos-y-sincronizacion.md` (matiza D41, D65 y D106): el orden nuevo de subida, los reintentos, la renovación del permiso y el estado discreto en Hoy; y por qué no un servidor. Actualizar `docs/ARQUITECTURA.md` (sección de sincronización) y, si cambia algo de lo que dice, `docs/sincronizacion.md`.

## Bloques
Construcción: Opus, esfuerzo alto. Una sesión.

1. **Tests primero** · normal · con la nube en memoria (`memoryRemote` de `src/sync/remote.ts`) y dos móviles, tests que hoy fallan: lo apuntado sube aunque un original falle o tarde; dos archivos con el mismo nombre y contenido distinto se fusionan los dos; tras un fallo de red hay reintento y al volver `online`; el permiso que caduca en uso se renueva sin aviso cuando la página queda tranquila, y solo avisa cuando Google dice que no.
2. **Orden de subida y originales que no bloquean** · normal · `syncOnce`: miniaturas, paquete, originales; lo que ve el otro móvil mientras falta el original.
3. **Repetidos y subida reanudable** · normal · fusionar todos los de un nombre, no crear el repetido al reintentar, reanudar `putStream`.
4. **Reintentos** · normal · espera creciente, `online`, la vuelta al volver a la app.
5. **Permiso de la web** · normal · renovar antes, reintentar con la página tranquila, estado tranquilo mientras quede un intento.
6. **Hoy discreto** · normal · el icono fijo y los avisos que no mueven la pantalla, en Cristal.
7. **Documentación** · rutinario · D112, `ARQUITECTURA.md`, textos de ayuda de Sincronización, `ESTADO.md`.

## Cómo se comprueba
- `check` en verde.
- Tests nuevos: los del bloque 1, más `syncBadge` (qué estados llevan texto) y los de `auth.ts` para la renovación (un intento cada cierto tiempo, nunca seguido).
- En el navegador (`npm run dev`, nube falsa `/__fakedrive` y Google falso `/__fakegoogle/auth`, que deja caducar el permiso y simular fallos): dos pestañas como dos móviles distintos; apuntar con el permiso caducado y ver que llega sin tocar nada; cortar la red (sin conexión en las herramientas), apuntar, volver a conectarla y ver que sube sola; subir un archivo grande y apuntar una toma mientras sube: la toma llega antes.
- En el emulador con «Cuaderno dev»: un vídeo de más de 8 MB sube por partes y vuelve idéntico; cortar la red a mitad y ver que reanuda o reintenta sin dejar nada a medias en la carpeta.
- Hoy: skill `revisar-pantalla` (cinco estados, 375 y 430 px, claro y oscuro, letra al 200 %) y, medido en texto, que el primer bloque bajo la cabecera no cambia de posición entre «Al día», «Poniéndose al día…» y «Enviando…».
- Revisión al final: `becario:revisor`, `revisor-de-datos` y `revisor-de-diseno`.

## Ayudas externas
Ninguna.

## Trampas
- `engine.ts` es de datos sagrados: antes de tocarlo, leer D39 a D42, D65, D67 y D110, y cada cambio con su test de dos móviles. El modo sin pantalla (`pushInBackground`, `pullInBackground`) comparte `pendingPackages` y `fetchPackages`: lo de los repetidos tiene que valer también ahí, y su cursor sigue avanzando solo tras fusionar.
- El orden nuevo cambia una promesa de D41 (el recuerdo llega con su foto): ahora llega con su miniatura. Que ninguna pantalla enseñe un error por un original que aún no está.
- Reintentos sin bucles: nunca más de un intento silencioso de permiso cada 10 min, nunca reintentos con la app oculta, y con un fallo que necesita a la familia (`auth`, `carpeta`, `papelera`, `clave`, `frase`, `version`, `lleno`) no se reintenta solo.
- Renovar el permiso saca de la página: solo con `pageIsQuiet` y tras `flush`, como hoy.
- No pasar el `check` con `npm run dev` abierto. Los tests con tiempos, con reloj falso.
- Los textos nuevos cuentan en `check:textos`; lo visual, de `tokens.css`.

## Del usuario
- Nada para construir. Al publicarse, usarla unos días en los dos móviles y decir si vuelve a salir algún aviso (y cuál).
