---
paths:
  - "src/content/**"
  - "docs/investigacion/**"
  - "scripts/build-content.mjs"
---

# Información médica y de trámites: reglas al tocar el contenido

- Cada afirmación lleva **fuente** (id y URL), **solidez** (`consenso`, `recomendacion` u `orientativo`) y **fecha de revisión**. Lo «NO VERIFICADO» no entra en la app.
- La investigación original vive en `docs/investigacion/` (Markdown y JSON); `scripts/build-content.mjs` la convierte en contenido. No se escribe contenido a mano en `src/content/` saltándose la investigación.
- Las guías de Sueño y Alimentación son artículos (D29): cada frase declara de qué punto verificado sale (`from`) y un test de trazabilidad lo comprueba. Si cambia la investigación y una frase deja de encajar, se revisa la redacción, no el test.
- **La app nunca valora ni diagnostica**: compara con referencias publicadas y cita la fuente. Nada de «duerme poco», «fiebre alta» ni semáforos. Las comparaciones son neutras y en lenguaje llano.
- **Fuentes independientes**: la independencia de cada fuente se anota; lo comercial nunca sostiene una afirmación por sí solo.
- **Revisión**: cada bloque muestra su fecha y avisa cuando pasa de un año («Tiene más de un año: puede haber cambiado», `GuideSource`). El calendario de revisión (`src/content/REVISION.md`: vacunas, ayudas y trámites cada enero; las campañas de VRS y gripe, cada septiembre; lo demás, cada año desde su fecha) existe desde la 2.2.0 (D77), con `src/content/revision.ts` y el aviso de `scripts/check-revision.mjs` al entregar.
- Lo nuevo con contenido médico sigue el mismo camino (la fiebre y los dientes lo siguieron en la 2.2.0 y salieron en la 2.2.1, D79): investigación con fuentes → `build-content` → tests → pantalla con el bloque «Guía general». Skill `contenido-con-fuentes`.
