# 027 · Entrega

11/12/2026 · en `main` · vuelta atrás: etiqueta `antes-027` · estable: 2.21.0 (12/12/2026)

## Qué hace ahora
Sincronizar cuesta lo mismo con la carpeta llena que vacía. Cada vuelta pide a Drive solo lo creado desde la última (con 10 min de margen) y repasa solo los archivos que pueden haber cambiado; las listas enteras, una vez al día y tras un fallo. Cada 100 paquetes se escribe una foto del cuaderno, como antes, y lo que ya está dentro de las dos fotos más completas va a la papelera de Drive, como mucho 30 archivos por vuelta. Un móvil que llevaba días sin abrirse, o uno nuevo, arranca de la foto. En los móviles no se borra nada. Decisión nueva D113 (cambia en parte D42).

La primera vez que un móvil con esta versión va a compactar, la carpeta pasa a `format: 2`, y a partir de ahí la versión publicada para y pide actualizar. Nada va a la papelera hasta una semana después.

## Cómo verlo
1. Con la beta en los dos móviles, a la semana de la primera foto del cuaderno con esta versión, la carpeta «Cuaderno/cambios» de Drive deja de crecer: se quedan dos fotos y los paquetes recientes; lo viejo está en la papelera de Drive.
2. En desarrollo, con la nube falsa: lo quitado aparece en `.fakedrive/papelera/`.

## Comprobado
- `check`: `Tests 3002 passed` · `Decisiones: 113 en 11 archivos, todas en el índice.`
- Tests nuevos (`src/sync/engine.test.ts`, «la carpeta de Drive, ligera»): tras compactar, un móvil atrasado se pone al día desde la foto y uno nuevo llega al mismo cuaderno, sin perder ni repetir; la serie de la app cerrada entra en la foto y va a la papelera; un paquete de otro móvil posterior a las fotos se queda; una carpeta de formato más nuevo para la app y el modo sin pantalla; la lista por cursor no pierde un paquete del mismo instante ni uno que Drive enseña tarde (y si tiene otro detrás, espera); una vuelta sin novedades hace las mismas 2 peticiones con 1 que con 5.000 paquetes; sin novedades no se repasan todos los archivos; tras un pendiente no se vuelve a subir lo que ya está; con la app cerrada, un hueco no se salta.
- En el navegador, tres orígenes como tres móviles con la nube falsa: 250 paquetes entre dos, dos fotos, 100 paquetes a la papelera (todo lo de dentro de las dos fotos), y un móvil que llevaba sin abrirse desde el principio y uno nuevo acaban con los mismos registros por tipo que el primero (1 niño y 262 notas, sin repetidas).
- Revisión: `becario:revisor` (dos vueltas) y `revisor-de-datos`. Arreglado: tras una vuelta con algo pendiente se volvían a subir todos los archivos (bloqueante); la numeración propia podía repetirse si se perdían los datos de un móvil; un hueco de un móvil nuevo se saltaba al momento; la foto propia solo se comprobaba por tamaño (ahora se lee de vuelta); `cuaderno.json` se reescribía con la ficha guardada en memoria (ahora se vuelve a leer); la espera pasa de 24 h a una semana; las copias con el mismo nombre se aplican tras cargar una foto; en una carpeta nueva se olvida también lo que bajó la app cerrada.

## Pendiente
- Del usuario: al publicar, actualizar los dos móviles el mismo día. El que no se actualice deja de sincronizar y pide actualizar; no pierde nada.
- Sin probar contra el Drive de verdad (la consulta por fecha con `drive.file` y la papelera): necesita la cuenta de la familia o una de pruebas con `VITE_DRIVE_FOLDER`. Lo cubren los tests y la nube falsa; la primera compactación real será una semana después de la primera foto con esta versión.
- Sin probar en el emulador: es el mismo motor en JavaScript; cambian solo tres consultas SQLite sencillas (`changedSince`, `maxHlc`, `usesFile`).
- Para más adelante:
  - Una app antigua abierta más de una semana sin cerrarse podría saltarse lo compactado (lo dice D113).
  - El modo sin pantalla no mira las fotos: si a un móvil le faltan paquetes y no ha subido nada nuevo, el widget espera a que se abra la app.
  - Si se crea la carpeta de nuevo desde un móvil con esta versión y el otro aún no la tiene, el viejo no ve lo nuevo del otro hasta actualizarse (o recargar la web).
  - Dos pestañas de la web del mismo móvil: los paquetes propios no se bajan nunca (antes del 027 igual).
  - Las tres líneas de `.claude/` del 024 que siguen pendientes (nota en la carpeta compartida).

## Decisiones tomadas por el camino
- Consulta por `createdTime` y no `changes.list`: con `drive.file` basta y es lo mismo que ya usa `peek`.
- Se conservan las dos fotos más completas y va a la papelera lo que está dentro de las dos (no solo de la más antigua): vale aunque las dos sean de móviles distintos.
- Un hueco que ninguna foto explica se espera 10 min y luego se salta, como antes. En una carpeta creada de nuevo, cada móvil sigue su numeración donde la dejó en esa carpeta, para que no haya huecos al principio.
- Espera de una semana tras `format: 2` (el plan no fijaba cuánto): la versión publicada guarda la ficha de la carpeta en memoria mientras la app sigue abierta.

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| 1 a 5 · Tests, foto, compactar, cursor y archivos | construcción | Opus |
| 6 · Documentación | construcción | Opus |
| Revisión | revisor (Opus, dos vueltas), revisor-de-datos (Sonnet) | |

Reparto por modelo (de `consumo.py`, últimos 2 días del proyecto): Opus 63 %, Fable 26 %, subagentes Opus 8 %, Sonnet 2 %, Haiku 1 % · Uso semanal: 61 % → 62 %
