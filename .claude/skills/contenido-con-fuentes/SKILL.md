---
name: contenido-con-fuentes
description: Cómo añadir o revisar información médica, de desarrollo, alimentación, sueño, vacunas, trámites o ayudas en Cuaderno. Úsala siempre que una tarea necesite contenido general nuevo (un tema de salud, un calendario de vacunas nuevo) o la revisión anual del existente.
---

# Contenido con fuentes

La app nunca valora ni diagnostica: compara con referencias publicadas y cita la fuente. Lo «NO VERIFICADO» no entra. Este es el camino, sin atajos.

## 1. Investigar en `docs/investigacion/`

- Un Markdown por tema (`fiebre.md`) con la pregunta guía, las fuentes consultadas y, por cada afirmación: texto, fuente (organismo, documento, URL, fecha), **solidez** (`consenso` si lo dicen varias guías oficiales; `recomendacion` si lo dice una; `orientativo` si la evidencia es débil o hay desacuerdo) y **si la fuente es independiente** (lo comercial nunca sostiene una afirmación por sí solo).
- Fuentes de primer orden: AEP, Ministerio de Sanidad, Junta de Andalucía (Andavac, PAI), OMS, AESAN, CDC, AASM, NHS, ESPGHAN, EAACI. Un blog, una app o una marca no son fuente.
- Lo que no encaja o no se encuentra se anota como «NO VERIFICADO» y se queda fuera de la app.
- Un JSON hermano (`fiebre.json`) con las afirmaciones verificadas, id por afirmación, fuente y fecha de revisión: es lo que lee `scripts/build-content.mjs`.

## 2. Convertir en contenido

- `node scripts/build-content.mjs` genera los JSON de `src/content/` (sueño, alimentación, preparación de alimentos, desarrollo e ideas de juego). No se editan a mano.
- El contenido en `.ts` (vacunas, trámites, ayudas, reglas de alimentos) se escribe a mano desde la investigación verificada, con la fuente y la fecha de verificación en su cabecera, como `src/content/vaccines.ts`.
- Si es una guía en forma de artículo (D29), cada frase declara su `from` (id de la afirmación) y el test de trazabilidad comprueba que ninguna frase sale sin punto y ningún punto verificado se queda fuera.
- Fecha de revisión y organismo en cada bloque; la app avisa a los 12 meses.

## 3. Mostrar

- En pantalla, siempre dentro del bloque «Guía general» (`GuideBlock`, `GuideSource`), visualmente distinto de los datos de ella, con fuentes plegadas y fecha.
- Comparaciones neutras y en lenguaje llano: «Ha dormido 13 h 20 min. La AASM recomienda entre 12 y 16 h a su edad». Nunca «duerme poco», «fiebre alta» ni semáforos.
- Lo orientativo lleva su etiqueta.

## 4. Revisión anual

El calendario está en `src/content/REVISION.md` (D77): cada bloque con su fecha y el mes de su próxima revisión. Cada enero, los 20 calendarios de vacunas y las ayudas y los trámites del Estado y de cada territorio. Cada septiembre, las campañas de VRS y gripe. Cada año desde su fecha, lo demás (desarrollo, juego, crecimiento, alimentación, sueño y las señales de alarma del asistente). Al revisar, se actualiza la fecha en el JSON o la constante del bloque aunque no cambie nada, **y la fila de `REVISION.md`** (`src/content/revision.test.ts` exige que coincidan), y se anota en `ESTADO.md`. Un bloque nuevo entra en `CONTENT_BLOCKS` (`src/content/revision.ts`) y en la tabla. `node scripts/check-revision.mjs` avisa de lo que ha pasado su mes (lo pasa la skill `publicar`); en la app, `isStale` (`src/domain/stale.ts`) pone el aviso de «Tiene más de un año» y Ajustes › Acerca de dice entre qué fechas se revisaron y cuándo toca la próxima.

## 5. Antes de dar la tarea por hecha

- `npm test` en verde (incluido el test de trazabilidad).
- `docs/DECISIONES.md` si hubo que decidir qué entra y qué no.
- Lectura final de cada frase nueva en la pantalla: ¿compara o valora? Si valora, se reescribe.
