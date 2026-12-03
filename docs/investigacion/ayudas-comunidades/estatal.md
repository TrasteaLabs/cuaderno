# Estado: revisión de lo estatal que ya trae la app (0-3 años)

Consultado: 2026-11-30. Ejercicio fiscal de referencia: Renta 2025 (cambios publicados para 2026/2027, aparte).
Todas las fuentes son organismos públicos (independientes) salvo que se diga. Prensa y webs privadas solo se usaron para saber qué buscar; no sostienen ningún dato.

Revisa las fichas `level: 'espana'` de `src/content/aids.ts` (revisadas el 2026-10-17) y los trámites estatales de `src/content/procedures.ts` (revisados el 2026-10-09). Método: el de [../ayudas.md](../ayudas.md) y [../tramites.md](../tramites.md).

## Resumen

| Ficha (id) | Tipo | Cuantía corta (hoy) | Estado | Solidez | ¿Coincide la app? |
|---|---|---|---|---|---|
| prestacion-nacimiento-1 / -2 | prestación | 100 % de la base, 19 semanas (20 para nacidos desde el 26/11/2026) | PERMANENTE | oficial vigente | **No del todo**: cambia con el RDL 42/2026 |
| deduccion-maternidad | deducción IRPF | 100 €/mes, hasta 1.200 €/año (+150 € una vez) | PERMANENTE | oficial vigente | Sí (falta decir que no vale en País Vasco ni Navarra) |
| capi | prestación | 115 €/mes (menor de 3) | PERMANENTE | oficial vigente (2026) | Sí |
| minimo-descendientes | IRPF | 2.400 € + 2.800 € (menor de 3) | PERMANENTE | oficial vigente (Renta 2025) | Sí lo estatal; el tramo andaluz es por comunidad |
| guarderia-maternidad | deducción IRPF | hasta 1.000 €/año | PERMANENTE | oficial vigente | Sí |
| permiso-lactancia | permiso ET | 1 h/día hasta 9 meses | PERMANENTE | oficial vigente | Sí |
| corresponsabilidad-lactante | prestación | ½ h/día de 9 a 12 meses, 100 % | PERMANENTE | oficial vigente | Sí |
| reduccion-jornada | permiso ET | 1/8 a ½ de la jornada | PERMANENTE | oficial vigente | **No**: cotiza al 100 % los **tres** primeros años, no dos |
| permiso-parental | permiso ET | 8 semanas, sin sueldo | PERMANENTE | oficial vigente | Sí (sigue sin pagar) |
| excedencia-cuidado | permiso ET | hasta 3 años, sin sueldo | PERMANENTE | oficial vigente | Casi: falta la reserva ampliada (15/18 meses) |
| riesgo-lactancia | prestación | 100 % de la base, hasta 9 meses | PERMANENTE | oficial vigente | Sí |
| autonomos-cuota-permiso | bonificación | 100 % de la cuota común | PERMANENTE | oficial vigente | Sí (también cubre el riesgo en el embarazo) |
| autonomas-vuelta | bonificación | 80 %, 24 meses | PERMANENTE | oficial vigente | Sí |
| pago-unico-1000 | prestación | 1.000 € una vez | PERMANENTE | oficial vigente (2026) | Sí; ya se puede dar el límite 2026 |
| registro-civil | trámite | — | — | oficial vigente | Sí |
| alta-beneficiaria-ss | trámite | — | — | oficial vigente | Casi (la guía no nombra CAISS ni correo) |
| empadronamiento | trámite | — | — | oficial vigente | Sí, con un matiz |
| alta-mutualidad | trámite | — | — | oficial vigente / NO VERIFICADO el plazo | Plazo de 15 días sin fuente |
| certificado-nacimiento | trámite | gratis | — | oficial vigente | Sí |
| dni | trámite | 12 € | — | oficial vigente | Sí; faltan cifra y exenciones |
| pasaporte | trámite | 30 € | — | oficial vigente | Sí; falta la exención de familia numerosa |
| nota del libro de familia | aviso | — | — | oficial vigente | Casi (la DT 3.ª no dice «sirve el certificado») |

## Fichas de prestaciones, deducciones y permisos

### prestacion-nacimiento-1 y prestacion-nacimiento-2 (Prestación por nacimiento y cuidado de menor)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente (URL, vigencia, leído) | Solidez |
|---|---|---|---|---|---|
| ambas | 19 semanas por progenitor, 32 si es monoparental; 6 obligatorias + 11 hasta los 12 meses + 2 hasta los 8 años | **Nacidos hasta el 25/11/2026: 19 semanas** (6 + 11 + 2; 32 si es monoparental). **Nacidos desde el 26/11/2026: 20 semanas** (6 + 11 + **3**; **34** si es monoparental: 6 + 22 + 6). La semana añadida solo se puede **pedir desde el 1/3/2027** y no exige un nuevo reconocimiento. La prestación de la Seguridad Social sigue a esos periodos (LGSS art. 177, reformado). | **No** para los nacidos desde el 26/11/2026 | BOE · ET art. 48.4, texto consolidado · https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430 · última actualización 25/11/2026 · leído 2026-11-30. BOE · Real Decreto-ley 42/2026, de 24 de noviembre (disp. transitoria única y final 2.ª) · https://www.boe.es/buscar/doc.php?id=BOE-A-2026-24700 · en vigor 26/11/2026 · leído 2026-11-30 | oficial vigente (el RDL está **pendiente de convalidación**: a 30/11 no consta el acuerdo en el BOE) |
| ambas | 100 % de la base reguladora | 100 % de la base reguladora | Sí | Seguridad Social · Nacimiento y cuidado de menor · https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/PrestacionesPensionesTrabajadores/6b96a085-4dc0-47af-b2cb-97e00716791e · sin fecha (todavía cita el RDL 9/2025, no el 42/2026) · leído 2026-11-30 | oficial vigente |
| ambas | Cotización mínima: menos de 21, ninguna; 21-25, 90 días en 7 años o 180 en la vida laboral; 26 o más, 180 en 7 años o 360 en la vida laboral | Igual | Sí | misma ficha de la Seguridad Social | oficial vigente |
| ambas | Subsidio no contributivo del 100 % del IPREM | 100 % del IPREM (o la base, si es menor); +14 días naturales si hay un único progenitor | Sí | misma ficha | oficial vigente |
| ambas | 5 años para pedirla; solo 3 meses de atrasos | Prescribe a los 5 años; efectos desde 3 meses antes de la solicitud | Sí | BOE · LGSS art. 53 · https://www.boe.es/buscar/act.php?id=BOE-A-2015-11724 · última actualización 25/11/2026 · leído 2026-11-30 | oficial vigente |
| ambas | Exenta del IRPF | LIRPF art. 7.h) (prestaciones por maternidad o paternidad) | Sí, en régimen común | BOE · LIRPF consolidada · https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764 · última actualización 25/11/2026 · leído 2026-11-30 | oficial vigente; en País Vasco y Navarra, NO VERIFICADO (IRPF foral) |
| ambas | Preaviso de 15 días para las semanas flexibles | ET art. 48.4: antelación mínima de 15 días | Sí | ET consolidado | oficial vigente |

### deduccion-maternidad (Deducción por maternidad, art. 81 LIRPF)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| deduccion-maternidad | Hasta 1.200 €/año, 100 €/mes por hijo menor de 3 | Hasta 1.200 €/año por hijo menor de 3, proporcional a los meses (100 €/mes) | Sí | AEAT · Manual Renta 2025, cuantía y límite · https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c18-cuota-liquida-resultante-autoliquidacion/resultado-declaracion/deduccion-maternidad-incremento-adicional-gastos-custodia/deduccion-maternidad/cuantia-limite-deduccion.html · actualizada 17/03/2026 · leído 2026-11-30 | oficial vigente |
| deduccion-maternidad | Alta en SS o mutualidad, o paro, al nacer; o alta posterior con 30 días cotizados, ese mes +150 € | Igual (ese mes son 250 €; límite del año, 1.350 €) | Sí | LIRPF art. 81.1 y 81.3 (BOE consolidado, sin cambios en 2026) y la misma página de la AEAT | oficial vigente |
| deduccion-maternidad | Solo el padre si ella fallece o él tiene la custodia exclusiva | Igual (también un tutor) | Sí | LIRPF art. 81.1 | oficial vigente |
| deduccion-maternidad | Incompatible con el CAPI en los mismos meses | Igual (excepción para quien en 2022 tenía las dos) | Sí | LIRPF art. 81.3 y AEAT, cuantía | oficial vigente |
| deduccion-maternidad | Abono anticipado con el modelo 140; hay que declararla | Igual | Sí | AEAT · Deducción por maternidad · https://sede.agenciatributaria.gob.es/Sede/ciudadanos-familias-personas-discapacidad/deducciones-relacionadas-hijos-descendientes/deduccion-maternidad.html · actualizada 19/03/2026 · leído 2026-11-30 | oficial vigente |
| deduccion-maternidad | (No dice nada del territorio) | La LIRPF se aplica «sin perjuicio» de los regímenes forales del País Vasco y Navarra (art. 4.2). La orden del modelo 140 obliga a comunicar el cambio de residencia «a los Territorios Históricos del País Vasco o a la Comunidad Foral de Navarra» como variación que afecta al abono | **Falta**: no se aplica a residentes en País Vasco ni Navarra | BOE · LIRPF art. 4 · y Orden HAC/177/2020 · https://www.boe.es/buscar/act.php?id=BOE-A-2020-2901 · leído 2026-11-30 | oficial vigente |

### guarderia-maternidad (Incremento de la deducción por gastos de guardería)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| guarderia-maternidad | Hasta 1.000 €/año más; solo en la renta, no por adelantado | «hasta en 1.000 euros adicionales»; no se puede cobrar por adelantado | Sí | AEAT · Manual Renta 2025, incremento por gastos de custodia · https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c18-cuota-liquida-resultante-autoliquidacion/resultado-declaracion/deduccion-maternidad-incremento-adicional-gastos-custodia/incremento-adicional-gastos-custodia-guarderias.html · actualizada 17/03/2026 · leído 2026-11-30 | oficial vigente |
| guarderia-maternidad | Preinscripción, matrícula, asistencia y comida, por meses completos; límite, lo pagado no subvencionado; hasta el mes anterior al segundo ciclo | Igual | Sí | LIRPF art. 81.2 y 81.3 (BOE consolidado) | oficial vigente |
| guarderia-maternidad | La guardería informa con el modelo 233 | No lo dice la página leída | — | — | sin cambio respecto a la revisión de octubre |

### capi (Complemento de ayuda para la infancia)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| capi | 115 €/mes hasta 3 años; 80,50 € de 3 a 6; 57,50 € de 6 a 18 | «En 2026 las cuantías por cada menor»: 115 / 80,50 / 57,50 €/mes | Sí | Ministerio de Inclusión · ¿Qué es el CAPI? · https://www.inclusion.gob.es/web/inclusion/que-es-el-capi · cuantías de 2026 · leído 2026-11-30 | oficial vigente |
| capi | Ingresos del hogar (2 adultos + 1 menor) hasta 3.521,28 €/mes | Solo CAPI, 2 adultos + 1 menor: de 1.173,77 a 3.521,28 €/mes (por debajo de 1.173,76 corresponde IMV y CAPI). Un adulto + 1 menor: hasta 2.861,04 € | Sí | misma página (la tabla no lleva año) | oficial vigente |
| capi | Patrimonio sin vivienda hasta 71.306 € (2 adultos + 1 menor) | 71.306 €; test de activos, el doble | Sí | misma página | oficial vigente |
| capi | Incompatible con la deducción por maternidad | Igual (LIRPF art. 81.3) | Sí | LIRPF | oficial vigente |

### minimo-descendientes (Mínimo por descendientes)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| minimo-descendientes | Estatal: 2.400 € por el primero, +2.800 € si es menor de 3 | 2.400 (1.º), 2.700 (2.º), 4.000 (3.º), 4.500 (4.º y siguientes); +2.800 € si es menor de 3 | Sí (la app solo da el primero) | AEAT · Manual Renta 2025, cuantías aplicables · https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-descendientes/cuantias-aplicables.html · actualizada 17/03/2026 · leído 2026-11-30; LIRPF art. 58 (sin cambios en 2026) | oficial vigente |
| minimo-descendientes | Tramo andaluz: 2.510 € y +2.920 € | Andalucía: 2.510 / 2.820 / 4.170 / 4.700 €; +2.920 € si es menor de 3 (Ley 5/2021, art. 23 bis) | Sí, pero es **andaluz** (ver abajo) | AEAT · Mínimo autonómico, Andalucía · https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/comunidad-autonoma-andalucia-importes-minimo-familiar.html · actualizada 17/03/2026 · leído 2026-11-30 | oficial vigente (Renta 2025) |
| minimo-descendientes | Si los dos tenéis derecho, a partes iguales | Se prorratea por partes iguales | Sí | LIRPF art. 61.1.ª | oficial vigente |

### permiso-lactancia (Permiso por cuidado del lactante, ET art. 37.4)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| permiso-lactancia | 1 hora al día hasta los 9 meses, en dos fracciones, media hora menos de jornada o acumulada en jornadas completas; individual; hasta 12 meses si los dos igual, con menos sueldo desde los 9 | Igual. El art. 37.4 no ha cambiado en 2026 (sus cambios de 2026 son en los apartados 3 y 6) | Sí | BOE · ET art. 37.4, consolidado · https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430 · última actualización 25/11/2026 · leído 2026-11-30 | oficial vigente |
| permiso-lactancia | Preaviso de 15 días o lo del convenio | ET art. 37.7: 15 días o el convenio | Sí | ET | oficial vigente |

### corresponsabilidad-lactante (Prestación por ejercicio corresponsable del cuidado del lactante)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| corresponsabilidad-lactante | Los dos reducen media hora con la misma duración y régimen, de 9 a 12 meses; 100 % de la base de IT (contingencias comunes) proporcional; la cobra uno | Igual: LGSS arts. 183-185; solo uno si los dos cumplen (art. 184.2); se extingue a los 12 meses | Sí | BOE · LGSS consolidada (art. 184, retocado por el RDL 42/2026 sin cambiar esto) · https://www.boe.es/buscar/act.php?id=BOE-A-2015-11724 · leído 2026-11-30 | oficial vigente |
| corresponsabilidad-lactante | Mismos requisitos de cotización que la de nacimiento | Igual (art. 184.1) | Sí | LGSS | oficial vigente |
| corresponsabilidad-lactante | Sede, sin certificado, CAISS o correo; certificado de empresa de cada uno | Igual; también DNI y, si no consta en el Registro Civil, libro de familia o certificado | Sí | Seguridad Social · Corresponsabilidad · https://www.seg-social.es/wps/portal/wss/internet/InformacionUtil/44539/db40dbc8-c94f-4d35-aeeb-8780d6d90f36 · sin fecha · leído 2026-11-30 | oficial vigente |
| corresponsabilidad-lactante | Exenta del IRPF | «Exenta de IRPF, salvo en Navarra» | Sí, con matiz foral | misma página | oficial vigente |
| corresponsabilidad-lactante | Con autónomos el criterio no es uniforme | La página no habla de autónomos | — | — | oficial de otra convocatoria o año (criterio 13/2019, de la revisión de octubre) |

### reduccion-jornada (Reducción de jornada por guarda legal, ET art. 37.6)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| reduccion-jornada | Menor de 12 años, entre 1/8 y la mitad, sueldo proporcional | Igual (el primer párrafo del 37.6 no cambia con la Ley 4/2026 ni los RDL 31/2026 y 42/2026, que tocan otros párrafos) | Sí | ET art. 37.6 consolidado · leído 2026-11-30 | oficial vigente |
| reduccion-jornada | Horario dentro de la jornada; preaviso de 15 días | Igual (art. 37.7) | Sí | ET | oficial vigente |
| reduccion-jornada | «Los dos primeros años, la Seguridad Social cuenta la cotización como si fuera a jornada completa» | Las cotizaciones de los **tres primeros años** de reducción por cuidado de menor cuentan al 100 % (para jubilación, incapacidad permanente, muerte y supervivencia, nacimiento) | **No**: son tres años | BOE · LGSS art. 237.3 (redacción del RDL 2/2023) · https://www.boe.es/buscar/act.php?id=BOE-A-2015-11724 · leído 2026-11-30 | oficial vigente |

### permiso-parental (Permiso parental, ET art. 48 bis)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| permiso-parental | Hasta 8 semanas hasta los 8 años, continuas o no, completo o parcial; individual; aviso de 10 días; la empresa puede aplazar | Igual. El art. 48 bis sigue en la redacción del RDL 5/2023 (en vigor desde el 30/06/2023): **no se ha modificado en 2026 y no está retribuido**. El RDL 42/2026 no paga el permiso parental: añade una semana pagada al permiso por nacimiento (la tercera hasta los 8 años) | Sí | BOE · ET art. 48 bis consolidado · leído 2026-11-30; RDL 42/2026 (exposición de motivos y art. 1.3) | oficial vigente |
| permiso-parental | «Hoy no está pagado: las 2 semanas pagadas hasta los 8 años son parte del permiso por nacimiento» | Para los nacidos desde el 26/11/2026 son **3** semanas | Ajustar el texto | RDL 42/2026 | oficial vigente |

### excedencia-cuidado (Excedencia por cuidado de hijo, ET art. 46.3)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| excedencia-cuidado | Hasta 3 años desde el nacimiento, fraccionable, individual; cuenta para la antigüedad; la empresa puede limitar la simultaneidad | Igual (y debe ofrecer un plan alternativo) | Sí | ET art. 46.3 consolidado · leído 2026-11-30 | oficial vigente |
| excedencia-cuidado | «El primer año se guarda el mismo puesto; después, uno del mismo grupo» | Primer año, mismo puesto; **familia numerosa: hasta 15 meses (general) o 18 (especial)**; si los dos la ejercen con la misma duración y régimen, hasta 18 meses | Incompleto | ET art. 46.3, párrafo 5.º | oficial vigente |
| excedencia-cuidado | La SS considera cotizados esos 3 años | Hasta 3 años como cotización efectiva (LGSS art. 237.1) | Sí | LGSS | oficial vigente |

### riesgo-lactancia (Prestación por riesgo durante la lactancia natural)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| riesgo-lactancia | 100 % de la base (contingencias profesionales), hasta los 9 meses; sin cotización mínima; mutua o INSS; resuelven en 30 días; informe médico + certificado de empresa; lleva retención de IRPF | Igual en todo | Sí | Seguridad Social · Revista, «Prestación por riesgo durante la lactancia natural» · https://revista.seg-social.es/-/prestaci%C3%B3n-por-riesgo-durante-la-lactancia-natural · publicada 11/06/2018 · leído 2026-11-30; Seguridad Social · ficha de la prestación · https://www.seg-social.es/wps/portal/wss/internet/InformacionUtil/44539/51461 · leído 2026-11-30 | oficial vigente |

### autonomos-cuota-permiso y autonomas-vuelta (Ley 20/2007, arts. 38 y 38 bis)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| autonomos-cuota-permiso | 100 % de la cuota por contingencias comunes, sobre la base media de 12 meses, durante el descanso por nacimiento o riesgo en la lactancia | Igual; cubre también adopción, guarda, acogimiento y **riesgo durante el embarazo**; con menos de 12 meses de alta, base media desde la última alta | Sí | BOE · Ley 20/2007, art. 38 consolidado (redacción en vigor desde 01/09/2023) · https://www.boe.es/buscar/act.php?id=BOE-A-2007-13409 · última actualización de la ley 02/09/2026 · leído 2026-11-30 | oficial vigente |
| autonomas-vuelta | 80 % durante 24 meses si vuelve en los 2 años siguientes al cese | Igual (base media de los 12 meses anteriores al cese; excluido el tipo de IT) | Sí | Ley 20/2007, art. 38 bis (redacción en vigor desde 01/01/2023) | oficial vigente |
| ambas | Cómo se aplica: preguntar a la TGSS o la gestoría | La ley no dice si es automática | — | — | NO VERIFICADO (como en octubre) |

### pago-unico-1000 (Prestación por nacimiento o adopción en familias numerosas, monoparentales o con madre o padre con discapacidad)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| pago-unico-1000 | 1.000 € una vez; familia numerosa, monoparental o progenitor con discapacidad ≥ 65 % | Igual; nacimiento en España; no en acogimiento | Sí | Seguridad Social · Prestación por nacimiento o adopción (familias numerosas, monoparentales y con discapacidad) · https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/PrestacionesPensionesTrabajadores/10967/85?changeLanguage=es · tabla «nacimientos y adopciones de 2026» · leído 2026-11-30 | oficial vigente |
| pago-unico-1000 | «No pasar del límite de ingresos que fija la Seguridad Social cada año» | **Límite 2026 (antes NO VERIFICADO, ya verificado)**: general, 1.000 € íntegros con ingresos anuales hasta **15.356,00 € + 2.303,40 € por cada hijo a cargo a partir del segundo** (1 hijo: 15.356,00 €; 2: 17.659,40 €; 3: 19.962,80 €). Entre ese límite y 1.000 € más, se paga la diferencia (si es de al menos 10 €). **Familias numerosas**: 23.109 € con 3 hijos + 3.745 € por cada hijo a partir del cuarto. Si conviven, se suman los ingresos de los dos | Sí; ya se puede dar la cifra | misma página | oficial vigente |
| pago-unico-1000 | 5 años para pedirla; la cobra uno | Igual; sin acuerdo en familia numerosa, la madre | Sí | misma página | oficial vigente |
| pago-unico-1000 | En la sede o en un CAISS | La página enlaza el formulario y la sede; documentos: DNI de los dos, libro de familia o certificado, título de familia numerosa o de discapacidad | Sí | misma página | oficial vigente |
| pago-unico-1000 | (Sin compatibilidades) | Compatible con parto múltiple, asignación por hijo y ayudas autonómicas o locales; incompatible con la misma prestación de MUFACE, ISFAS o MUGEJU | Falta | misma página | oficial vigente |

### Avisos generales (`AIDS_NOTES`)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| Mirad vuestro convenio | Algunos convenios mejoran permisos o pagan ayudas | Depende de cada convenio | — | no hay fuente general | sin cambio |
| Cheque bebé estatal | «No existe un cheque bebé estatal ni andaluz» | No hay prestación universal estatal por nacimiento ni por crianza en el BOE a 30/11/2026 | Sí lo estatal; lo andaluz es por comunidad | búsqueda en el BOE (RDL 35/2026 y 42/2026 no la crean) · leído 2026-11-30 | oficial vigente (ausencia de norma) |

## Trámites estatales (`procedures.ts`)

| id | Qué dice la app | Qué dice hoy la fuente | ¿Coincide? | Fuente | Solidez |
|---|---|---|---|---|---|
| registro-civil | El hospital lo envía en 72 h; si no, 10 días para declararlo | Art. 46: el centro sanitario comunica en 72 horas; art. 47: si no, 10 días para declararlo | Sí | BOE · Ley 20/2011, consolidada · https://www.boe.es/buscar/act.php?id=BOE-A-2011-12628 · última actualización 03/01/2025 · leído 2026-11-30 | oficial vigente |
| registro-civil | Documentos: parte del hospital, formulario firmado, matrimonio si procede, DNI solo si os oponéis a la consulta | Igual (y certificado del primer hijo si procede, que el sistema intenta obtener solo) | Sí | Ministerio de Justicia · Inscripción de nacimiento desde centros sanitarios · https://sede.mjusticia.gob.es/tramites/inscripcion-nacimiento · sin fecha · leído 2026-11-30 | oficial vigente |
| alta-beneficiaria-ss | Tu Seguridad Social, sin certificado, CAISS o correo; nada con menos de 3 meses | Con certificado (TUSS) o sin certificado (portal del INSS, foto con el DNI). Menores de 3 meses: no hace falta documentación porque el Registro Civil envía los datos | Casi: la guía no nombra CAISS ni correo | Seguridad Social · Revista, «Guía para dar de alta a un beneficiario» · https://revista.seg-social.es/-/como-dar-de-alta-a-un-beneficiario-en-la-seguridad-social · publicada 17/01/2025 · leído 2026-11-30 | oficial vigente |
| empadronamiento | De oficio por el Registro Civil «solo si algún progenitor está empadronado en ese municipio»; plazo 365 días | De oficio: el Registro Civil o el INE lo comunican cada mes **al municipio de residencia de la madre** declarado en la inscripción (o donde ella figure empadronada). A instancia de los padres: **un año** desde el nacimiento, con libro de familia o certificado | Casi: el criterio es la madre | BOE · Resolución de 17/02/2020 (instrucciones del Padrón), apdo. 5.1.2 · https://www.boe.es/buscar/doc.php?id=BOE-A-2020-4784 · leído 2026-11-30 | oficial vigente |
| alta-mutualidad | MUFACE: conviene en los primeros 15 días; sede o impreso AB-2 | Sede electrónica, oficinas con cita o registros; impreso AB_2_2025. **No figura el plazo de 15 días**. Hay otras mutualidades (ISFAS, MUGEJU) | El plazo no tiene fuente | MUFACE · Beneficiarios · https://muface.es/mutualistas/beneficiarios · © 2025 · leído 2026-11-30 | oficial vigente; plazo NO VERIFICADO |
| certificado-nacimiento | Con Cl@ve, al momento; para DNI o pasaporte, por el trámite general | Igual; sin Cl@ve llega por correo; no se repite la petición antes de 15 días | Sí | Ministerio de Justicia · Certificado de nacimiento · https://sede.mjusticia.gob.es/es/tramites/certificado-nacimiento · sin fecha · leído 2026-11-30 | oficial vigente |
| dni | Voluntario antes de 14; antes de 5 años vale 2; presencia, foto 32×26 fondo blanco, volante de menos de 3 meses, certificado literal «para DNI» de menos de 6 meses, tasa | Igual (RD 255/2025, arts. 6 y 7). **Tasa: 12 €**. Gratis con título de familia numerosa y para menores de 14 de un hogar que pida el IMV | Sí; falta la cifra y las exenciones | Policía Nacional · Tasas del DNI · https://www.dnielectronico.es/PortalDNIe/PRF1_Cons02.action?pag=REF_480 · v.20260505 · leído 2026-11-30; Requisitos (REF_410) y Validez (REF_1070) | oficial vigente (la URL de la app, en minúsculas «portaldnie», responde con 404 a WebFetch; con «PortalDNIe» funciona) |
| pasaporte | Fuera de la UE; menos de 5 años, vale 2; consentimiento de todos los titulares de la patria potestad; DNI o certificado «para pasaporte» de menos de 6 meses; foto; 30 € | Igual. **30,00 €**; **gratis con título de familia numerosa** | Sí; falta la exención | Policía Nacional · Tasas del pasaporte (REF_1086), Requisitos (REF_1084), Validez (REF_1085) y Menores (REF_1082) · https://www.dnielectronico.es/PortalDNIe/PRF1_Cons02.action?pag=REF_1086 · v.20260505 · leído 2026-11-30 | oficial vigente |
| nota del libro de familia | Desde el 30/04/2021 no se expiden; donde lo pidan, sirve el certificado | DT 3.ª Ley 20/2011: desde su entrada en vigor no se expiden; los antiguos siguen valiendo. **No dice que sirva el certificado**; sí lo admiten como alternativa, por ejemplo, el Padrón (Res. 17/02/2020) y la Seguridad Social (pago único, corresponsabilidad) | Casi: matizar «en los trámites que conocemos» | Ley 20/2011, DT 3.ª (BOE) · leído 2026-11-30 | oficial vigente |

## Cambios ya publicados para 2026 o 2027 (aparte)

| Qué | Norma | Desde cuándo | A quién afecta en la app | Solidez |
|---|---|---|---|---|
| Permiso y prestación por nacimiento: 20 semanas por progenitor (34 si es monoparental); 3 semanas (6) hasta los 8 años | Real Decreto-ley 42/2026, de 24 de noviembre (BOE 25/11/2026), arts. 1.3 y 2, disp. transitoria única y final 2.ª · https://www.boe.es/buscar/doc.php?id=BOE-A-2026-24700 | Nacidos desde el **26/11/2026**; la semana nueva se pide desde el **1/3/2027** | prestacion-nacimiento-1/-2, permiso-parental (texto) | oficial vigente; **pendiente de convalidación** en el Congreso (art. 86 CE): si no se convalida, decae |
| Título estatal de familia monoparental («situación familiar con una sola persona progenitora»), lo expide cada comunidad; con 2 o más hijos, beneficios equiparables a familia numerosa (no acumulables) | Real Decreto-ley 35/2026, de 10 de noviembre (BOE 11/11/2026), arts. 1-5 y disp. final 6.ª · https://www.boe.es/buscar/doc.php?id=BOE-A-2026-23604 · **convalidado** (Resolución de 18/11/2026, BOE-A-2026-24296) | Se puede pedir desde el **1/1/2027**; las comunidades tienen 6 meses para adaptarse | trámite nuevo por comunidad; pago-unico-1000 (definición de monoparental) | oficial vigente |
| Familia numerosa: categoría especial con 4 hijos (antes 5) o con 3 si la renta por miembro no pasa del 150 % del IPREM; numerosa con 2 hijos si un progenitor tiene discapacidad ≥ 33 % o es progenitor solo | RDL 35/2026, disp. final 1.ª (modifica la Ley 40/2003, arts. 2, 4, 5 y 6) | **1/1/2027** | pago-unico-1000, exenciones de DNI y pasaporte | oficial vigente |
| Deducción por maternidad, mínimo por descendientes, guardería | Ningún cambio publicado en los arts. 58, 61 y 81 LIRPF (BOE consolidado al 25/11/2026) | — | Renta 2026 igual que la 2025 en lo estatal | oficial vigente (ausencia de cambios) |
| Revalorización 2027 (IMV y CAPI, IPREM) | El Gobierno ha anunciado la subida de las pensiones para 2027 (nota de La Moncloa, 27/11/2026); el real decreto-ley aún no está en el BOE | — | capi (cuantías 2027), subsidio no contributivo | **NO VERIFICADO** (anunciado, sin norma) |
| IPREM 2026 | 600 €/mes por la prórroga de la Ley 31/2022 (fuentes secundarias; no se leyó la norma de prórroga) | — | subsidio no contributivo, ayudas autonómicas que lo usan | **NO VERIFICADO** en fuente oficial en esta revisión |
| Prestación universal por crianza (200 €/mes) | Ninguna norma en el BOE a 30/11/2026; según la prensa, se dejó para después del 29/11 | — | ninguna | **NO VERIFICADO** (solo anunciado) |
| Manual de Renta 2026 de la AEAT | Aún no publicado (sale en primavera de 2027) | — | todas las deducciones | pendiente |

## Lo que la app toma de Andalucía como si fuera general

| Dónde | Qué dice | Qué es común a toda España | Qué hay que sacar por comunidad |
|---|---|---|---|
| `procedures.ts`, cabecera | «Plantillas de trámites habituales tras un nacimiento en España (Andalucía)» | registro civil, alta en la SS, empadronamiento, seguro privado, mutualidad, certificado, DNI, pasaporte | tarjeta sanitaria, cribados, visita puerperal |
| `minimo-descendientes` | «Tramo andaluz: 2.510 € por el primero, y 2.920 € más…» y la fuente de la AEAT de Andalucía | El tramo **estatal** (2.400 / 2.700 / 4.000 / 4.500 € + 2.800 €). En régimen común el mínimo se aplica dos veces: con importes estatales para el gravamen estatal y con los de la comunidad para el autonómico (LIRPF art. 56.3) | El tramo autonómico: solo **10 comunidades** tienen importes propios en la Renta 2025 (Andalucía, Asturias, Illes Balears, Canarias, Castilla y León, Cataluña, Galicia, Madrid, La Rioja, Comunitat Valenciana); en las demás de régimen común se repiten los estatales (deducción, no lo dice la AEAT expresamente). **País Vasco y Navarra**: IRPF foral, sin este mínimo (LIRPF art. 4.2). **Ceuta y Melilla**: no son comunidad de régimen común; tienen la deducción del 60 % de la cuota por rentas obtenidas allí (LIRPF art. 68.4) |
| `deduccion-maternidad`, `guarderia-maternidad` | Se presentan sin territorio | Todo régimen común, Ceuta y Melilla incluidas | **No** se aplican en País Vasco ni Navarra (LIRPF art. 4.2; Orden HAC/177/2020). Sus haciendas forales tienen deducciones propias: sacar por territorio |
| Notas «Está exenta del IRPF» (nacimiento, corresponsabilidad) | General | Régimen común (LIRPF art. 7.h y 7.z) | En Navarra la corresponsabilidad no está exenta (Seguridad Social); el resto en territorio foral, NO VERIFICADO |
| `medicinas-gratis` | «Medicinas gratis el primer año» (Decreto 415/2008) | Nada: no es una norma estatal | Por comunidad (cada servicio de salud) |
| `escuela-infantil` | Gratuidad, plazos de abril y junio, Secretaría Virtual, Decreto 76/2025 | Nada en concreto: el primer ciclo lo regula cada comunidad | Todo, por comunidad |
| `AIDS_NOTES`, «No existe un cheque bebé estatal ni andaluz» y «El de 500 € es del Ayuntamiento de Córdoba» | Mezcla Estado, Andalucía y Córdoba | «No hay cheque bebé estatal» | La parte autonómica y municipal: varias comunidades sí tienen ayuda directa por nacimiento |
| `tarjeta-sanitaria-pediatra` | «(SAS)», centro de salud del SAS, URL del distrito de **Almería** | Que hace falta el alta en la SS antes | Nombre del servicio de salud, cómo se asigna pediatra y URL general (no la de una provincia) |
| `cribados-neonatales` | Talón a las 36-48 h, fuente: PAI andaluz 2024 | Que existe un cribado neonatal y uno auditivo | Ventana horaria, número de enfermedades y fuente: por comunidad |
| `visita-puerperal` | 7-10 días y otra a las 6 semanas, «Documento de Salud Infantil», PAI andaluz | — | Calendario, nombre del documento y fuente: por comunidad |
| `medicinas-gratis` (nota) | «Salud Responde, 955 545 060» | — | Teléfono de información sanitaria de cada comunidad |
| `pago-unico-1000` y `deduccion-maternidad` | Nada andaluz | Estatal | Nada (pero en País Vasco y Navarra la deducción por maternidad no existe) |
| `andalucia-*` (deducciones, autónomos, tercer hijo) | Ya marcadas `level: 'andalucia'` | — | Ya están bien separadas |

## NO VERIFICADO

| Qué | Por qué |
|---|---|
| Plazo de 15 días para el alta de un recién nacido en MUFACE | La página de beneficiarios de MUFACE no da plazo |
| Cómo se aplican las bonificaciones de autónomos (arts. 38 y 38 bis LETA): automática o a petición | La ley no lo dice; no se encontró ficha de la TGSS |
| Criterio de la Seguridad Social con autónomos en la corresponsabilidad | La ficha actual no lo menciona; solo el criterio 13/2019 de la revisión anterior |
| Exención del IRPF de las prestaciones en País Vasco y Navarra | IRPF foral; no se revisaron sus normas (fuera de esta parte) |
| Cuantías del CAPI e IMV para 2027 | El real decreto-ley de revalorización no está en el BOE |
| IPREM 2026 (600 €/mes) | Solo en fuentes secundarias en esta revisión |
| Prestación universal por crianza | Anunciada, sin norma |
| Mínimo autonómico en comunidades sin importes propios y en Ceuta/Melilla | La AEAT lista las diez con importes propios, pero no dice expresamente qué se aplica en las demás |
| Que el modelo 233 sea la vía con la que la guardería informa | No figura en la página leída del Manual |

## Dudas para modelarlo en la app

- La prestación por nacimiento depende ahora de la fecha de nacimiento: 19 semanas hasta el 25/11/2026 y 20 desde el 26/11/2026 (si se convalida el RDL 42/2026). ¿Se usa `birthWindow` (como en el Cheque Bebé) para tener dos fichas, o un texto que dependa de la fecha de nacimiento del bebé?
- Para las fichas fiscales estatales hace falta un territorio: «régimen común» frente a «País Vasco» y «Navarra» (forales), y Ceuta y Melilla aparte. ¿Un campo `excludes: ['pais-vasco', 'navarra']` en `AidGuide`, o un nivel nuevo?
- El mínimo por descendientes mezcla Estado y comunidad en la misma ficha. ¿Se parte en una ficha estatal y una línea por comunidad tomada de su fichero?
- `procedures.ts` no tiene campo `level`: tarjeta sanitaria, cribados y visita puerperal necesitan uno (o plantillas por comunidad) para dejar de ser andaluzas por defecto.

«Cheque Bebé de Córdoba»: la convocatoria 2026 está **cerrada**: la web de solicitud dice «El proceso de solicitud ha finalizado». El último lote publicado es el de las solicitudes del 1/9 al 15/10/2026, con subsanación hasta el 4/11/2026. **No hay convocatoria 2027 publicada** a 30/11/2026. Fuentes: Ayuntamiento de Córdoba, https://programachequebebe.cordoba.es y https://chequebebe.cordoba.es/procedimiento-administrativo/ · leído 2026-11-30 · oficial vigente.
