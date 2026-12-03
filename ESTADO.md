# Estado del proyecto

Actualizado: 03/12/2026 (repo público abierto, primera beta; 023 entregado)

Cuaderno se lleva con **Becario** (D80): cada encargo, en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`).

## Encargo en curso
023-codigo-mas-ligero · fase: entregado

Antes de la primera estable, el código se ha aligerado sin cambiar nada de lo que ve la familia: unas 330 líneas y 100 KB menos, y `check:sobras` (knip) en el `check`. Entrega: `docs/encargos/023-codigo-mas-ligero/entrega.md`. No deja nada pendiente de quien mantiene la app.

Del 022 (abrir) ya está hecho: el repo público `TrasteaLabs/cuaderno` con un solo commit, los secretos y las reglas del repo, el proyecto de Google del estudio (cliente web y Android) y la primera beta, 2.19.0-beta.1, firmada con la clave de siempre. Falta: la estable 2.19.0 y la web (`cuaderno.trastealabs.com`), la verificación de marca de Google, la ficha en la web del estudio, Play Console y la mudanza de la familia.

Es el último de siete para **hacer pública Cuaderno** (repo abierto en `TrasteaLabs`, para cualquier familia de España): 016 cualquier bebé, 017 varios hijos, 018 vacunas y 019 ayudas de todas las comunidades, 020 Drive bien hecho, 021 app abierta y 022 publicación.

## Qué hay hecho
- **2.19.0** (022, parte 1, sin publicar): traer una copia desde el alta (la mudanza, D108); la web pública en Cloudflare (`cuaderno.trastealabs.com`), que sale con cada estable (D109); licencias cerradas (`PERMISO-ADICIONAL.md`) y privacidad igual en el repo y la web; el corte preparado (`corte.md`); la ficha de Cuaderno en la rama `cuaderno-022` de `../Web`.
- **2.18.0** (021): identificador `com.trastealabs.cuaderno`; Ajustes › Actualizaciones, que se pone al día desde las releases de GitHub con betas opcionales (D107); publicación como Tiempo (`.github/workflows/`, `tools/publicar.sh`, `firma.sha256`); repo abierto (GPL-3.0, README, PRIVACY, SECURITY, CONTRIBUTING, TERCEROS) y nada de casa en el árbol (`src/casaFuera.test.ts`).
- **2.17.0** (020): Drive con un proyecto de Google del estudio; la web entra sin secreto, con un permiso de una hora (D106).
- **2.13.0 a 2.16.0** (016 a 019): niña, niño o sin decirlo (D102); varios hijos (D103); el calendario de vacunas de cada comunidad (D104); las ayudas y los trámites del Estado y de cada comunidad (D105).
- La app: el día a día (Hoy, sueño, tomas, pañales), el Diario, Recuerdos y Álbumes (con PDF), su Ficha, Vacunas, Crecimiento, «Su desarrollo» con ideas de juego con fuente, trámites y ayudas, widget del sueño y la sincronización cifrada por Drive. El asistente (apagado de fábrica, con clave propia de Claude o Gemini) y la tortuga.
- Diseño: Cristal 1.6 (D99), con los criterios de Android (D84).

## Pendiente
- **Para el 022, parte 2** (con quien mantiene la app): seguir `abrir.md` (clave fuera del PC, proyecto de Google, corte y repo `TrasteaLabs/cuaderno`, secretos, reactivar los flujos de GitHub, primera beta, estable y web, la ficha de `../Web`, Play Console) y después `mudanza.md` con la familia. Antes del paso 1 de la mudanza, mirar en el móvil de la familia que la app de antes deja guardar la copia en Descargas o Drive (el emulador no lo dejó probar).
- **Enero de 2027: revisar los 20 calendarios de vacunas** (el Consejo Interterritorial aprueba el nuevo en diciembre); en septiembre, las 20 campañas. Filas en `src/content/REVISION.md`; lo que quedó sin verificar, en `docs/investigacion/vacunas-comunidades/README.md`.
- **Enero de 2027: revisar las ayudas y los trámites de cada territorio** (40 filas en `src/content/REVISION.md`; lo no verificado, en `docs/investigacion/ayudas-comunidades/README.md`).
- **Para más adelante (candidatos a encargo):**
  - **Alarmas nuevas del asistente** (atragantamiento, caídas, quemaduras, intoxicaciones): hace falta investigación nueva con `contenido-con-fuentes`.
  - Enseñar las licencias de terceros dentro de la app (Acerca de).
  - **«Cinco años»** (D78): 15.000 registros, Papelera, kit de recuperación y sincronización más robusta.
  - **008 · Leer papeles y describir fotos**: aparcado, pendiente de una decisión sobre la privacidad (las fotos saldrían al proveedor) y sobre las medicinas.
  - Revisión del contenido de enero de 2027 (D77); entra «avanzar pronto a chafado» (`content/guides/feeding.ts:163`). En la anual de 2027-11, leer la AEP y la guía de la Junta de Andalucía sobre el juego.
  - «Lo puesto · 0 dosis» en Vacunas sin ninguna puesta; una siesta suelta de madrugada sin noche no sale en «Su día»; `check:textos` no cuenta los `row__sub` escritos a mano.
  - «Empezar de cero › Con datos» en «Cuaderno dev» no libera los archivos de la siembra anterior (solo afecta al cuaderno de prueba).
  - Del 023: `formNote` de los alimentos y `points` de los alérgenos están en el contenido pero no se enseñan (enseñar o retirar); el icono `monitor_heart` ya no se usa (sale en el próximo `build:fonts`).
  - Ficheros con CRLF fuera de `src/`, `scripts/` y `.claude/hooks/`: se arreglan si se tocan.
  - Las cifras de Almacenamiento y el progreso de Papeles sin `Figure`; la tabla de Crecimiento con letra al 200 %; el eje de Tendencias del sueño.

## Decisiones que siguen vigentes
- **D80:** Becario manda en el método y en los modelos.
- **D81:** nunca se toca la app de la familia; se prueba con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`), en el emulador durante la construcción y en el móvil de pruebas solo para una pasada final.
- **D82, D84, D98 y D99:** Cristal (1.6) es la guía; en Android, los criterios de Android (M3).
- **D85:** el sueño en curso se ve y se para en Hoy; no hay barra del sueño.
- **D86 a D92** (`docs/decisiones/asistente.md`): la IA apagada de fábrica, sin servidor, la app calcula y el modelo redacta, ni diagnóstico ni dosis, alarmas con reglas fijas.
- **D107:** la app se actualiza desde GitHub; betas en cada cambio y estable que promociona la beta.
