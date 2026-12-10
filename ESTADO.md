# Estado del proyecto

Actualizado: 10/12/2026 (2.19.3 publicada, 2.20.0 en beta; la familia, en la app nueva)

Cuaderno se lleva con **Becario** (D80): cada encargo, en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`).

## Encargo en curso
024-widget-al-dia · fase: entregado

**024 · El widget del sueño, al día con el otro móvil**, entregado (`docs/encargos/024-widget-al-dia/entrega.md`), en la **2.20.0** (beta). Con la sincronización conectada, el Android mira Drive cada 15 min con la app cerrada, baja lo del otro móvil (solo registros) y repinta el widget (D110). Probado en el emulador, también corriendo solo sin forzarlo.

**10/12/2026, en la beta de la 2.20.0:** los vídeos vuelven a poder añadirse en Android. El selector de archivos se vaciaba nada más elegir y el WebView actual le quitaba al vídeo el permiso de lectura mientras esperaba su fragmento; ahora se vacía antes de abrir (`src/ui/filePicker.ts`, también al traer una copia). Probado en el emulador con un vídeo corto; el 4K largo quedó sin probar.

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
- [oppo] Con la 2.20.0 y la app cerrada, que la otra persona apunte un sueño y mira si el widget cambia en un rato. Si en ColorOS no cambia nunca, mira Ajustes › Batería › actividad en segundo plano · 024 · 2026-12-04
- [oppo] En la app nueva, abre una foto grande y un PDF · 022 · 2026-12-04
- [oppo] Actualiza a la última beta (Ajustes › Actualizaciones) y añade un vídeo a un momento, uno corto y uno de más de un minuto. ¿Se guardan? (sí / no, y qué dice) · vídeos · 2026-12-10
- [decidir] Las siestas que propone «Sueño de hoy» no son fiables con un bebé pequeño (detalle en Pendiente). ¿Se rehace con un encargo, se esconden hasta entonces o se deja? · sueño · 2026-12-10

## Pendiente
- Del 022, lo demás está hecho: la familia usa la app nueva desde el 04/12/2026, y ese día se borró el repo de antes, se retiró la web de antes, su carpeta de Drive fue a la papelera y la app de antes se desinstaló del móvil. `CLAUDE.md`, las reglas y `guard-sagrado` ya solo protegen la app nueva.
- **Enero de 2027: revisar los 20 calendarios de vacunas** (el Consejo Interterritorial aprueba el nuevo en diciembre); en septiembre, las 20 campañas. Filas en `src/content/REVISION.md`; lo que quedó sin verificar, en `docs/investigacion/vacunas-comunidades/README.md`.
- **Enero de 2027: revisar las ayudas y los trámites de cada territorio** (40 filas en `src/content/REVISION.md`; lo no verificado, en `docs/investigacion/ayudas-comunidades/README.md`).
- **El sueño que propone la app (revisado el 10/12/2026, sin tocar el código).** Con dos semanas inventadas de un bebé de dos meses: (1) `usualNaps` (`src/domain/sleepArc.ts`) agrupa las siestas encadenando las que empiezan a menos de 75 min, y con horas que se mueven cada día las junta todas en una sola «siesta habitual» (de 09:00 a 15:51), de ahí «Próxima siesta en 1 h – 7 h 50»; (2) en cuanto hay una siesta hoy, la da por hecha y pasa a «Noche en 6–10 h» a media mañana; (3) mira solo el reloj, no cuánto lleva despierta; (4) noche o siesta se decide por hora fija (de 19:00 a 04:59, `classifySleep`), así que un trozo de noche que empieza a las 05:30 es «siesta» y una siesta larga a las 19:30 es «noche»: su ritmo sale con dormirse 19:30–23:00 y despertarse 05:30–06:30. Propuesta: estimar por el rato despierta según la hora del día (ya se calcula en `awakeIntervals`), callar si el rango es ancho y decidir la noche por sus propias noches. Cambia D30: va por encargo.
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
  - Dos tests de interfaz rozan su espera de 5 s con la máquina cargada (`EntryProposalCard.test` «Apuntar 3», que falló una vez en GitHub el 04/12/2026, y `ProposalCorrect.test` «guardar allí», que el 04/12/2026 falló con 20 s de espera: no es solo margen, hay que ver qué lo frena).
  - Ficheros con CRLF fuera de `src/`, `scripts/` y `.claude/hooks/`: se arreglan si se tocan.
  - Las cifras de Almacenamiento y el progreso de Papeles sin `Figure`; la tabla de Crecimiento con letra al 200 %; el eje de Tendencias del sueño.

## Decisiones que siguen vigentes
- **D80:** Becario manda en el método y en los modelos.
- **D81:** nunca se toca la app de la familia; se prueba con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`), en el emulador durante la construcción y en el móvil de pruebas solo para una pasada final.
- **D82, D84, D98 y D99:** Cristal (1.6) es la guía; en Android, los criterios de Android (M3).
- **D85:** el sueño en curso se ve y se para en Hoy; no hay barra del sueño.
- **D86 a D92** (`docs/decisiones/asistente.md`): la IA apagada de fábrica, sin servidor, la app calcula y el modelo redacta, ni diagnóstico ni dosis, alarmas con reglas fijas.
- **D107:** la app se actualiza desde GitHub; betas en cada cambio y estable que promociona la beta.
