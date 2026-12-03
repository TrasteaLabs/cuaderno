# Calendarios de vacunación infantil por territorio (España, 2026)

Investigación para que la app traiga, al hacerse pública, el calendario de las 17 comunidades autónomas y de Ceuta y Melilla. Leído entre el 29 y el 30 de noviembre de 2026, solo en fuentes oficiales (consejerías, servicios de salud, boletines). Método y reglas: `.claude/skills/contenido-con-fuentes/SKILL.md` y `docs/investigacion/vacunas.md`. Un fichero por territorio, más `comun.md` (la base de comparación).

Lo marcado «NO VERIFICADO» en cada fichero no debe entrar en la app.

## Resumen

«Diferencias» cuenta las diferencias de pauta con el calendario común CISNS 2026 que da cada fichero (dosis de más, edades distintas, vacunas que el común no trae, rescates más amplios). No cuenta las incoherencias internas de una fuente, que van aparte.

| Territorio | Fichero | Fuente principal | Año | Solidez | Diferencias |
|---|---|---|---|---|---|
| Común (CISNS) | `comun.md` | Ministerio de Sanidad, PDF aprobado el 12/12/2025 | 2026 | oficial vigente | – |
| Andalucía | `andalucia.md` | Instrucción DGSPyOF-1/2026 y cartel (Andavac) | 2026 | oficial vigente | 8 |
| Aragón | `aragon.md` | Orden SAN/1023/2024 (BOA); página oficial actualizada en agosto de 2026 | 2024, vigente en 2026 | oficial vigente (*) | 8 |
| Asturias | `asturias.md` | Resolución de 19/02/2025 (BOPA 43) y Circular 6/2026 | 2025, actualizado en 2026 | oficial vigente (*) | 9 (+1 incoherencia) |
| Illes Balears | `baleares.md` | Calendario 2026 V2 de la Conselleria (sin boletín) | 2026 | oficial vigente | 6 |
| Canarias | `canarias.md` | Orden de 22/06/2026 (BOC 140) | 2026 | oficial vigente | 9 |
| Cantabria | `cantabria.md` | Presentación oficial de la Consejería (Genially) | 2026 | oficial vigente | 6 (+1 nota) |
| Castilla y León | `castilla-y-leon.md` | Orden SAN/209/2026 (BOCyL 06/03/2026) | 2026 | oficial vigente | 6 |
| Castilla-La Mancha | `castilla-la-mancha.md` | Resolución de 14/11/2025 (DOCM 24/11/2025) y documento técnico 2026 | 2026 | oficial vigente | 5 |
| Cataluña | `cataluna.md` | Canal Salut: «Calendari vigent el 2026» es el de 2025 (Ordre SLT/261/2024) | 2025, vigente en 2026 | oficial vigente (*) | 4 |
| Comunitat Valenciana | `comunitat-valenciana.md` | Resoluciones de 13/03/2026 y 06/10/2026 (DOGV) | 2026 | oficial vigente | 7 |
| Extremadura | `extremadura.md` | Resolución publicada en el DOE n.º 18 (28/01/2026) | 2026 | oficial vigente | 6 |
| Galicia | `galicia.md` | Instrucción 1/2026 (en vigor desde 01/06/2026) | 2026 | oficial vigente | 7 |
| Madrid | `madrid.md` | Documento técnico y cartel 2026 de la D. G. de Salud Pública (sin orden en BOCM) | 2026 | oficial vigente | 4 |
| Región de Murcia | `murcia.md` | Orden en el BORM n.º 225 (29/09/2026, en vigor el 30/09/2026) | 2026 | oficial vigente | 8 |
| Navarra | `navarra.md` | Tabla del ISPLN (marzo de 2026); orden foral de 2026 sin localizar | 2026 | oficial vigente | 5 |
| País Vasco | `pais-vasco.md` | «Calendario vacunal infantil 2026», Departamento de Salud | 2026 | oficial vigente | 6 |
| La Rioja | `la-rioja.md` | Cartel de junio de 2024 que la Consejería da por vigente, más documento de cohortes de julio de 2026 | 2024, completado en 2026 | oficial vigente (*) | 6 |
| Ceuta | `ceuta.md` | «Calendario vacunal 2025», Consejería de Sanidad (INGESA no publica uno propio) | 2025 | **oficial pero de otro año** | 5 (+1 contradicción) |
| Melilla | `melilla.md` | Orden 3567 de 09/12/2025 (BOME 6335, «a partir de 2026») | 2026 | oficial vigente | 9 |

(*) La norma o el cartel es de un año anterior, pero el propio organismo dice en su web que es el que rige en 2026. Así se ha clasificado como vigente. Si se prefiere un criterio estricto («el documento dice 2026»), estos cuatro pasarían a «oficial pero de otro año».

Calendario 2027: ninguno publicado a fecha 2026-11-30, tampoco el común. El Consejo Interterritorial suele aprobarlo en diciembre: toca revisarlo todo en enero de 2027. El buscador web se agotó durante el trabajo, así que el 2027 no se buscó a fondo en cada territorio; se comprobaron las páginas oficiales.

Comprobación de lo que ya trae la app (`src/content/vaccines.ts`): el común y el de Andalucía siguen siendo los vigentes y **coinciden en todas sus dosis**. La app no recoge rescates de adolescentes ni algunos productos, pero no tiene errores (detalle en `comun.md` y `andalucia.md`).

## Lo que quedó «NO VERIFICADO»

No hay ningún territorio sin fuente oficial. Lo que falta son piezas sueltas:

- **Ceuta, el calendario 2026 entero.** Solo está publicado el de 2025. Además, ese documento se contradice: pone MenB en la casilla de los 12 años y su nota no, y la nota del MenACWY dice 2-4 meses mientras la tabla dice 4-12. La campaña de VRS 2026-27 tampoco está. La de gripe sí (desde el 30/10/2026, de 6 meses a 4 años).
- **Campañas de VRS 2026-27 sin documento oficial:** Asturias (solo está la de 2025-26), Castilla-La Mancha, Extremadura (las páginas del SES dan 404), Murcia (Murciasalud pide un CAPTCHA, que no se resuelve) y Melilla. En Comunitat Valenciana falta la fecha de inicio y el producto («anticuerpos monoclonales»).
- **Campañas de gripe 2026-27 con huecos:** Asturias (fechas), Castilla-La Mancha (la edad de la intranasal sale solo de una nota de prensa oficial del Gobierno regional), Extremadura (solo nota de prensa), Murcia (CAPTCHA), País Vasco (fechas e intranasal), Galicia (qué vacuna a cada edad) y Melilla.
- **Productos que no nombra la fuente:** el rotavirus en Aragón y Canarias (no se sabe si son 2 o 3 dosis) y en Navarra («RV1»). La valencia del neumococo en Cataluña, Extremadura y Navarra. Las marcas en Cataluña, Madrid, Murcia y País Vasco.
- **Normas de boletín sin leer o sin localizar:** el texto de la Ordre SLT/261/2024 de Cataluña (Scientia Salut tiene un filtro antibots), la orden de Cantabria, la orden foral de 2026 de Navarra y si Aragón tiene una orden posterior a la de 2024.
- **Incoherencias entre fuentes oficiales:** en Asturias, la tabla del BOPA no pone VNC a los 6 meses y el cartel y la circular sí. En Canarias, la página dice «orden de 20 de junio» y el BOC dice 22 (se toma el BOC). En Cantabria, la página 2 de la presentación sigue titulada 2025.
- **Otras:** en Melilla, si la nota del VRS se refiere a la edad o a la fecha de nacimiento, y cuántas dosis de VPH pone. En Madrid, una nota sobre la hexavalente (22/05/2026) de la que solo se vio el título.

## Lo que se repite (para orientarse)

- **Neumococo 3+1 (2, 4, 6 y 11 meses, VNC20):** Andalucía, Aragón, Asturias, Baleares, Canarias, Cantabria, Castilla y León, Castilla-La Mancha, Comunitat Valenciana, Extremadura, Galicia, Murcia, Ceuta y Melilla. Siguen la tabla 2-4-11 del común Cataluña, Navarra y País Vasco (sin decir la valencia) y Madrid y La Rioja (con VNC15).
- **MenACWY a los 4 y 12 meses en lugar de MenC:** casi todos. Cataluña, Madrid y Navarra ponen MenC a los 4 meses y MenACWY a los 12.
- **Rotavirus de 3 dosis fijas (RotaTeq, 2-4-6 meses):** Asturias, Baleares, Cantabria, Castilla-La Mancha, Extremadura, Murcia y País Vasco. Castilla y León pone las 3 a los 2, 3 y 4 meses. Andalucía, Galicia, Madrid, Navarra, La Rioja y Ceuta ponen 2 dosis (Rotarix/RV1). En la Comunitat Valenciana, Cataluña y Melilla depende de la vacuna.
- **Gripe por encima de los 59 meses:** hasta 5 años en Canarias y Extremadura (calendario), 7 en Madrid y Castilla-La Mancha, 8 en Cantabria, 10 en Baleares, 11 en Aragón, Castilla y León, Galicia y Murcia, 13 en Asturias y La Rioja, 17 en Melilla, y de 6 a 71 meses en la Comunitat Valenciana.
- **Hepatitis A:** sistemática en Cataluña (15 meses y 6 años), Ceuta y Melilla (15 y 24 meses). En Aragón y Navarra solo para grupos de origen concreto, y en Canarias para viajeros.

## Dudas de modelado para la app

1. **Calendarios que dependen de la fecha de nacimiento.** Hay cambios por cohorte: el rotavirus solo para los nacidos desde 2024 o 2025, según el territorio; el neumococo 3+1 para los nacidos desde el 1/3/2024 en Asturias; el MenACWY con fecha de corte, y la 2.ª de triple vírica adelantada solo para los nacidos desde 2024 en Galicia. Así, dos bebés de la misma comunidad pueden tener calendarios distintos. El modelo de hoy (`ageMonths` y nada más) no lo expresa: haría falta una condición `bornFrom` / `bornUntil` por dosis, o un calendario por cohorte.
2. **Calendarios que cambian a mitad de año.** La Comunitat Valenciana añadió MenB a los 12 años en octubre de 2026, Galicia cambió el 1 de junio y Murcia el 30 de septiembre. El plan necesitaría una fecha de vigencia («desde»), y no solo un año.
3. **Campañas de temporada separadas del calendario.** El VRS tiene una ventana de nacimiento distinta en cada territorio y cada temporada: de abril a marzo casi siempre, de abril a agosto y de septiembre a marzo en Cataluña, de julio a enero en Navarra, y rescate solo desde el 1 de julio en País Vasco. La gripe tiene un tope de edad que cambia cada campaña, y a veces el calendario dice una edad y la campaña otra (Castilla-La Mancha, Extremadura, Madrid). Conviene un bloque «campaña 2026-27» por territorio, con su propia fecha de revisión (septiembre u octubre), aparte del calendario anual.
4. **Pautas alternativas según el producto.** El rotavirus va en 2 o 3 dosis según la vacuna (la app ya lo resuelve con `optional`). En Andalucía, la pauta de los 6 años es DTPa-VPI o Tdpa según la pauta que se recibió de bebé. En Castilla y León, la gripe es inyectada o intranasal según la edad.
5. **Dosis con rango de edad o por curso escolar, no por mes.** «Entre 2 y 4 años» (Comunitat Valenciana), «5-6 años», «11-12 años, 6.º de Primaria» (Cataluña, Murcia, La Rioja) o «dosis por cohorte aunque no haya cumplido la edad» (Andalucía). Haría falta una edad mínima y una máxima, o una nota que diga que va por curso. Para avisar, se puede usar la edad de inicio.
6. **Dosis solo para grupos concretos.** La hepatitis B al nacer (madre portadora), la hepatitis A por origen o por viaje, y los rescates de 13 a 25 años. Encajan como nota o como `optional`, no como dosis del calendario general que la app avise por edad.
7. **Territorios con fuente débil.** Ceuta (2025 y con contradicciones) y los cuatro marcados con (*). Hay que decidir si se muestran con un aviso de «calendario publicado en 2025» o si se usa el común con un aviso.
8. **Revisión anual multiplicada por 19.** `src/content/REVISION.md` tiene hoy dos filas de vacunas. Pasaría a 19 o 20, y en enero de 2027 habrá cambios en la mayoría.
