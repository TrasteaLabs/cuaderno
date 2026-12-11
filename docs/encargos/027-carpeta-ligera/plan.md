# 027 · La carpeta de Drive, ligera

Aprobado: 11/12/2026 · Uso semanal al empezar: pendiente (se lanza al cerrar el 026)

Va después del 026 (los dos tocan `src/sync/engine.ts`): no se construye hasta que el 026 esté en `main`.

## Qué se quiere y por qué
La carpeta de Drive guarda para siempre cada paquete de cambios y, cada 100 paquetes, una foto entera del cuaderno que tampoco se borra (D42). Medido en una carpeta con ocho días de uso: unos 120 paquetes de menos de 1 kB y una foto de 265 kB; son unos 15 paquetes al día, así que en un año serían unos 5.500 archivos y unas 55 fotos del cuaderno, cada una mayor que la anterior. El espacio no es el problema; el número de archivos sí, porque cada sincronización pide la lista entera de la carpeta y recorre todos los registros y archivos del móvil, y eso se nota más cada mes.

Quien mantiene la app quiere que sincronizar cueste lo mismo dentro de dos años que hoy, y que en la carpeta no se quede lo que ya no sirve. Lo que sobra va a la papelera de Drive (que se vacía sola a los 30 días), nunca se borra del todo desde la app, y en los móviles no se toca nada.

## Qué no entra
- Borrar nada de los móviles ni de `archivos/` que esté en uso.
- Cambiar el cifrado o el formato de los paquetes.
- Lo del 026 (reintentos, permiso, orden de subida, Hoy).

## Cómo se hace
Cómo está hoy (`src/sync/engine.ts`, `src/sync/googleDrive.ts`, `src/sync/service.ts`):

- Cada vuelta de `syncOnce` hace `remote.list('cambios')` y `remote.list('archivos')` enteros (páginas de 1.000), `store.listFiles(true)`, `store.list({ includeDeleted: true })` y un `files.exists` por archivo y miniatura. Antes, `rootState` (una o dos listas más).
- `peek` ya sabe preguntar «qué se ha creado desde» con un cursor por `createdTime`.
- Las fotos del cuaderno (`snap-<móvil>-<total>.cdc`) llevan `vector`: hasta qué paquete de cada móvil incluyen. Solo las usa un móvil en su primera vuelta (`firstTime`).
- `pendingPackages` solo mira `seq > applied`: si falta un paquete en medio, se lo salta sin enterarse.

Lo que se quiere:

1. **Pedir solo lo nuevo.** En `cambios/`, listar lo creado desde un cursor guardado en `meta` (por `createdTime` con un margen de solape, como `peek`; valorar `changes.list` de Drive si resulta más simple y fiable con el permiso `drive.file`, y decir en la decisión cuál y por qué). Una lista completa como red de seguridad: en la primera vuelta, al cambiar de carpeta (`sync_folder`), tras un fallo, y cada cierto tiempo (por ejemplo una vez al día). El cursor solo avanza tras fusionar. El modo sin pantalla puede seguir con su lista (corre cada 15 min) o usar lo mismo si sale gratis.
2. **No recorrer todo el cuaderno en cada vuelta.** En `archivos/`, lo mismo: saber qué falta por subir o bajar sin listar la carpeta entera ni comprobar cada archivo local cada vez (por ejemplo, mirando solo las fichas de archivos cambiadas desde la última vuelta completa, y la pasada entera con la lista completa de la red de seguridad). Que nada se quede sin subir ni sin bajar por el atajo: la pasada completa lo recoge.
3. **Compactar de verdad (cambia D42).** Conservar las dos fotos del cuaderno más completas y los paquetes que no estén dentro de la más antigua de las dos (según su `vector`); lo demás de `cambios/`, a la papelera con `remote.remove`. También los repetidos por nombre. Lo hace el móvil que acaba de escribir una foto, después de comprobar que la foto está entera en la carpeta, y poco a poco (un tope por vuelta) para no alargarla.
4. **Un móvil atrasado arranca de la foto.** Si a un móvil le faltan paquetes entre lo que tiene aplicado y lo que hay (un hueco, o su siguiente número ya no está), carga la foto más completa (fusionar es idempotente), pone su cursor en el `vector` de la foto y sigue con los paquetes posteriores. Vale para la app y para el modo sin pantalla (que, si hace falta foto, lo deja para la app).
5. **Las versiones anteriores no pueden perderse cambios.** Una app antigua se saltaría el hueco en silencio. Antes de que ningún móvil mande nada a la papelera, la carpeta tiene que decir que ya se compacta de forma que las apps antiguas paren y pidan actualizar: `cuaderno.json` ya tiene `format` y las apps actuales contestan «actualízala primero» si es mayor que 1. Subir a `format: 2` al empezar a compactar (reescribir `cuaderno.json` conservando sal, comprobación y fecha de creación, para que `folderId` no cambie y nadie crea que la carpeta es otra). Comprobar con el código de la versión publicada qué hace exactamente ante `format: 2` en la app y en el modo sin pantalla, y dejarlo en un test.
6. Decisión nueva **D113** (sustituye en parte a D42: «los paquetes no se borran») y `docs/ARQUITECTURA.md`.

## Bloques
Construcción: Opus, esfuerzo alto. Una sesión.

1. **Tests primero** · normal · dos y tres móviles con la nube en memoria: un móvil atrasado al que le faltan paquetes se pone al día desde la foto sin perder ni duplicar nada; tras compactar, un móvil nuevo llega al mismo cuaderno; una carpeta `format: 2` para a una app que solo sabe el 1; con el listado por cursor no se pierde un paquete creado en el mismo instante que el cursor ni uno que llega tarde.
2. **Arrancar de la foto y `format: 2`** · normal · lo que protege a los demás, antes de mandar nada a la papelera.
3. **Compactar** · normal · qué se conserva, qué va a la papelera, cuándo y con qué tope.
4. **Listar solo lo nuevo en `cambios/`** · normal · cursor en `meta`, lista completa de red.
5. **Archivos sin recorrerlo todo** · normal · lo que falta por subir o bajar sin la pasada entera en cada vuelta.
6. **Documentación** · rutinario · D113, `ARQUITECTURA.md`, `ESTADO.md`.

## Cómo se comprueba
- `check` en verde.
- Tests nuevos: los del bloque 1; y uno que cuente las peticiones de una vuelta sin novedades con 5.000 paquetes en la carpeta (tiene que ser un número pequeño y fijo, no crecer con la carpeta).
- En el navegador y el emulador con la nube falsa (`.fakedrive/`): generar unos cientos de paquetes entre dos móviles, ver que se escriben fotos, que lo viejo sale de `cambios/`, que un tercer móvil nuevo trae el cuaderno entero y que uno que llevaba días sin abrirse se pone al día. Contar los registros por tipo en los tres: iguales.
- Contra Drive de verdad, con una carpeta de pruebas (`VITE_DRIVE_FOLDER`), nunca la de la familia: que lo quitado va a la papelera y que la lista por cursor funciona con el permiso `drive.file`. Si no se puede sin la cuenta de quien mantiene la app, queda como «solo en tests y nube falsa» en la entrega.
- Revisión al final: `becario:revisor` y `revisor-de-datos`.

## Ayudas externas
Ninguna.

## Trampas
- Datos sagrados: aquí por primera vez se quita algo de la carpeta. El orden importa: primero saber arrancar de la foto y avisar a las apps antiguas (bloque 2), y solo después compactar. Nunca mandar a la papelera un paquete que no esté dentro de una foto comprobada en la carpeta.
- La foto la escribe un móvil con lo que tiene: su `vector` dice lo que incluye de cada móvil. Un paquete de otro móvil posterior a ese `vector` no se toca.
- Los paquetes del modo sin pantalla (`<móvil>w-<n.º>`) son otra serie y entran en el `vector` como un móvil más: comprobarlo.
- `guard-sagrado` vigila los borrados: `remote.remove` es mandar a la papelera de la nube, no un borrado local. Si frena, no se rodea: se explica y se pregunta.
- La lista de Drive por consulta tarda a veces unos segundos en enseñar lo recién creado: por eso el solape del cursor y la lista completa de red.
- La versión publicada que no sabe de `format: 2` dejará de sincronizar hasta actualizarse: es lo que se quiere, pero la decisión y las notas de la versión lo dicen claro, y la app nueva solo sube el formato cuando va a compactar por primera vez.

## Del usuario
- Nada para construir. Al publicarse, actualizar los dos móviles el mismo día (el que no se actualice pedirá actualizar para seguir sincronizando).
