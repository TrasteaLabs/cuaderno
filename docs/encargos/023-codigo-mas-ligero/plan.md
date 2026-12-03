# 023 · Código más ligero

Aprobado: 03/12/2026 · Uso semanal al empezar: 43 %

## Qué se quiere y por qué
Cuaderno acaba de abrirse: el repo es público y la primera beta (2.19.0-beta.1) ya está en las releases. Antes de publicar la primera estable, quien mantiene la app quiere una revisión del código para **simplificarlo, optimizarlo y quitar lo que no se usa**. Con sus palabras: «quiero que se le haga una revisión al código para simplificarlo, optimizarlo, eliminar partes que no se usan».

El motivo es doble. Es la primera vez que otra gente va a leer este código, y veintidós encargos seguidos han dejado restos: funciones exportadas que ya nadie llama, scripts de encargos pasados, dependencias que sobran. Y la estable es el punto de partida de todas las familias: mejor que salga con lo justo.

Para la familia **la app tiene que ser la misma**: mismas pantallas, mismos textos, mismos datos. Lo único que puede notar es que abre o se mueve igual o mejor.

## Qué no entra
- Ningún cambio visible: ni pantallas, ni textos, ni diseño, ni funciones nuevas o quitadas.
- Nada del formato de los datos: migraciones, cifrado (`crypto.ts`), formato de la copia y de la sincronización, esquema de la base. Se puede quitar código muerto alrededor, no cambiar lo que se escribe ni cómo se lee.
- El contenido médico y de ayudas (`src/content/`): no se reescribe ni se recorta. Solo sale lo que el código no usa y esté marcado como retirado.
- Reescrituras por gusto: no se cambia de librería, de arquitectura ni de estilo. No se suben dependencias de versión.
- Los flujos de GitHub, la firma y `tools/publicar.sh`, salvo que algo de este encargo los rompa.
- Las herramientas de prueba que documenta `CLAUDE.md` (`window.__demo`, `__seed`, la nube y el GitHub falsos, `capturas.mjs`, `hoja.py`, `fotogramas.mjs`, `album-pdf.mjs`, `pdf_check.py`): se quedan, aunque una herramienta automática las dé por sueltas.

## Cómo se hace
Cómo está hoy (03/12/2026, medido en `main`):

- `src/` sin tests, unas 102.000 líneas en 810 ficheros con los tests: `src/app/` 45.400, `src/ui/` 18.400, `src/content/` 17.800, `src/domain/` 8.100, `src/assistant/` 4.100, `src/store/` 3.600, `src/sync/` 1.800. Tests, 29.500 líneas. Java propio, 3.350 líneas. 26 ficheros entre `scripts/` y `tools/`.
- Una pasada de `npx knip@5` sin configurar da: 2 dependencias de desarrollo sin uso (`@fontsource-variable/google-sans-flex`, `material-symbols`), 178 exportaciones y 130 tipos exportados sin uso, y 49 ficheros «sin uso». **Esa lista es un punto de partida, no la verdad**: mete lo compilado en `android/app/src/main/assets/public/`, los scripts que se lanzan a mano, los hooks de `.claude/hooks/`, la entrada del modo sin pantalla (`src/headless/main.ts`, `headless.html`) y el service worker. Muchas de las exportaciones sí se usan dentro de su fichero o solo desde su test.

El enfoque, en este orden:

1. **Medir primero** y dejar los números en la entrega: tamaño de `dist/` (total y el trozo principal, sin comprimir y en gzip) con `npm run build`, tamaño del APK `perf`, duración del `check`, líneas por carpeta, y en el emulador con la compilación `perf` el % de fotogramas lentos (`node scripts/fotogramas.mjs Hoy` y Diario) y lo que tarda en pintar Hoy al abrir en frío. Y una hoja de capturas de todas las pantallas (`scripts/capturas.mjs`, claro y oscuro) como «antes».
2. **Quitar lo que sobra**, con la herramienta como guía y la cabeza como juez. Para cada cosa que se quita: `grep` por su nombre en todo el repo (también `.claude/`, `docs/`, `scripts/`, `tools/`, `.github/`, `android/` y `package.json`), y mirar si se llega a ella por un nombre construido (`import()` dinámico, `window.__…`, nombres de pantalla de `docs/pantallas.md`, claves de textos). Un símbolo que solo usa su propio test es código muerto con su test: salen los dos, salvo que sea una regla de datos o de contenido que conviene conservar probada (entonces deja de exportarse, no se borra). Lo que se usa solo dentro de su fichero deja de exportarse.
3. **Dejar la herramienta puesta**: `knip` como dependencia de desarrollo con su `knip.json` (entradas reales: `index.html`, `headless.html`, el service worker, los scripts de `package.json`, los hooks) y un `npm run check:sobras` dentro del `check`, con un tope que solo puede bajar, como `check:tokens` y el lint. Si knip no se deja configurar sin ruido en una hora, se deja fuera del `check` y se documenta cómo pasarlo a mano.
4. **Simplificar** donde haya duplicado claro o un fichero haga de más: se buscan duplicados con `npx jscpd src --min-lines 12` y se miran los diez ficheros más largos de `src/app/` y `src/ui/`. Solo se toca lo que tiene tests que lo cubren o se le pone el test antes. Sin objetivo de líneas: mejor diez simplificaciones seguras que una reescritura.
5. **Optimizar lo que se pueda medir**: lo que carga la app al abrir (qué entra en el trozo principal y podría cargarse al usarlo: el asistente y sus proveedores, el PDF del álbum, las guías largas de `src/content/`), fuentes e iconos que se empaquetan y no se usan, renders repetidos en Hoy y el Diario, consultas al almacén que se repiten. Cada optimización lleva su número de antes y después; si no mejora, se revierte.
6. **Android**: código Java propio sin uso, permisos del manifiesto que ya no hacen falta (con cuidado: los usa el widget, las notificaciones, la ubicación y el actualizador), recursos sin uso.

Alternativa descartada: una reescritura por módulos «para dejarlo bonito». No hay tiempo de probarla antes de la estable y el riesgo es para los datos de las familias.

Git: el repo local ya es el público (`origin` = `TrasteaLabs/cuaderno`, identidad local «Trastea Labs»). Se trabaja en una rama (`023-codigo-mas-ligero`) y se fusiona a `main` **una vez al final**: cada push a `main` que toque la app saca una beta sola. La versión no cambia (2.19.0): saldrá como 2.19.0-beta.N.

## Bloques
Construcción: Opus, esfuerzo alto. Una sesión.

1. **Medir y capturar el «antes»** · normal · los números y la hoja de capturas de partida, guardados fuera del repo (`entregas/`) y resumidos para la entrega.
2. **Sobras de TypeScript y dependencias** · normal · ficheros, exportaciones, tipos, dependencias, clases CSS y textos que nadie usa, fuera; `knip.json` y `check:sobras` con su tope.
3. **Scripts, herramientas y documentación** · rutinario · scripts de encargos pasados que ya no se lanzan (candidatos: `scripts/transiciones*.mjs`, `scripts/escena.mjs`, `scripts/check-revision.mjs`: comprobar uno a uno si `package.json`, `CLAUDE.md`, las skills o `docs/` los nombran), y `CLAUDE.md`, `docs/ARQUITECTURA.md` y las reglas de `.claude/rules/` al día con lo que se quite.
4. **Simplificar** · normal · duplicados y ficheros que hacen de más, con tests delante.
5. **Optimizar** · normal · arranque, trozos de carga y renders, cada cosa con su medida.
6. **Android** · normal · Java, manifiesto y recursos sin uso.
7. **Medir el «después» y comparar** · normal · los mismos números y la misma hoja de capturas; la entrega lleva la tabla de antes y después.

## Cómo se comprueba
- `check` en verde en el PC y, tras la fusión, `check` y `beta` en verde en GitHub (`gh run list --repo TrasteaLabs/cuaderno`); el APK de esa beta lleva la huella de `firma.sha256`.
- Tests nuevos: los que hagan falta antes de simplificar algo sin cobertura. `src/store/backup/mudanza.test.ts` (traer la copia de la 2.12.0) y `src/casaFuera.test.ts` siguen pasando sin tocarlos.
- En el emulador, con «Cuaderno dev» y la compilación `perf`: la hoja de capturas de todas las pantallas de `docs/pantallas.md`, en claro y oscuro, **igual que la de antes** (se comparan una a una; cualquier diferencia se explica o se arregla). Además, a mano: alta desde cero, traer la copia de ejemplo desde el alta, apuntar un sueño y una toma, abrir una foto y un PDF, generar el PDF de un álbum, Ajustes › Actualizaciones con el GitHub falso, y la sincronización con la nube falsa en la web (`npm run dev`).
- Los números de después no son peores que los de antes en nada; la entrega dice cuánto se ha quitado (líneas, ficheros, dependencias, kB).
- Revisión al final: `becario:revisor`; `revisor-de-datos` si se ha tocado algo de `src/store`, `src/sync`, `src/headless` o los plugins Java de datos.

## Ayudas externas
Ninguna de diseño. Herramientas: `knip` y `jscpd` (esta, solo con `npx`, sin instalarla).

## Trampas
- **Falsos positivos de knip**: lo que se alcanza por nombre construido, las entradas que no son `main.tsx`, lo que solo usa la compilación `perf` o el modo desarrollo (`src/dev/`), y lo que llaman los plugins Java por nombre (`window.…`, eventos de Capacitor, el widget). Antes de borrar, `grep` del nombre en todo el repo, Java incluido.
- **Un criterio de «el grep no devuelve nada» deja fuera los tests**: al quitar una pieza, quitar también los textos y los tests que mandan a ella.
- **`guard-sagrado`** frena borrados físicos nuevos y tocar `migrate.ts` o `crypto.ts` desde la terminal: si frena, no se rodea. Borrar ficheros de código muerto del repo no es borrar datos, pero si el hook lo para, se pregunta a la sesión de encargo.
- **El almacén**: una función «sin uso» en `src/store/` puede ser la mitad de lectura de un formato antiguo que aún llega en copias viejas. No se quita nada que lea un formato publicado.
- **Contenido**: `RETIRED_AIDS` y parecidos pueden estar para que una ayuda retirada siga saliendo como retirada en cuadernos que ya la tienen. Mirar quién los lee antes de dar por muerto.
- **Mover carga a trozos perezosos** puede dejar una pantalla en blanco sin red en la web (el service worker tiene que tener el trozo en caché) y romper el modo sin pantalla: probar sin conexión y `headless.html`.
- El `check` no se pasa con `npm run dev` abierto ni dos a la vez. Python en Windows escribe CRLF.
- Solo el emulador («Cuaderno dev»). El móvil de la casa no se toca en este encargo.
- Los encargos son públicos: ni en el plan ni en la entrega van nombres ni nada de casa (`src/casaFuera.test.ts` los mira).

## Del usuario
- Nada durante la construcción. Después de la entrega: instalar la beta nueva encima de la que tiene y volver a mirar que su cuaderno está igual, antes de publicar la estable.
