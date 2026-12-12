# Estado del proyecto

Actualizado: 12/12/2026 (**2.21.0 estable publicada**, con el 024 al 027; la familia, en la app nueva)

**2.21.0, estable publicada el 12/12/2026**: es la beta 79 (con el 024, 025, 026 y 027), en las releases de `TrasteaLabs/cuaderno` (mismo APK que la beta, SHA-256 `47d7492e…`) y la web en `cuaderno.trastealabs.com`. Le llega a Ana en el iPhone al abrir la web y al Oppo desde Ajustes › Actualizaciones. El 027 sale sin haberse probado contra el Drive de verdad: es lo primero que hay que mirar.

Cuaderno se lleva con **Becario** (D80): cada encargo, en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`).

## Encargo en curso
027-carpeta-ligera · fase: entregado

**027 · La carpeta de Drive, ligera**, entregado (`docs/encargos/027-carpeta-ligera/entrega.md`), en la 2.21.0. Cada vuelta pide a Drive solo lo nuevo y repasa solo los archivos que pueden haber cambiado; lo que está dentro de las dos fotos del cuaderno más completas va a la papelera de Drive, una semana después de que la carpeta pase a `format: 2`; un móvil atrasado o nuevo arranca de la foto (D113, cambia en parte D42). La versión publicada, ante `format: 2`, para y pide actualizar. Sin probar aún contra el Drive de verdad ni en el emulador.

**026 · Sincronización fiable y discreta**, entregado (`docs/encargos/026-sincronizacion-fiable/entrega.md`), en la beta de la 2.21.0. Lo apuntado llega solo: reintentos tras un corte y al volver la red, el permiso de la web se renueva antes de caducar sin avisar, lo apuntado sube antes que los archivos grandes (el otro móvil ve la miniatura hasta que llega el original), y en Hoy el estado es un icono junto a la fecha que no mueve la pantalla (D112). Sin probar aún contra el Drive de verdad la subida por partes de un vídeo grande.

**025 · El sueño que propone la app, coherente**, entregado (`docs/encargos/025-sueno-coherente/entrega.md`), en la **2.21.0** (beta). Lo que propone sale del rato que lleva sin dormir («Próxima siesta en 60–80 min», «suele aguantar… sin dormir»), calla si no lo sabe, y el arco, la cuenta atrás, el widget y la notificación dicen la misma hora. Noche y siesta se deciden al leer mirando el día, sin tocar lo guardado (D111, que cambia en parte D20, D30 y D51).

**024 · El widget del sueño, al día con el otro móvil**, entregado (`docs/encargos/024-widget-al-dia/entrega.md`), en la **2.20.0** (beta). Con la sincronización conectada, el Android mira Drive cada 15 min con la app cerrada, baja lo del otro móvil (solo registros) y repinta el widget (D110). Probado en el emulador, también corriendo solo sin forzarlo.

**10/12/2026, en la beta de la 2.20.0:** los vídeos vuelven a poder añadirse en Android. El selector de archivos se vaciaba nada más elegir y el WebView actual le quitaba al vídeo el permiso de lectura mientras esperaba su fragmento; ahora se vacía antes de abrir (`src/ui/filePicker.ts`, también al traer una copia). Probado en el emulador con un vídeo corto. Después, mirado en el móvil de pruebas con un 4K de minuto y medio (626 MB): se guarda, pero copiarlo a la app tarda unos 80 s (8 MB/s, por trozos en base64) y el cuadro se quedaba gris sin cifra; si se pulsaba «Guardar» antes, el momento se guardaba sin él. Ahora el cuadro cuenta de 0 a 100 desde la copia y «Guardar» espera con un aviso. Y la copia ya no va en base64: en Android los archivos grandes pasan en bytes por un canal propio (`cuadernoBytes`, en `AppFilesPlugin`; si el WebView no lo tiene o falla, como antes). En el emulador, 203 MB llegan enteros a 27 MB/s frente a 6 MB/s; en el móvil de pruebas no se ha medido. Y un vídeo elegido en el selector ya no se copia: la app recuerda lo elegido (`PickClient`) y el conversor lo lee donde está (`Media.picked`); si no se deja, se copia como antes. Medido en el móvil de pruebas, convertir 15 s de 4K son 4 s; en el emulador, la conversión de un vídeo de 300 MB arranca en menos de un segundo tras pulsar. Con la beta 54, quien mantiene la app confirma en el móvil de pruebas que ya va rápido.

Antes: **2.19.4** (beta): sin la web de antes en el repo (`firebase.json`, `deploy:web`); la política de seguridad de la web sale solo de `web/_headers`.

**2.19.0, estable publicada el 03/12/2026**: es la beta 12 (con el 023 dentro), en las releases de `TrasteaLabs/cuaderno`, y la web en `cuaderno.trastealabs.com`. La ficha de Cuaderno en la web del estudio ya está publicada, con su descarga. **2.19.1 a 2.19.3** (mismo día), para que Google verificara la marca: la web tiene su página de presentación (`/acerca.html`, la página principal que ve Google), y esa y la de privacidad se dejan leer a los robots y se ven aunque la app web ya esté instalada (el service worker las deja pasar). La marca quedó verificada y publicada.

## Qué hay hecho
- **2.19.0** (022 y 023, publicada): traer una copia desde el alta (la mudanza, D108); la web pública en Cloudflare (`cuaderno.trastealabs.com`), que sale con cada estable (D109); licencias cerradas (`PERMISO-ADICIONAL.md`) y privacidad igual en el repo y la web; el código aligerado y `check:sobras` en el `check` (023).
- **2.18.0** (021): identificador `com.trastealabs.cuaderno`; Ajustes › Actualizaciones, que se pone al día desde las releases de GitHub con betas opcionales (D107); publicación como Tiempo (`.github/workflows/`, `tools/publicar.sh`, `firma.sha256`); repo abierto (GPL-3.0, README, PRIVACY, SECURITY, CONTRIBUTING, TERCEROS) y nada de casa en el árbol (`src/casaFuera.test.ts`).
- **2.17.0** (020): Drive con un proyecto de Google del estudio; la web entra sin secreto, con un permiso de una hora (D106).
- **2.13.0 a 2.16.0** (016 a 019): niña, niño o sin decirlo (D102); varios hijos (D103); el calendario de vacunas de cada comunidad (D104); las ayudas y los trámites del Estado y de cada comunidad (D105).
- La app: el día a día (Hoy, sueño, tomas, pañales), el Diario, Recuerdos y Álbumes (con PDF), su Ficha, Vacunas, Crecimiento, «Su desarrollo» con ideas de juego con fuente, trámites y ayudas, widget del sueño y la sincronización cifrada por Drive. El asistente (apagado de fábrica, con clave propia de Claude o Gemini) y la tortuga.
- Diseño: Cristal 1.6 (D99), con los criterios de Android (D84).

## Del usuario
- [oppo] Con la 2.21.0 en los dos (Ana, recargando la web), apuntad algo en cada uno. ¿Llega al otro? (el que siga en una versión anterior deja de sincronizar hasta actualizar, sin perder nada) · Sí, llega / No llega · recomiendo Sí, llega · 027 · 2026-12-12
- [oppo] Con la 2.20.0 y la app cerrada, que la otra persona apunte un sueño y mira si el widget cambia en un rato. Si en ColorOS no cambia nunca, mira Ajustes › Batería › actividad en segundo plano · 024 · 2026-12-04
- [oppo] En la app nueva, abre una foto grande y un PDF · 022 · 2026-12-04
- [oppo] Con la beta del 026 en los dos móviles, usadla unos días. ¿Ha salido algún aviso de sincronización o algo apuntado que no llegó? · No, todo llega / Sí, algún aviso / Algo no llegó · recomiendo No, todo llega · 026 · 2026-12-11
- [oppo] Con la beta del 026, añade un vídeo de más de 8 MB en un móvil. ¿Llega entero al otro? · Sí / Tarda pero llega / No llega · recomiendo Sí · 026 · 2026-12-11
- [oppo] Con la 2.21.0, mira un par de días lo que propone el sueño («Próxima siesta en…», la hora del widget). ¿Cuadra con lo que hace el bebé? · Sí / A veces / No · recomiendo Sí · 025 · 2026-12-10

## Pendiente
- Del 022, lo demás está hecho: la familia usa la app nueva desde el 04/12/2026, y ese día se borró el repo de antes, se retiró la web de antes, su carpeta de Drive fue a la papelera y la app de antes se desinstaló del móvil. `CLAUDE.md`, las reglas y `guard-sagrado` ya solo protegen la app nueva.
- **Enero de 2027: revisar los 20 calendarios de vacunas** (el Consejo Interterritorial aprueba el nuevo en diciembre); en septiembre, las 20 campañas. Filas en `src/content/REVISION.md`; lo que quedó sin verificar, en `docs/investigacion/vacunas-comunidades/README.md`.
- **Enero de 2027: revisar las ayudas y los trámites de cada territorio** (40 filas en `src/content/REVISION.md`; lo no verificado, en `docs/investigacion/ayudas-comunidades/README.md`).
- **Avisos de seguridad de GitHub (Dependabot), 10/12/2026:** los 32 cerrados (`npm audit` da cero). Ninguno llegaba a la APK ni a la web. 14 se fueron subiendo el `package-lock.json`; los 18 de `tar`, que solo usa la herramienta de Capacitor en el PC para desempaquetar sus plantillas, forzando tar 8 en `overrides` de `package.json`. Esa línea se quita cuando `@capacitor/cli` pida tar 8 por sí mismo.
- **Para más adelante (candidatos a encargo):**
  - **Publicar en Play Store**, después de la mudanza: una variante sin el actualizador (Google no deja que una app de la tienda se actualice sola), el AAB, la ficha y los formularios (seguridad de los datos, app de salud), y la prueba cerrada de 12 personas durante 14 días que piden las cuentas personales. Por comprobar en la consola antes de planificar.
  - **Alarmas nuevas del asistente** (atragantamiento, caídas, quemaduras, intoxicaciones): hace falta investigación nueva con `contenido-con-fuentes`.
  - Enseñar las licencias de terceros dentro de la app (Acerca de).
  - **«Cinco años»** (D78): 15.000 registros, Papelera, kit de recuperación y sincronización más robusta.
  - **008 · Leer papeles y describir fotos**: aparcado, pendiente de una decisión sobre la privacidad (las fotos saldrían al proveedor) y sobre las medicinas.
  - Revisión del contenido de enero de 2027 (D77); entra «avanzar pronto a chafado» (`content/guides/feeding.ts:163`). En la anual de 2027-11, leer la AEP y la guía de la Junta de Andalucía sobre el juego.
  - «Lo puesto · 0 dosis» en Vacunas sin ninguna puesta; una siesta suelta de madrugada sin noche no sale en «Su día»; `check:textos` no cuenta los `row__sub` escritos a mano.
  - «Empezar de cero › Con datos» en «Cuaderno dev» no libera los archivos de la siembra anterior (solo afecta al cuaderno de prueba).
  - Del 023: `formNote` de los alimentos y `points` de los alérgenos están en el contenido pero no se enseñan (enseñar o retirar); el icono `monitor_heart` ya no se usa (sale en el próximo `build:fonts`).
  - Dos tests de interfaz rozan su espera de 5 s con la máquina cargada (`EntryProposalCard.test` «Apuntar 3», que falló una vez en GitHub el 04/12/2026, y `ProposalCorrect.test` «guardar allí», que el 04/12/2026 falló con 20 s de espera: no es solo margen, hay que ver qué lo frena). Y `icons.test` «ningún import de Phosphor» (recorre todo `src/`) pasó de sus 5 s el 11/12/2026 con el PC cargado; solo, tarda 1 s: darle margen en su `describe` cuando se toque.
  - Ficheros con CRLF fuera de `src/`, `scripts/` y `.claude/hooks/`: se arreglan si se tocan.
  - Del 026: `find` de Drive devuelve el primer archivo con un nombre, y con dos pestañas a la vez puede quedar un paquete propio repetido (no se pierde nada); con la letra al 200 % el aviso «Sin conexión…» de Hoy se corta con puntos suspensivos.
  - Del 025: el resumen de un registro suelto y el asistente sobre un registro suelto enseñan la noche o siesta guardada, no la leída (la frase «Se guardará como siesta» del formulario ya se quitó).
  - Si «Elegir el fragmento» no sabe abrir un vídeo, se guarda entero aunque pase de 60 s (visto en el emulador con uno de 70 s).
  - Las cifras de Almacenamiento y el progreso de Papeles sin `Figure`; la tabla de Crecimiento con letra al 200 %; el eje de Tendencias del sueño.

## Decisiones que siguen vigentes
- **D80:** Becario manda en el método y en los modelos.
- **D81:** nunca se toca la app de la familia; se prueba con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`), en el emulador durante la construcción y en el móvil de pruebas solo para una pasada final.
- **D82, D84, D98 y D99:** Cristal (1.6) es la guía; en Android, los criterios de Android (M3).
- **D85:** el sueño en curso se ve y se para en Hoy; no hay barra del sueño.
- **D86 a D92** (`docs/decisiones/asistente.md`): la IA apagada de fábrica, sin servidor, la app calcula y el modelo redacta, ni diagnóstico ni dosis, alarmas con reglas fijas.
- **D107:** la app se actualiza desde GitHub; betas en cada cambio y estable que promociona la beta.
