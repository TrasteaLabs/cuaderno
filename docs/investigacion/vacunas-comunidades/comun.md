# Calendario común (CISNS): comprobación de vigencia 2026

Este fichero no es un territorio: es la base con la que se comparan los 19. Comprueba que el calendario común que trae la app (`src/content/vaccines.ts`, plan `comun`) sigue siendo el vigente.

## Fuentes
- Ministerio de Sanidad · «Calendario común de vacunación e inmunización a lo largo de toda la vida. Calendario recomendado año 2026» · https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/docs/CalendarioVacunacion_Todalavida.pdf · aprobado por el Consejo Interterritorial del SNS el 12/12/2025, documento fechado en diciembre de 2025 (PDF creado el 19/12/2025) · leído entero (4 páginas): 2026-11-30. Esta vez el PDF sí se descargó directamente de sanidad.gob.es.
- Página del Ministerio: https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/home.htm · a 2026-11-30 sigue titulada «Calendario de vacunación a lo largo de toda la vida 2026» y enlaza ese mismo PDF.
- Índice de calendarios de las comunidades: https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/calendario/Calendario_CCAA.htm (consultado 2026-11-30).

## Solidez
oficial vigente: es el calendario de 2026 en la fuente del Ministerio, y no hay otro publicado después.

## Calendario 0–18 años
| Edad | Vacuna o inmunización | Dosis | Producto/tipo |
|---|---|---|---|
| Prenatal | dTpa (desde la semana 27, mejor la 27 o la 28); gripe y COVID-19 en temporada | Para la madre | – |
| 0 meses | VRS | 1, en su primera temporada | Anticuerpo monoclonal |
| 0 meses | Hepatitis B, solo si la madre es AgHBs+ o no está vacunada y no se cribó; con inmunoglobulina en las primeras 24 h | Pauta 0-2-4-11 | – |
| 2 meses | Hexavalente (DTPa-VPI-Hib-HB), neumococo, MenB, rotavirus | 1.ª | VNC |
| 4 meses | Hexavalente, neumococo, MenB, MenC, rotavirus | 2.ª (MenC 1.ª) | – |
| 6 meses | Rotavirus (según la vacuna); empieza la gripe | – | – |
| 6–59 meses | Gripe | 1 por temporada | – |
| 11 meses | Hexavalente, neumococo | 3.ª | – |
| 12 meses | Triple vírica, MenB, MenC | TV 1.ª, MenB 3.ª, MenC 2.ª | – |
| 15 meses | Varicela | 1.ª | – |
| 3–4 años | Triple vírica, varicela | 2.ª | – |
| 6 años | DTPa-VPI | Refuerzo | Los vacunados a 2, 4, 6 y 18 meses reciben dTpa sin VPI |
| 12 años | VPH (chicos y chicas), MenACWY | 1 dosis cada una | MenACWY solo si no la recibió desde los 10 años |
| 14 años | Td | Refuerzo | – |
| 12–18 años | Rescate: VPH (1 dosis) y MenACWY a no vacunados; hepatitis B (0-1-6) y varicela (2 dosis) a susceptibles | – | – |

Notas del propio PDF: rotavirus desde las 6 semanas, «pauta según ficha técnica de la vacuna utilizada»; neumococo desde los 2 meses, «pauta según ficha técnica»; la tabla marca VNC a 2, 4 y 11 meses (con la cuarta casilla en la fila, que el texto extraído no deja ubicar). La edad puede variar un poco en los programas escolares. Las edades de gripe, COVID-19 y VRS de cada temporada van en documentos aparte.

## Diferencias con `src/content/vaccines.ts` (plan `comun`)
Ninguna en las dosis. La app recoge lo mismo, con dos simplificaciones que no son errores:
1. No recoge los rescates de 12 a 18 años (VPH, MenACWY, hepatitis B, varicela): son para no vacunados.
2. La nota del VRS dice «de octubre a marzo»; el PDF del común remite las fechas de cada temporada a su documento propio.

## Notas
- Gripe 2026-27: la Comisión de Salud Pública mantuvo a los niños de 6 a 59 meses como grupo diana (ya anotado en `docs/investigacion/vacunas.md`, fuente del Ministerio).

## Calendario 2027
No publicado a fecha 2026-11-30: la página del Ministerio sigue con el de 2026. El Consejo Interterritorial suele aprobar el siguiente en diciembre; hay que mirarlo en enero de 2027, en la revisión anual. (No se pudo hacer una búsqueda web adicional: el cupo de búsquedas se agotó; se comprobó la página del Ministerio directamente.)

## Lo que no se pudo verificar
- Nada del calendario. Solo queda pendiente si en diciembre de 2026 se aprueba el de 2027.
