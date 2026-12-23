# Estado del proyecto

Actualizado: 23/12/2026 (la estable publicada es la **2.23.2**; en `main`, la 2.23.3, que no cambia nada en la app)

Cuaderno se lleva con **Becario** (D80): cada encargo, en `docs/encargos/<NNN-nombre>/` (`plan.md` y `entrega.md`).

## Encargo en curso
Ninguno. El último, el 030 (auditoría de fallos), está entregado en la 2.23.2.

## Qué hay hecho
- **La app**: el día a día (Hoy, sueño, alimentación, medicación), el Diario, Recuerdos y Álbumes (con PDF), su Ficha, Vacunas, Crecimiento, «Su desarrollo» con ideas de juego con fuente, trámites y ayudas, el widget del sueño y la sincronización cifrada por Drive. El asistente (apagado de fábrica, con clave propia) y la tortuga.
- **Para cualquier familia de España**: niña, niño o sin decirlo (D102), varios hijos (D103), y las vacunas, ayudas y trámites de cada comunidad (D104, D105).
- **Abierta**: repo público con GPL-3.0, la APK en las releases de GitHub, que avisa de las versiones nuevas y se actualiza desde Ajustes (D107), y la web en `cuaderno.trastealabs.com`, que sale con cada estable (D109).
- **Lo último**: los percentiles con las tablas de la OMS por día (D114), el sueño en una sola pantalla (D115) y la auditoría de fallos (030).
- **Diseño**: Cristal 1.6 (D99), con los criterios de Android (D84).

El detalle de cada versión está en las entregas de `docs/encargos/` y en las releases de GitHub.

## Del usuario
- [oppo] En la app publicada (2.23.2), ¿acierta Sueño con la siguiente siesta tras unos días de verdad, y se ven bien los percentiles y el aviso de una medicina? · Todo bien / Algo falla · 030 · 2026-12-23
- [sofá] `docs/PRODUCTO.md` aún define Cuaderno como «una app Android privada para la familia». ¿Lo cambio a «una app para la familia de un bebé, en Android y en la web, abierta a cualquier familia de España»? · Sí / No · recomiendo Sí · repaso · 2026-12-23
- [sofá] ¿Borro las 62 APK antiguas de `entregas/` (de la 0.1 a la 2.12, 0,9 GB)? Son de la app con el identificador viejo, que ya no se usa. · Borrarlas / Guardarlas · recomiendo Borrarlas · repaso · 2026-12-23

## Pendiente
- **Enero de 2027: revisar los 20 calendarios de vacunas** (el Consejo Interterritorial aprueba el nuevo en diciembre); en septiembre, las 20 campañas. Filas en `src/content/REVISION.md`; lo que quedó sin verificar, en `docs/investigacion/vacunas-comunidades/README.md`.
- **Enero de 2027: revisar las ayudas y los trámites de cada territorio** (40 filas en `src/content/REVISION.md`; lo no verificado, en `docs/investigacion/ayudas-comunidades/README.md`). Entra también «avanzar pronto a chafado» (`src/content/guides/feeding.ts:163`).
- **Avisos de seguridad (`npm audit`), al 23/12/2026:** siete, solo de herramientas del PC; ninguno llega a la APK ni a la web. `npm audit fix` arregla `parse5` y `semver` y sube `@capacitor/cli` a la 8.7.2; con ella se puede quitar el `overrides` de tar en `package.json`, porque ya pide tar 8. Quedan `plist` y los que dependen de él hasta que Capacitor pida plist 5.
- **Para más adelante (candidatos a encargo):**
  - **Publicar en Play Store**: una variante sin el actualizador (Google no deja que una app de la tienda se actualice sola), el AAB, la ficha y los formularios (seguridad de los datos, app de salud), y la prueba cerrada de 12 personas durante 14 días que piden las cuentas personales. Por comprobar en la consola antes de planificar.
  - **Alarmas nuevas del asistente** (atragantamiento, caídas, quemaduras, intoxicaciones): hace falta investigación nueva con `contenido-con-fuentes`.
  - **«Cinco años»** (D78): 15.000 registros, Papelera, kit de recuperación y sincronización más robusta.
  - **008 · Leer papeles y describir fotos**: aparcado, pendiente de una decisión sobre la privacidad (las fotos saldrían al proveedor) y sobre las medicinas.
  - Enseñar las licencias de terceros dentro de la app (Acerca de).
- **Cabos sueltos:**
  - En Hoy, con un móvil estrecho, el punto del aviso de «Pendiente» deja un hueco muy ancho a la izquierda del texto (se ve en `docs/capturas/hoy.png`).
  - El icono `monitor_heart` ya no se usa (sale en el próximo `build:fonts`).
  - Revisión anual de 2027-11: leer la AEP y la guía de la Junta de Andalucía sobre el juego.
  - `check:textos` no cuenta los `row__sub` escritos a mano.
  - Del 023: `formNote` de los alimentos y `points` de los alérgenos están en el contenido pero no se enseñan (enseñar o retirar).
  - Ficheros con CRLF fuera de `src/`, `scripts/` y `.claude/hooks/`: se arreglan si se tocan.
  - Las cifras de Almacenamiento y el progreso de Papeles sin `Figure`.
  - Del 026: `find` de Drive devuelve el primer archivo con un nombre, y puede quedar un paquete propio repetido (no se pierde nada).
  - Del 027: la primera compactación contra el Drive de verdad llega una semana después de la primera foto del cuaderno con la 2.21.0; mirar entonces que la carpeta «cambios» deja de crecer.
  - Del 028: el pago único vasco por parto múltiple no aclara si se admite pasados los tres meses (preguntar en Zuzenean, 012).
  - Del 029: con dos móviles, si uno apunta un sueño sin haber recibido que el otro ya cerró el anterior, gana el último cambio (se corrige tocando el sueño en el Día).

## Decisiones que siguen vigentes
- **D80:** Becario manda en el método y en los modelos.
- **D81:** nunca se toca la app de la familia; se prueba con «Cuaderno dev» (`com.trastealabs.cuaderno.dev`), en el emulador durante la construcción y en el móvil de pruebas solo para una pasada final.
- **D82, D84, D98 y D99:** Cristal (1.6) es la guía; en Android, los criterios de Android (M3).
- **D85:** el sueño en curso se ve y se para en Hoy; no hay barra del sueño.
- **D86 a D92** (`docs/decisiones/asistente.md`): la IA apagada de fábrica, sin servidor, la app calcula y el modelo redacta, ni diagnóstico ni dosis, alarmas con reglas fijas.
- **D107:** la app se actualiza desde GitHub; betas en cada cambio y estable que promociona la beta.
