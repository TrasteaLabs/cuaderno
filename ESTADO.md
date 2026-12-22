# Estado del proyecto

Actualizado: 22/12/2026 (028, 029 y 030 entregados, en la beta de la **2.23.1**; la estable publicada es la **2.21.0**)

Cuaderno se lleva con **Becario** (D80): cada encargo, en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`).

## Encargo en curso
030-auditoria · fase: entregado

**030 · Auditoría de fallos**, entregado (`docs/encargos/030-auditoria/entrega.md`), en la beta de la 2.23.1. Unos 60 fallos reproducidos y arreglados con su prueba, en las medicinas y sus avisos, la sincronización, los recuerdos, el asistente, el widget y la navegación.

## Qué hay hecho
- **2.23.1** (030, solo en beta): la auditoría de fallos.
- **2.23.0** (029, solo en beta): una sola pantalla de Sueño con Día, Semana y Evolución, la misma cifra en toda la app y en el widget, y la propuesta de la siguiente siesta rehecha (D115).
- **2.22.0** (028, solo en beta): percentiles con las tablas de la OMS por día (D114), un solo vocabulario y un solo formato en los textos, gráficas y tablas que aguantan la letra al 200 %, y si algo no se puede leer, la pantalla lo dice.
- **2.21.0** (024 a 027, estable del 12/12/2026): el widget del sueño al día con el otro móvil aunque la app esté cerrada (D110); lo que propone el sueño, coherente en toda la app (D111); la sincronización, con reintentos y un icono discreto en Hoy (D112), y la carpeta de Drive que se compacta sola (D113). Los vídeos grandes se eligen sin copiarlos antes.
- **2.19.0** (022 y 023, publicada): traer una copia desde el alta (la mudanza, D108); la web pública en Cloudflare (`cuaderno.trastealabs.com`), que sale con cada estable (D109); licencias cerradas (`PERMISO-ADICIONAL.md`) y privacidad igual en el repo y la web; el código aligerado y `check:sobras` en el `check` (023).
- **2.18.0** (021): identificador `com.trastealabs.cuaderno`; Ajustes › Actualizaciones, que se pone al día desde las releases de GitHub con betas opcionales (D107); publicación como Tiempo (`.github/workflows/`, `tools/publicar.sh`, `firma.sha256`); repo abierto (GPL-3.0, README, PRIVACY, SECURITY, CONTRIBUTING, TERCEROS) y nada de casa en el árbol (`src/casaFuera.test.ts`).
- **2.17.0** (020): Drive con un proyecto de Google del estudio; la web entra sin secreto, con un permiso de una hora (D106).
- **2.13.0 a 2.16.0** (016 a 019): niña, niño o sin decirlo (D102); varios hijos (D103); el calendario de vacunas de cada comunidad (D104); las ayudas y los trámites del Estado y de cada comunidad (D105).
- La app: el día a día (Hoy, sueño, tomas, pañales), el Diario, Recuerdos y Álbumes (con PDF), su Ficha, Vacunas, Crecimiento, «Su desarrollo» con ideas de juego con fuente, trámites y ayudas, widget del sueño y la sincronización cifrada por Drive. El asistente (apagado de fábrica, con clave propia de Claude o Gemini) y la tortuga.
- Diseño: Cristal 1.6 (D99), con los criterios de Android (D84).

## Del usuario
- [sofá] ¿Publico la 2.23.1 como estable para que os llegue a los dos móviles? · Publicar / Esperar · recomiendo Publicar · 030 · 2026-12-22
- [fuera] Pregunta al pediatra qué curvas usa, las de la OMS o las de Orbegozo · 028 · 2026-12-22
- [sofá] Si usa otras curvas, ¿qué hacemos con Crecimiento? · Seguir solo con la OMS / Apuntar también el percentil que os dé / Pedir permiso a la Fundación Orbegozo · recomiendo Apuntar también el percentil que os dé · 028 · 2026-12-22
- [sofá] «Guardar dónde se hacen los recuerdos» viene encendido en un móvil nuevo. ¿Lo dejamos así? · Dejarlo encendido / Que venga apagado · recomiendo Que venga apagado · 028 · 2026-12-22

## Pendiente
- **Enero de 2027: revisar los 20 calendarios de vacunas** (el Consejo Interterritorial aprueba el nuevo en diciembre); en septiembre, las 20 campañas. Filas en `src/content/REVISION.md`; lo que quedó sin verificar, en `docs/investigacion/vacunas-comunidades/README.md`.
- **Enero de 2027: revisar las ayudas y los trámites de cada territorio** (40 filas en `src/content/REVISION.md`; lo no verificado, en `docs/investigacion/ayudas-comunidades/README.md`).
- **Avisos de seguridad de GitHub (Dependabot), 10/12/2026:** los 32 cerrados (`npm audit` da cero). Ninguno llegaba a la APK ni a la web. 14 se fueron subiendo el `package-lock.json`; los 18 de `tar`, que solo usa la herramienta de Capacitor en el PC para desempaquetar sus plantillas, forzando tar 8 en `overrides` de `package.json`. Esa línea se quita cuando `@capacitor/cli` pida tar 8 por sí mismo. El 22/12/2026, Vite 8.3.7 (el servidor de desarrollo, abierto a la red, dejaba ejecutar código). Quedan siete de `npm audit`, solo de herramientas del PC (`plist`, `parse5`, `semver`): se van al subir `@capacitor/cli` a la 8.7.
- **Para más adelante (candidatos a encargo):**
  - **Publicar en Play Store**, después de la mudanza: una variante sin el actualizador (Google no deja que una app de la tienda se actualice sola), el AAB, la ficha y los formularios (seguridad de los datos, app de salud), y la prueba cerrada de 12 personas durante 14 días que piden las cuentas personales. Por comprobar en la consola antes de planificar.
  - **Alarmas nuevas del asistente** (atragantamiento, caídas, quemaduras, intoxicaciones): hace falta investigación nueva con `contenido-con-fuentes`.
  - Enseñar las licencias de terceros dentro de la app (Acerca de).
  - **«Cinco años»** (D78): 15.000 registros, Papelera, kit de recuperación y sincronización más robusta.
  - **008 · Leer papeles y describir fotos**: aparcado, pendiente de una decisión sobre la privacidad (las fotos saldrían al proveedor) y sobre las medicinas.
  - Revisión del contenido de enero de 2027 (D77); entra «avanzar pronto a chafado» (`content/guides/feeding.ts:163`). En la anual de 2027-11, leer la AEP y la guía de la Junta de Andalucía sobre el juego.
  - `check:textos` no cuenta los `row__sub` escritos a mano.
  - «Empezar de cero › Con datos» en «Cuaderno dev» no libera los archivos de la siembra anterior (solo afecta al cuaderno de prueba).
  - Del 023: `formNote` de los alimentos y `points` de los alérgenos están en el contenido pero no se enseñan (enseñar o retirar); el icono `monitor_heart` ya no se usa (sale en el próximo `build:fonts`).
  - `icons.test` «ningún import de Phosphor» (recorre todo `src/`) pasó de sus 5 s el 11/12/2026 con el PC cargado; solo, tarda 1 s: darle margen en su `describe` cuando se toque.
  - Ficheros con CRLF fuera de `src/`, `scripts/` y `.claude/hooks/`: se arreglan si se tocan.
  - Del 026: `find` de Drive devuelve el primer archivo con un nombre, y puede quedar un paquete propio repetido (no se pierde nada); con la letra al 200 % el aviso «Sin conexión…» de Hoy se corta con puntos suspensivos.
  - Si «Elegir el fragmento» no sabe abrir un vídeo, se guarda entero aunque pase de 60 s (visto en el emulador con uno de 70 s).
  - Las cifras de Almacenamiento y el progreso de Papeles sin `Figure`.
  - Del 027: la primera compactación contra el Drive de verdad llega una semana después de la primera foto del cuaderno con la 2.21.0; mirar entonces que la carpeta «cambios» deja de crecer.
  - Del 028: el pago único vasco por parto múltiple no aclara si se admite pasados los tres meses (preguntar en Zuzenean, 012).
  - Del 029: con dos móviles, si uno apunta un sueño sin haber recibido que el otro ya cerró el anterior, gana el último cambio (se corrige tocando el sueño en el Día). La hora propuesta está medida con bebés inventados; mirar cómo va con unos días de verdad.
  - Del 030: si una foto no está ni en el móvil ni en Drive, la copia sale sin ella y no lo dice; «Añadir otro hijo» no pregunta al salir con cambios; escribir el texto de un mes que ya tenía foto crea un segundo registro; tras cerrar la otra pestaña de la web, a veces hay que tocar «Volver a probar» dos veces.

## Decisiones que siguen vigentes
- **D80:** Becario manda en el método y en los modelos.
- **D81:** nunca se toca la app de la familia; se prueba con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`), en el emulador durante la construcción y en el móvil de pruebas solo para una pasada final.
- **D82, D84, D98 y D99:** Cristal (1.6) es la guía; en Android, los criterios de Android (M3).
- **D85:** el sueño en curso se ve y se para en Hoy; no hay barra del sueño.
- **D86 a D92** (`docs/decisiones/asistente.md`): la IA apagada de fábrica, sin servidor, la app calcula y el modelo redacta, ni diagnóstico ni dosis, alarmas con reglas fijas.
- **D107:** la app se actualiza desde GitHub; betas en cada cambio y estable que promociona la beta.
