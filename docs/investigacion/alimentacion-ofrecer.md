# Cómo ofrecer, preparar y conservar los alimentos

**Comprobada**: 11/10/2026 (fase A1). **Datos estructurados**: [alimentacion-ofrecer.json](alimentacion-ofrecer.json). `scripts/build-content.mjs` los convierte en `src/content/feedingPrep.json`.

Es información general de fuentes oficiales. No se refiere a ninguna niña en concreto ni sustituye al pediatra. Complementa a [alimentacion.md](alimentacion.md): aquel documento dice **qué** y **cuándo**; este dice **cómo**.

## Cómo se ha hecho

- Se han leído las páginas originales el 11/10/2026: NHS, CDC, AAP y FoodSafety.gov en el navegador; las de la AEP en PDF, porque su web bloquea el acceso automático. Las citas literales van abajo, cortas.
- Solidez:
  - **consenso** si dos fuentes o más dicen lo mismo;
  - **recomendación de X** si lo dice una sola;
  - lo no verificado no entra.
- **No se dan edades de habilidades** (por ejemplo, la «pinza» con los dedos). Ninguna fuente primaria consultada las da. La AEP solo dice «grandes al principio, posteriormente pequeños» y «cuando la habilidad motora mejora».
- **Los motivos de las cautelas ya verificadas** (atragantamiento, preparación, edad, cantidad, alérgeno, etiqueta, contaminantes) clasifican el texto existente sin cambiarlo. Un test comprueba que cada fragmento está literalmente en su cautela.

## 1. Formas de ofrecerlo

| Forma | Qué es | Fuentes |
|---|---|---|
| Puré o chafado | Triturado fino y, en cuanto lo maneje, chafado y con grumos (como muy tarde a los 8–9 meses según la AEP, o entre los 8 y los 10 según ESPGHAN) | AEP 2018, ESPGHAN 2026, NHS, CDC |
| Para coger con la mano | Trozos alargados del tamaño de un dedo, que agarre con el puño y sobresalgan; blandos | NHS (19/02/2026), AEP 2018 |
| Trocitos | Cuando ya coge cosas pequeñas: trozos blandos de no más de ~1,3 cm | AEP 2018, AAP (27/02/2026) |

**Citas**:
- **NHS**: «pieces big enough for your baby to hold in their fist with a bit sticking out»; «about the size of your own finger».
- **AEP 2018**: «finger food o en palitos… agarrar la comida con su puño y comer lo que sobresale. Cuando la habilidad motora mejora… pequeños trozos».
- **AAP**: «pieces no larger than one-half inch».
- **CDC (14/04/2026)**: «Cook food until it is soft enough to easily mash with a fork».

**Ningún método es mejor que otro** (AEP 2018). Algunos bebés empiezan directamente con chafados o trozos (NHS).

## 2. Por tipo de alimento

Los textos completos están en el JSON (`types`).

- **Verdura**:
  - cocida hasta que se chafe con un tenedor (CDC);
  - palitos blandos cocidos de zanahoria, brócoli, patata, boniato… (NHS: «soft cooked sticks»);
  - las duras, nunca crudas. La AEP (Comité de Soporte Vital, 2024) dice de zanahoria y manzana crudas: «evitar u ofrecer trituradas, hervidas o al horno».
- **Fruta blanda**: en gajos o tiras blandas (NHS: «slices of soft fruit such as peach, melon and banana»), sin pepitas ni hueso (NHS, CDC).
- **Fruta dura** (manzana): cocida, al horno o triturada (NHS, CDC, AEP).
- **Fruta pequeña y redonda** (uva, cereza, arándano, cherry, aceituna): «en forma alargada y en cuartos, sin hueso» (AEP, Comité de Soporte Vital); en cuartos (NHS); en trozos (CDC).
- **Carne y ave**:
  - sin grasa, piel ni huesos (CDC);
  - en puré, desmigada o en trocitos (AEP 2018);
  - en tiras o picada en hamburguesas, bolitas o palitos (AEP 2018, BLW);
  - nunca trozos duros o grandes (CDC, AAP);
  - en ave, revisar los huesos pequeños (AEP, Comité de Soporte Vital).
- **Pescado**: sin espinas (NHS, CDC); «revisando minuciosamente» (AEP, Comité de Soporte Vital); en puré o desmigado (AEP).
- **Marisco**: bien cocinado (NHS); en puré o en trocitos (AEP 2018). **Sin indicación verificada para comerlo con la mano.**
- **Huevo**: bien cocido (EAACI, ESPGHAN); duro, como comida para la mano (NHS: «boiled eggs»); en puré o en trozos blandos (ESPGHAN).
- **Legumbre**:
  - chafada o en puré, tortitas, hummus, palitos de tofu (AEP 2018);
  - el CDC incluye las legumbres enteras entre los riesgos (**discrepancia**, ver §6).
- **Cereal en grano**: arroz hervido y chafado (AEP); los granos enteros, cocidos y molidos o chafados (CDC); los cereales infantiles, disueltos en leche o agua (AEP, CDC).
- **Pasta y pan**: pasta cocida (NHS); pan sin semillas, trozos de frutos secos ni granos enteros (CDC).
- **Queso**: palitos de queso curado pasteurizado (NHS); nunca en tacos grandes (CDC, AAP).
- **Frutos secos y semillas**: molidos o en crema (NHS); crema untada fina, nunca a cucharadas (AAP, CDC); enteros, no hasta los ~5 años (NHS).

**Seguridad propia de algunos alimentos**, nueva en esta fase:
- maíz en grano (CDC);
- pasas y fruta seca sin cocinar (CDC);
- fresa, nunca entera (CDC: «uncut… berries»);
- legumbres enteras (CDC);
- queso en tacos (CDC, AAP);
- pan con semillas (CDC);
- huesos pequeños del pollo y el pavo (AEP, Comité de Soporte Vital).

## 3. Conservación

**Lo que se prepara para ella** (NHS, Best Start in Life; la página no muestra fecha):
- enfriar en 1–2 horas y llevar a la nevera o al congelador; en la nevera, 2 días;
- arroz: enfriarlo en 1 hora, tomarlo en 24 horas y no recalentarlo más de una vez;
- descongelar en la nevera o en el microondas, nunca a temperatura ambiente, y tomarlo en 24 horas;
- recalentar una sola vez, hasta que humee, y después dejar enfriar;
- lo que deja a medias en el plato, a la basura.

**Crudo** (FoodSafety.gov, tabla revisada el 19/09/2023; nevera a 4 °C o menos):

| Alimento | Nevera | Congelador |
|---|---|---|
| Ave | 1–2 días | 9 meses en piezas |
| Carne | Filetes, chuletas y asados, 3–5 días; picada, 1–2 días | 4–12 meses; picada, 3–4 meses |
| Pescado | 1–3 días | 2–3 meses el azul; 6–8 meses el blanco |
| Huevos | En cáscara, 3–5 semanas; duros, 1 semana | En cáscara, no |

- A −18 °C, lo congelado es seguro indefinidamente; los plazos del congelador son de calidad.
- **No se encontró una tabla de AESAN** con plazos por alimento.
- **Frutas y verduras crudas**: sin plazos verificados, no se muestran.

## 4. La toma

- **Sentada y erguida**, en la trona con arnés o en el regazo, nunca recostada (AEP 2018, NHS, CDC).
- **Nunca sola** mientras come (AEP, NHS, CDC, AAP).
- **Ni en el coche ni en el carrito**; ni andando, gateando o tumbada con comida en la boca. CDC (11/03/2026): «Avoid letting your child eat in the car or stroller». AAP: «Never let them run, walk, play or lie down with food in their mouths».
- **Con calma y sin pantallas** (CDC, NHS); que no juegue ni se ría con la boca llena (AEP, Comité de Soporte Vital).
- **Comprobar la temperatura** antes de dárselo (NHS).
- **Curso práctico de primeros auxilios** (AAP, AEP). La técnica no se describe en la app.

## 5. Alérgenos que se introducen

- **La lista** sale del NHS (22/10/2024):
  - huevo, frutos secos y cacahuete, leche de vaca, gluten, legumbres, semillas (sobre todo sésamo), soja, marisco, pescado, apio y mostaza;
  - el NHS añade los sulfitos, pero en la app no son una casilla, porque se miran en la etiqueta.
- **Cuándo**: desde los ~6 meses, como cualquier otro alimento y de uno en uno (NHS, AEP, ESPGHAN).
- **Huevo y cacahuete**: retrasarlos más allá de los 6–12 meses puede aumentar el riesgo de alergia (NHS). EAACI 2020 sitúa la edad más eficaz entre los 4 y los 6 meses.
- **Gluten**: entre los 4 y los 11–12 meses (AEP 2018).
- **Después**: «Once introduced and if tolerated, these foods should become part of your baby's usual diet» (NHS).
- **Con eccema, una alergia o antecedentes familiares**: hablarlo antes con el pediatra (NHS, CDC).
- **No se reparten por etapas**: ninguna fuente da una edad para cada alérgeno, aparte del gluten y de la ventana del huevo y el cacahuete (D17, D23).

## 6. Discrepancias (se muestran, no se resuelven)

| Tema | Qué dicen | Qué muestra la app |
|---|---|---|
| Tamaño de los trozos | NHS y AEP: tira del tamaño de un dedo para agarrar. AAP: ≤ 1,3 cm | Cada medida en su forma (tira o trocito) |
| Legumbres enteras | AEP 2018: «judías blancas cocidas» para BLW. CDC: riesgo de atragantamiento | Chafadas, con nota |
| Cocinado en la nevera | NHS: 2 días. FoodSafety.gov: 3–4 días | 2 días |
| Primeras texturas | CDC: purés finos. NHS: algunos empiezan con trozos. AEP: ningún método es mejor | La familia elige la forma |
| Huevo poco hecho | NHS: solo con el sello «Lion» (Reino Unido). AEP, ESPGHAN y EAACI: bien cocido | Bien cocido |
| Zanahoria y manzana crudas | AEP 2018: por encima de los 3 años. AAP: los alimentos de alto riesgo, hasta los 4 o más | 3 años (AEP), con nota |

## 7. Revisión de lo que dijo BLW Ideas (D24)

Lo que decía BLW Ideas, frente a lo que dicen las fuentes:
- **Zanahoria cruda en láminas «hacia los 2 años»**: contradice a la AEP (por encima de 3) y a la AAP (4 o más). No entra.
- **Sal «a los 2 años»**: AEP: no añadir antes de los 12 meses. No entra.
- **Huevo «3 días yema, 3 días clara»**: no aparece en ninguna fuente consultada. No entra.
- **Pollo crudo «3 días en la nevera»**: FoodSafety.gov da 1–2 días. Se usa 1–2.

## 8. Alimentos añadidos al catálogo (A7, 19/10/2026)

Hay 28 alimentos nuevos en `alimentacion.json` (ver su §11). Aquí se dice qué tipo de preparación tiene cada uno y qué líneas propias lleva. No hay ninguna fuente nueva.

**Tipo** (`foodTypes`, añadidos al final de cada lista):
- **verdura**: nabo, chirivía, col, lombarda, coles de Bruselas. El NHS cita la chirivía en palitos blandos cocidos («soft cooked sticks of parsnip»).
- **fruta** (fruta blanda): frambuesa, mora, caqui, nectarina, paraguaya, papaya, chirimoya, níspero.
- **fruta-dura**: membrillo.
- **cereal**: mijo, trigo sarraceno, bulgur. La preparación general del tipo ya recoge lo del CDC sobre los granos enteros (molidos o chafados).
- **pescado**: jurel, abadejo, rape, rodaballo, salmonete.
- **marisco**: sepia, pulpo, langostino, berberecho.
- **Sin tipo («otro»)**: ajo y salmorejo. En su ficha solo salen sus líneas propias.

**Seguridad propia** (`foodSafety`):
- **frambuesa y mora**: «Nunca entera: cortada o chafada.» El CDC (Choking Hazards, 11/03/2026) incluye entre los riesgos «Uncut grapes, berries, cherries, or melon balls». Es la misma línea que la fresa. **recomendación de CDC** [cdc-choking]
- **membrillo**: «Crudo es duro: cocido o al horno, nunca en trozos crudos.» El CDC habla de «Pieces of hard raw vegetables or fruit», y la AAP, de «Raw fruit chunks, such as apple pieces». **consenso** [cdc-choking, aap-choking]

**Motivos** (`motives`): son fragmentos literales de cada cautela de `alimentacion.json`.
- Atragantamiento: «Quitar el hueso» en nectarina, paraguaya y níspero; «Quitar las pepitas» en papaya y chirimoya. El NHS lo dice así: «remove hard pips and stones from fruits».
- Alérgeno: mijo, trigo sarraceno, bulgur y salmorejo.
- Contaminante (mercurio): sepia, pulpo, jurel, abadejo, rape, rodaballo, salmonete, langostino y berberecho. Rape, rodaballo y salmonete llevan además una línea de cantidad.
- Preparación: langostino y berberecho («Bien cocinado (no crudo)»). Lo dice ya la preparación general del marisco, así que se marcan en `motivesCoveredByType` igual que la gamba.
- Salmorejo: alérgeno (pan), preparación (sin sal añadida, porque suele hacerse en casa) y otro (jamón o huevo por encima, aparte).

**Independencia de las fuentes usadas** (todas estaban ya en el proyecto):

| sourceId | Organismo | Independencia |
|---|---|---|
| aep-ac-2018 | AEP (Comités de Lactancia Materna y Nutrición) | independiente (sociedad científica) |
| aep-csv-atragantamiento-2024 | AEP, Comité de Soporte Vital | independiente (sociedad científica) |
| aesan-mercurio-2019 | AESAN (Ministerio) | independiente (organismo público) |
| aesan-nitratos | AESAN (Ministerio) | independiente (organismo público) |
| nhs-first, nhs-avoid | NHS (Reino Unido) | independiente (organismo público) |
| cdc-choking | CDC (EE. UU.) | independiente (organismo público) |
| aap-choking | AAP, HealthyChildren.org | independiente (sociedad científica) |
| ue-1169-2011 | Unión Europea | independiente (norma) |

Lo que se consultó y se descartó (prensa, blogs y marcas de comida infantil sobre especias) es comercial o secundario y no sostiene nada; ver «NO VERIFICADO» en `alimentacion.md` §11.
