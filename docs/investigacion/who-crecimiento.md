# Patrones de crecimiento OMS (niñas, 0-5 años): tablas LMS

Datos en `who-lms-girls.json`. Descargas originales en `raw-who/` (sin modificar). Fecha de obtención: 2026-10-08.

## Fuentes

Fuente principal: los Patrones de Crecimiento Infantil de la OMS (WHO Child Growth Standards, 2006), en los ficheros .xlsx oficiales enlazados desde estas páginas:

- Peso para la edad: https://www.who.int/tools/child-growth-standards/standards/weight-for-age
- Longitud/talla para la edad: https://www.who.int/tools/child-growth-standards/standards/length-height-for-age
- Perímetro cefálico para la edad: https://www.who.int/tools/child-growth-standards/standards/head-circumference-for-age
- IMC para la edad: https://www.who.int/toolkits/child-growth-standards/standards/body-mass-index-for-age-bmi-for-age
- Peso para la longitud/talla: https://www.who.int/tools/child-growth-standards/standards/weight-for-length-height

Los ficheros están en `https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/<indicador>/...`. La lista completa de URL está en `raw-who/xlsx-urls.txt` y en `source.files` del JSON. Se descargaron 36 ficheros de niñas: tablas de puntuación z y de percentiles (mensuales, semanales y por cm) y tablas ampliadas diarias.

Fuente de contraste independiente: el repositorio oficial de la OMS del paquete R `anthro`, con las tablas LMS diarias que usa el software WHO Anthro (sexo = 2 es niña). Están en `raw-who/anthro-github/`.
https://github.com/WorldHealthOrganization/anthro/tree/master/data-raw/growthstandards (último commit de esa carpeta: 2025-12-15).

No se pudieron descargar los CSV de los CDC (https://www.cdc.gov/growthcharts/who-data-files.htm), porque el servidor devuelve HTTP 403. No hacían falta.

## Contenido del JSON

Cada fila tiene `L`, `M` y `S`, copiados de los ficheros de la OMS. Unidades: kg, cm y kg/m².

| Clave | Rango | Fichero OMS |
|---|---|---|
| `weightForAge` | 0-60 meses | `wfa_girls_0-to-5-years_zscores.xlsx` |
| `weightForAgeWeeks` | 0-13 semanas | `wfa_girls_0-to-13-weeks_zscores.xlsx` |
| `lengthForAge` | 0-60 meses; `measure` = `length` (0-23) / `height` (24-60) | combinación de las dos siguientes |
| `lengthForAge0to24Recumbent` | 0-24 meses, longitud tumbada | `lhfa_girls_0-to-2-years_zscores.xlsx` |
| `heightForAge24to60Standing` | 24-60 meses, talla de pie | `lhfa_girls_2-to-5-years_zscores.xlsx` |
| `lengthForAgeWeeks` | 0-13 semanas | `lhfa_girls_0-to-13-weeks_zscores.xlsx` |
| `headCircumferenceForAge` | 0-60 meses | `hcfa-girls-0-5-zscores.xlsx` |
| `headCircumferenceForAgeWeeks` | 0-13 semanas | `hcfa-girls-0-13-zscores.xlsx` |
| `bmiForAge` | 0-60 meses; `measure` = `length` (0-23) / `height` (24-60) | combinación de las dos siguientes |
| `bmiForAge0to24Length` / `bmiForAge24to60Height` | 0-24 / 24-60 meses | `bmi_girls_0-to-2-years_zscores.xlsx` / `bmi_girls_2-to-5-years_zscores.xlsx` |
| `bmiForAgeWeeks` | 0-13 semanas | `bmi_girls_0-to-13-weeks_zscores.xlsx` |
| `weightForLength` | 45-110 cm (cada 0,5 cm), longitud tumbada | `wfl_girls_0-to-2-years_zscores.xlsx` |
| `weightForHeight` | 65-120 cm (cada 0,5 cm), talla de pie | `wfh_girls_2-to-5-years_zscores.xlsx` |

- Mes `m` = edad en meses cumplidos. La OMS usa 1 mes = 30,4375 días. Semana `w` = 7·w días.
- Si se necesita más precisión entre meses, las tablas ampliadas diarias (días 0-1856) están en `raw-who/xlsx/*-expanded-tables.xlsx`. La alternativa es interpolar linealmente entre meses. La diferencia es mínima: la M mensual coincide con la diaria interpolada con un error relativo menor de 2·10⁻⁵.

## Cálculo de puntuación z y percentil a partir de LMS

Para una medida X a una edad dada, con los valores L, M y S de esa edad:

- Puntuación z: `z = ((X/M)^L − 1) / (L·S)`. Si L = 0, `z = ln(X/M) / S`.
- Valor a partir de z (curvas): `X = M · (1 + L·S·z)^(1/L)`. Si L = 0, `X = M·e^(S·z)`.
- Percentil = Φ(z)·100, donde Φ es la función de distribución normal estándar. Valores de z de referencia: P3 ↔ z = −1,8808; P15 ↔ −1,0364; P50 ↔ 0; P85 ↔ +1,0364; P97 ↔ +1,8808.
- En longitud/talla y en perímetro cefálico, L = 1. La fórmula queda en `z = (X − M)/(M·S)`, es decir, una distribución normal con DE = M·S.

### Ajuste de colas restringido (|z| > 3)

La OMS aplica este ajuste solo en peso para la edad, peso para la longitud/talla e IMC para la edad. No se aplica en longitud/talla ni en perímetro cefálico. Primero se calcula z con la fórmula anterior, y después:

- `SD3pos = M(1+L·S·3)^(1/L)`, `SD2pos = M(1+L·S·2)^(1/L)`, `SD23pos = SD3pos − SD2pos`
- `SD3neg = M(1−L·S·3)^(1/L)`, `SD2neg = M(1−L·S·2)^(1/L)`, `SD23neg = SD2neg − SD3neg`
- Si z > 3: `z* = 3 + (X − SD3pos)/SD23pos`
- Si z < −3: `z* = −3 + (X − SD3neg)/SD23neg`

Más allá de ±3 DE, z crece linealmente con la distancia entre las DE 2 y 3, en vez de seguir la curva LMS. La comprobación lo confirma: las columnas SD4/SD4neg de las tablas ampliadas de la OMS solo cuadran con este ajuste (0 discrepancias con el ajuste; sin él, 3714 en peso/edad e IMC/edad, 1298 en peso/longitud y 1102 en peso/talla). En cambio, las tablas de percentiles de la OMS, incluidos P0.1 y P99.9, usan la fórmula LMS normal, sin ajuste.

## Longitud tumbada frente a talla de pie (24 meses)

- Menos de 24 meses: longitud **tumbada** (tablas `0-to-2-years`). Desde 24 meses: talla **de pie** (tablas `2-to-5-years`). El mes 24 aparece en las dos tablas: longitud M = 86,4153 cm y talla M = 85,7153 cm.
- La OMS considera que la talla de pie es 0,7 cm menor que la longitud tumbada. Si una niña de menos de 2 años se mide de pie, hay que **sumar 0,7 cm** antes de compararla. Si una niña de 2 años o más se mide tumbada, hay que **restar 0,7 cm**.
- Lo mismo vale para el IMC (tabla 0-2 calculada con longitud y tabla 2-5 con talla) y para peso/longitud (45-110 cm) frente a peso/talla (65-120 cm).
- En `lengthForAge` y `bmiForAge`, los meses 0-23 vienen de la tabla de longitud y los meses 24-60 de la de talla. Es el mismo criterio que la tabla diaria de la OMS (día 730 = L, día 731 = H).

## Verificación

Todo se calculó con un script Node a partir de los ficheros descargados. No se usó ningún número de memoria.

1. **Columnas publicadas recalculadas desde LMS.** En cada uno de los 36 .xlsx de niñas se recalculó cada valor publicado (SD3neg…SD3, SD4 en las tablas ampliadas, y P0.1…P99.9) a partir de las L, M y S de su propia fila. En total, **219 088 valores**, con **0 fuera de la tolerancia de redondeo**: ±0,05 en las tablas simplificadas, que tienen 1 decimal, y ±0,0005 en las ampliadas, que tienen 3.
2. **Mismas LMS en los ficheros de z y de percentiles.** Se compararon 18 pares de ficheros distintos de la OMS con las mismas edades o longitudes: **0 diferencias**.
3. **Fuente independiente (WHO anthro en GitHub).** Las tablas diarias de la OMS (.xlsx) son idénticas a las del paquete `anthro` en los días 0-1826 de los 4 indicadores por edad (1827 filas cada uno). Peso/longitud (651 filas) y peso/talla (551 filas) también coinciden: **0 diferencias**. Las tablas semanales coinciden exactamente con el día 7·w. Las tablas mensuales coinciden con la diaria interpolada en el día m·30,4375. El error relativo máximo en M es de 1,9·10⁻⁵ (IMC del mes 1). En talla, el máximo es 8,6·10⁻⁷.
4. **Muestras concretas.** P50 y DE0 deben ser M redondeado. P3 y P97 se calculan como M(1+L·S·z)^(1/L) con z = ∓1,8808:

| Tabla (fichero) | L | M | S | P50 pub / calc | P3 pub / calc | P97 pub / calc |
|---|---|---|---|---|---|---|
| Peso 0 m (`tab_wfa_girls_p_0_5`) | 0,3809 | 3,2322 | 0,14171 | 3,2 / 3,232 | 2,4 / 2,440 | 4,2 / 4,166 |
| Peso 6 m | −0,0756 | 7,2970 | 0,12204 | 7,3 / 7,297 | 5,8 / 5,812 | 9,2 / 9,198 |
| Peso 12 m | −0,2024 | 8,9481 | 0,12268 | 8,9 / 8,948 | 7,1 / 7,142 | 11,3 / 11,333 |
| Peso 24 m | −0,2941 | 11,4775 | 0,12390 | 11,5 / 11,477 | 9,2 / 9,161 | 14,6 / 14,611 |
| Peso 60 m | −0,3518 | 18,2193 | 0,14821 | 18,2 / 18,219 | 14,0 / 13,965 | 24,4 / 24,431 |
| Longitud 0 m (`tab_lhfa_girls_p_0_2`) | 1 | 49,1477 | 0,03790 | 49,1 / 49,148 | 45,6 / 45,644 | 52,7 / 52,651 |
| Longitud 12 m | 1 | 74,0150 | 0,03479 | 74,0 / 74,015 | 69,2 / 69,172 | 78,9 / 78,858 |
| Talla 36 m (`tab_lhfa_girls_p_2_5`) | 1 | 95,0515 | 0,04006 | 95,1 / 95,052 | 87,9 / 87,890 | 102,2 / 102,213 |
| PC 0 m (`tab_hcfa_girls_p_0_5`) | 1 | 33,8787 | 0,03496 | 33,9 / 33,879 | 31,7 / 31,651 | 36,1 / 36,106 |
| PC 6 m | 1 | 42,1995 | 0,03087 | 42,2 / 42,200 | 39,7 / 39,749 | 44,6 / 44,650 |
| PC 24 m | 1 | 47,1822 | 0,02957 | 47,2 / 47,182 | 44,6 / 44,558 | 49,8 / 49,806 |
| IMC 12 m (`tab_bmi_girls_p_0_2`) | −0,3667 | 16,3568 | 0,08797 | 16,4 / 16,357 | 13,9 / 13,930 | 19,4 / 19,401 |
| IMC 48 m (`tab_bmi_girls_p_2_5`) | −0,5684 | 15,2602 | 0,09168 | 15,3 / 15,260 | 12,9 / 12,946 | 18,3 / 18,297 |

Tablas de puntuación z (DE0 / DE−2 / DE+2, publicado → calculado):

- Peso 3 m: 5,8 → 5,846 / 4,5 → 4,536 / 7,5 → 7,514
- Longitud 6 m: 65,7 → 65,731 / 61,2 → 61,198 / 70,3 → 70,264
- PC 12 m: 44,9 → 44,897 / 42,2 → 42,178 / 47,6 → 47,615
- Talla 24 m: 85,7 → 85,715 / 79,3 → 79,263 / 92,2 → 92,168

**Resultado:** todas las comprobaciones salen bien. No se encontró ninguna discrepancia.

## Niños (encargo 016, 29/11/2026)

`src/content/who-boys.json` tiene la misma forma que el de niñas: filas `[mes|semana, L, M, S]`, mensuales de 0 a 60 meses y semanales de 0 a 13, para peso, longitud/talla, perímetro craneal e IMC. Fecha de obtención: 2026-11-29.

- **Fuente:** los mismos ficheros `.xlsx` de la OMS, cambiando `girls` por `boys` en la URL (lista en `source.files` del JSON de niñas). Se descargaron 19: las tablas de z y de percentiles, mensuales y semanales. `bmi_boys_0-to-2-years_zscores.xlsx` da 404 en la web de la OMS; las LMS del IMC de 0 a 23 meses salen de `tab_bmi_boys_p_0_2.xlsx`, que tiene las mismas L, M y S (en las otras 9 parejas z/percentiles de niños, 0 diferencias).
- **Longitud e IMC:** meses 0-23 de la tabla tumbada (0-2 años) y 24-60 de la de pie (2-5 años), como en niñas.
- **Cómo se hizo:** con un script desde los `.xlsx`, hasta el 028; ahora, las dos tablas salen de las diarias (abajo). Ningún número de memoria.

### Verificación

1. **Columnas publicadas recalculadas desde LMS:** 6469 valores (SD3neg…SD3 y P0.1…P99.9 de los 19 ficheros), **0 fuera de ±0,05**.
2. **Mismas LMS en z y percentiles:** 9 parejas, 0 diferencias.
3. **Fuente independiente (paquete `anthro` de la OMS en GitHub, sexo = 1):** las semanas coinciden exactas con el día 7·w; los meses, con la diaria interpolada en m·30,4375 con un error relativo en M menor de 8·10⁻⁵ (el único mayor, 1,6·10⁻⁴, es la talla del mes 24, que cae justo en el cambio de tumbada a de pie).
4. **Tests** (`src/domain/growth.test.ts`, «curvas OMS (niños, 016)»): P3, P15, P50 y P97 de las tablas de percentiles a 0 días, 4 semanas, 6, 12, 24, 36 y 48 meses, distintos de las LMS de las tablas de z con las que se escribió el JSON.

Sin sexo (`sex: null`), la app no usa ninguna curva: no hay una tabla mixta en los patrones de la OMS.

## Tablas diarias (028, 22/12/2026)

La familia notó que los percentiles de la app no coincidían con los de la consulta. Se comparó la app, día a día, con las tablas diarias del programa oficial de la OMS (`raw-who/anthro-github/`, descargadas otra vez ese día e idénticas). Las cifras eran las publicadas, pero la app unía con una recta las filas mensuales y semanales, y eso se separaba en dos sitios:

| Dónde | Por qué | Error máximo, en puntos de percentil |
|---|---|---|
| Peso, días 1 a 6 | El peso baja al nacer y se recupera en la primera semana; la recta entre el día 0 y el 7 no lo ve | 4,5 |
| Longitud e IMC, entre los 23 y los 24 meses | La recta mezclaba la última fila tumbada (0-23 meses) con la primera de pie (24-60) | 8,5 |
| Lo demás | Interpolación | Menos de 1 |

Desde el 028, `src/content/who-girls.json` y `who-boys.json` tienen filas `[día, L, M, S]` sacadas de las tablas diarias con `scripts/who/build_daily.py`: solo los días que hacen falta para que la recta entre dos filas no se separe más de 0,05 puntos de percentil. El salto de tumbada a de pie son dos filas seguidas, los días 730 y 731, como en el programa de la OMS.

**Verificación:** los 1.827 días, los cuatro indicadores y los dos sexos, en 11 puntos de -3 a +3 DE (unas 160.000 comparaciones con el código de la app). La peor diferencia con la tabla diaria es de 0,05 puntos de percentil. En los tests quedan diez filas de la tabla oficial, los días del salto incluidos.

## Otras curvas (028, 22/12/2026)

Pregunta: ¿por qué el percentil de la consulta puede ser otro con la misma medida?

- **En España se usan varias curvas, y no dan lo mismo.** Solidez: consenso.
  - Junta de Andalucía, Programa de Salud Infantil y Adolescente (2014), crecimiento físico: «Los más utilizados son las tablas de la Fundación Orbegozo y las tablas de la OMS». https://si.easp.es/psiaa/wp-content/uploads/2014/07/crecimiento_fisico_desarrollo_puberal.pdf · Independiente.
  - Labarta y de Arriba, «Gráficas de crecimiento en España. Cuál y cómo utilizarlas», Pediatría Integral (SEPEAP), 2025: hay diferencias entre los estudios españoles y los de la OMS; reúne los de Bilbao (Fundación Orbegozo), Zaragoza, Barcelona, Madrid y Andalucía, y los estudios españoles de 2008 y 2010. https://www.pediatriaintegral.es/publicacion-2025-07/graficas-de-crecimiento-en-espana-cual-y-como-utilizarlas/ · Declaran no tener conflicto de intereses; uno de los autores firma también el estudio de Zaragoza.
- **Las de la OMS dicen cómo crecen los niños criados en buenas condiciones y con lactancia materna; las españolas, cómo crecían los niños de aquí.** El mismo artículo considera idóneas las de la OMS hasta los 2 años con lactancia materna, sobre todo para el peso, y prefiere las españolas para lo demás. Solidez: recomendación. No se cuenta en la app, que no elige por el pediatra.
- **Cuánto cambian** (Orbegozo 2004, longitudinal, niñas, frente a la OMS): con 12 meses, 8,95 kg es P50 en la OMS y cerca de P27 en Orbegozo; 44,9 cm de perímetro craneal, P50 y cerca de P18. Es una cuenta nuestra con las tablas publicadas; no se enseña.
- **Las tablas de Orbegozo no están en la app**: su libro prohíbe reproducirlas sin permiso. Para añadirlas habría que pedirlo a la Fundación.
- **NO VERIFICADO:** qué curvas usa el programa de historia clínica de cada comunidad.

En la app: el apartado «Si no coincide con el del pediatra» de Crecimiento (`src/content/growth.ts`).
