# Calendario de revisión del contenido general

El contenido que caduca (C5, D77). Cada bloque de información general de `src/content/` con la fecha en que se revisó por última vez y el mes en que toca la siguiente. Cómo se revisa: skill `contenido-con-fuentes` §4.

- **enero**: lo que cambia con el año (los 20 calendarios de vacunas, las ayudas y los trámites de cada territorio, más los del Estado). Se revisa cada enero, aunque se revisara en otoño.
- **septiembre**: las campañas de VRS y gripe de cada territorio, que empiezan en otoño.
- **anual**: lo demás, al año de su fecha y en su mismo mes.

La fecha de cada bloque sale de su módulo (`src/content/revision.ts` la lee, nunca la copia). Esta tabla se escribe a mano y `revision.test.ts` exige que diga lo mismo: si se revisa un bloque, se cambia la fecha en su JSON o su constante **y** aquí. `node scripts/check-revision.mjs` (paso 1 de la skill `publicar`) avisa de los bloques cuyo mes ya ha pasado.

| Id | Bloque | Revisado | Cada | Próxima | De dónde sale |
|---|---|---|---|---|---|
| `vacunas-comun` | Vacunas · Común (Ministerio) | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.comun.reviewedAt` (`calendarios/comun.ts`) |
| `vacunas-andalucia` | Vacunas · Andalucía | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.andalucia.reviewedAt` (`calendarios/andalucia.ts`) |
| `vacunas-aragon` | Vacunas · Aragón | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.aragon.reviewedAt` (`calendarios/aragon.ts`) |
| `vacunas-asturias` | Vacunas · Asturias | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.asturias.reviewedAt` (`calendarios/asturias.ts`) |
| `vacunas-baleares` | Vacunas · Illes Balears | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.baleares.reviewedAt` (`calendarios/baleares.ts`) |
| `vacunas-canarias` | Vacunas · Canarias | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.canarias.reviewedAt` (`calendarios/canarias.ts`) |
| `vacunas-cantabria` | Vacunas · Cantabria | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.cantabria.reviewedAt` (`calendarios/cantabria.ts`) |
| `vacunas-castilla-la-mancha` | Vacunas · Castilla-La Mancha | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS['castilla-la-mancha'].reviewedAt` (`calendarios/castilla-la-mancha.ts`) |
| `vacunas-castilla-y-leon` | Vacunas · Castilla y León | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS['castilla-y-leon'].reviewedAt` (`calendarios/castilla-y-leon.ts`) |
| `vacunas-cataluna` | Vacunas · Cataluña | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.cataluna.reviewedAt` (`calendarios/cataluna.ts`) |
| `vacunas-comunitat-valenciana` | Vacunas · Comunitat Valenciana | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS['comunitat-valenciana'].reviewedAt` (`calendarios/comunitat-valenciana.ts`) |
| `vacunas-extremadura` | Vacunas · Extremadura | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.extremadura.reviewedAt` (`calendarios/extremadura.ts`) |
| `vacunas-galicia` | Vacunas · Galicia | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.galicia.reviewedAt` (`calendarios/galicia.ts`) |
| `vacunas-la-rioja` | Vacunas · La Rioja | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS['la-rioja'].reviewedAt` (`calendarios/la-rioja.ts`) |
| `vacunas-madrid` | Vacunas · Comunidad de Madrid | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.madrid.reviewedAt` (`calendarios/madrid.ts`) |
| `vacunas-murcia` | Vacunas · Región de Murcia | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.murcia.reviewedAt` (`calendarios/murcia.ts`) |
| `vacunas-navarra` | Vacunas · Navarra | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.navarra.reviewedAt` (`calendarios/navarra.ts`) |
| `vacunas-pais-vasco` | Vacunas · País Vasco | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS['pais-vasco'].reviewedAt` (`calendarios/pais-vasco.ts`) |
| `vacunas-ceuta` | Vacunas · Ceuta | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.ceuta.reviewedAt` (`calendarios/ceuta.ts`) |
| `vacunas-melilla` | Vacunas · Melilla | 2026-11-30 | enero | 2027-01 | `VACCINE_PLANS.melilla.reviewedAt` (`calendarios/melilla.ts`) |
| `campana-comun` | Campaña de vacunas 2026-27 · Común (Ministerio) | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.comun.campaign.reviewedAt` |
| `campana-andalucia` | Campaña de vacunas 2026-27 · Andalucía | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.andalucia.campaign.reviewedAt` |
| `campana-aragon` | Campaña de vacunas 2026-27 · Aragón | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.aragon.campaign.reviewedAt` |
| `campana-asturias` | Campaña de vacunas 2026-27 · Asturias | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.asturias.campaign.reviewedAt` |
| `campana-baleares` | Campaña de vacunas 2026-27 · Illes Balears | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.baleares.campaign.reviewedAt` |
| `campana-canarias` | Campaña de vacunas 2026-27 · Canarias | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.canarias.campaign.reviewedAt` |
| `campana-cantabria` | Campaña de vacunas 2026-27 · Cantabria | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.cantabria.campaign.reviewedAt` |
| `campana-castilla-la-mancha` | Campaña de vacunas 2026-27 · Castilla-La Mancha | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS['castilla-la-mancha'].campaign.reviewedAt` |
| `campana-castilla-y-leon` | Campaña de vacunas 2026-27 · Castilla y León | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS['castilla-y-leon'].campaign.reviewedAt` |
| `campana-cataluna` | Campaña de vacunas 2026-27 · Cataluña | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.cataluna.campaign.reviewedAt` |
| `campana-comunitat-valenciana` | Campaña de vacunas 2026-27 · Comunitat Valenciana | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS['comunitat-valenciana'].campaign.reviewedAt` |
| `campana-extremadura` | Campaña de vacunas 2026-27 · Extremadura | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.extremadura.campaign.reviewedAt` |
| `campana-galicia` | Campaña de vacunas 2026-27 · Galicia | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.galicia.campaign.reviewedAt` |
| `campana-la-rioja` | Campaña de vacunas 2026-27 · La Rioja | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS['la-rioja'].campaign.reviewedAt` |
| `campana-madrid` | Campaña de vacunas 2026-27 · Comunidad de Madrid | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.madrid.campaign.reviewedAt` |
| `campana-murcia` | Campaña de vacunas 2026-27 · Región de Murcia | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.murcia.campaign.reviewedAt` |
| `campana-navarra` | Campaña de vacunas 2026-27 · Navarra | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.navarra.campaign.reviewedAt` |
| `campana-pais-vasco` | Campaña de vacunas 2026-27 · País Vasco | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS['pais-vasco'].campaign.reviewedAt` |
| `campana-ceuta` | Campaña de vacunas 2026-27 · Ceuta | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.ceuta.campaign.reviewedAt` |
| `campana-melilla` | Campaña de vacunas 2026-27 · Melilla | 2026-11-30 | septiembre | 2027-09 | `VACCINE_PLANS.melilla.campaign.reviewedAt` |
| `ayudas-estado` | Ayudas · Estado | 2026-11-30 | enero | 2027-01 | `ESTADO.aidsReviewedAt` (`ayudas/estado.ts`) |
| `ayudas-andalucia` | Ayudas · Andalucía | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.andalucia.aidsReviewedAt` (`ayudas/andalucia.ts`) |
| `ayudas-aragon` | Ayudas · Aragón | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.aragon.aidsReviewedAt` (`ayudas/aragon.ts`) |
| `ayudas-asturias` | Ayudas · Asturias | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.asturias.aidsReviewedAt` (`ayudas/asturias.ts`) |
| `ayudas-baleares` | Ayudas · Illes Balears | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.baleares.aidsReviewedAt` (`ayudas/baleares.ts`) |
| `ayudas-canarias` | Ayudas · Canarias | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.canarias.aidsReviewedAt` (`ayudas/canarias.ts`) |
| `ayudas-cantabria` | Ayudas · Cantabria | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.cantabria.aidsReviewedAt` (`ayudas/cantabria.ts`) |
| `ayudas-castilla-la-mancha` | Ayudas · Castilla-La Mancha | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['castilla-la-mancha'].aidsReviewedAt` (`ayudas/castilla-la-mancha.ts`) |
| `ayudas-castilla-y-leon` | Ayudas · Castilla y León | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['castilla-y-leon'].aidsReviewedAt` (`ayudas/castilla-y-leon.ts`) |
| `ayudas-cataluna` | Ayudas · Cataluña | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.cataluna.aidsReviewedAt` (`ayudas/cataluna.ts`) |
| `ayudas-comunitat-valenciana` | Ayudas · Comunitat Valenciana | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['comunitat-valenciana'].aidsReviewedAt` (`ayudas/comunitat-valenciana.ts`) |
| `ayudas-extremadura` | Ayudas · Extremadura | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.extremadura.aidsReviewedAt` (`ayudas/extremadura.ts`) |
| `ayudas-galicia` | Ayudas · Galicia | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.galicia.aidsReviewedAt` (`ayudas/galicia.ts`) |
| `ayudas-la-rioja` | Ayudas · La Rioja | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['la-rioja'].aidsReviewedAt` (`ayudas/la-rioja.ts`) |
| `ayudas-madrid` | Ayudas · Comunidad de Madrid | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.madrid.aidsReviewedAt` (`ayudas/madrid.ts`) |
| `ayudas-murcia` | Ayudas · Región de Murcia | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.murcia.aidsReviewedAt` (`ayudas/murcia.ts`) |
| `ayudas-navarra` | Ayudas · Navarra | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.navarra.aidsReviewedAt` (`ayudas/navarra.ts`) |
| `ayudas-pais-vasco` | Ayudas · País Vasco | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['pais-vasco'].aidsReviewedAt` (`ayudas/pais-vasco.ts`) |
| `ayudas-ceuta` | Ayudas · Ceuta | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.ceuta.aidsReviewedAt` (`ayudas/ceuta.ts`) |
| `ayudas-melilla` | Ayudas · Melilla | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.melilla.aidsReviewedAt` (`ayudas/melilla.ts`) |
| `desarrollo` | Desarrollo | 2026-10-19 | anual | 2027-10 | `reviewedAt` de `development.json` |
| `crecimiento` | Crecimiento | 2026-12-22 | anual | 2027-12 | `source.retrievedAt` de `who-girls.json` |
| `alimentacion` | Alimentación | 2026-10-08 | anual | 2027-10 | la más antigua de `feeding.json` y `feedingPrep.json` |
| `sueno` | Sueño | 2026-10-08 | anual | 2027-10 | `reviewedAt` de `sleep.json` |
| `tramites-estado` | Trámites · Estado | 2026-11-30 | enero | 2027-01 | `PROCEDURES_REVIEWED_AT` (`procedures.ts`) |
| `tramites-andalucia` | Trámites · Andalucía | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.andalucia.proceduresReviewedAt` (`ayudas/andalucia.ts`) |
| `tramites-aragon` | Trámites · Aragón | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.aragon.proceduresReviewedAt` (`ayudas/aragon.ts`) |
| `tramites-asturias` | Trámites · Asturias | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.asturias.proceduresReviewedAt` (`ayudas/asturias.ts`) |
| `tramites-baleares` | Trámites · Illes Balears | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.baleares.proceduresReviewedAt` (`ayudas/baleares.ts`) |
| `tramites-canarias` | Trámites · Canarias | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.canarias.proceduresReviewedAt` (`ayudas/canarias.ts`) |
| `tramites-cantabria` | Trámites · Cantabria | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.cantabria.proceduresReviewedAt` (`ayudas/cantabria.ts`) |
| `tramites-castilla-la-mancha` | Trámites · Castilla-La Mancha | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['castilla-la-mancha'].proceduresReviewedAt` (`ayudas/castilla-la-mancha.ts`) |
| `tramites-castilla-y-leon` | Trámites · Castilla y León | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['castilla-y-leon'].proceduresReviewedAt` (`ayudas/castilla-y-leon.ts`) |
| `tramites-cataluna` | Trámites · Cataluña | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.cataluna.proceduresReviewedAt` (`ayudas/cataluna.ts`) |
| `tramites-comunitat-valenciana` | Trámites · Comunitat Valenciana | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['comunitat-valenciana'].proceduresReviewedAt` (`ayudas/comunitat-valenciana.ts`) |
| `tramites-extremadura` | Trámites · Extremadura | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.extremadura.proceduresReviewedAt` (`ayudas/extremadura.ts`) |
| `tramites-galicia` | Trámites · Galicia | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.galicia.proceduresReviewedAt` (`ayudas/galicia.ts`) |
| `tramites-la-rioja` | Trámites · La Rioja | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['la-rioja'].proceduresReviewedAt` (`ayudas/la-rioja.ts`) |
| `tramites-madrid` | Trámites · Comunidad de Madrid | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.madrid.proceduresReviewedAt` (`ayudas/madrid.ts`) |
| `tramites-murcia` | Trámites · Región de Murcia | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.murcia.proceduresReviewedAt` (`ayudas/murcia.ts`) |
| `tramites-navarra` | Trámites · Navarra | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.navarra.proceduresReviewedAt` (`ayudas/navarra.ts`) |
| `tramites-pais-vasco` | Trámites · País Vasco | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES['pais-vasco'].proceduresReviewedAt` (`ayudas/pais-vasco.ts`) |
| `tramites-ceuta` | Trámites · Ceuta | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.ceuta.proceduresReviewedAt` (`ayudas/ceuta.ts`) |
| `tramites-melilla` | Trámites · Melilla | 2026-11-30 | enero | 2027-01 | `AID_TERRITORIES.melilla.proceduresReviewedAt` (`ayudas/melilla.ts`) |
| `alarmas` | Señales de alarma del asistente | 2026-10-26 | anual | 2027-10 | `ALARMS_REVIEWED_AT` (`alarms.ts`) |
| `juego` | Ideas de juego | 2026-11-15 | anual | 2027-11 | `reviewedAt` de `play.json` |

## Notas

- **Vacunas**: en enero de 2027 se revisan los 20 calendarios (el Consejo Interterritorial aprueba el nuevo en diciembre). La investigación está en `docs/investigacion/vacunas-comunidades/`; su README dice lo que quedó sin verificar.
- **Crecimiento**: las tablas de la OMS (2006) no cambian; la fecha es la de la consulta. Al revisar se comprueba que la página de la OMS sigue publicando los mismos patrones. También lo de «Si no coincide con el del pediatra» (`OTHER_CURVES` en `growth.ts`, con su propia fecha).
- **Alimentación**: son dos JSON (las etapas y la preparación de la comida); cuenta la fecha más antigua. Al revisar, se ponen al día los dos.
- **Ayudas y trámites**: en enero de 2027 se revisan las ayudas y los trámites de cada territorio y los del Estado (019, D105): una fila de cada por territorio. La investigación está en `docs/investigacion/ayudas-comunidades/`; su README lista lo NO VERIFICADO y las fuentes que cambian a ritmos distintos: el manual de la AEAT de deducciones autonómicas hacia abril, las leyes autonómicas de presupuestos en diciembre y enero, y las convocatorias todo el año. Al revisar un territorio, se cambia la fecha en su fichero de `ayudas/` **y** su fila aquí.
- **Fechas de origen**: la investigación de cada bloque está en `docs/investigacion/` (vacunas, ayudas, desarrollo, alimentación, sueño, trámites). La de la fiebre y los dientes se queda allí como historia: salieron de la app en la 2.2.1 (D79).
- **Señales de alarma**: las reglas fijas del asistente (005, D89) salen a mano de `docs/investigacion/fiebre.*`; la fecha es la de la consulta de sus fuentes. No son una guía ni un registro de fiebre (D79 sigue). Al revisarlas, se vuelven a consultar las fuentes de `fiebre.json` y se repasan las listas de frases de `src/assistant/alarms.test.ts`.
- **Ideas de juego**: de 0 a 36 meses, en diez tramos (010); la investigación está en `docs/investigacion/juego.md` y `juego.json`, y `scripts/build-content.mjs` genera `play.json`. Al revisar, se vuelven a consultar las páginas de `juego.json` (CDC, NHS y AAP, más la AEP y la Junta si ya se dejan leer), se repasan las ideas y se pone al día la fecha de `meta.verified`, `play.json` y esta fila.
