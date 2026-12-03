# Los dientes de leche: información general

> **Retirado de la app en la 2.2.1 (D79).** La familia no quiere los dientes en el cuaderno; esta investigación se queda como historia, por si algún día se retoma. `src/content/teeth.json` y `teeth.ts` ya no existen.

**Esto es información general. No describe a nuestra hija ni sustituye al pediatra.**
Fecha de consulta de las fuentes: 2026-10-26. Datos estructurados en `dientes.json` (mismos `sourceIds`); de ahí sale `src/content/teeth.json`, que lee `src/content/teeth.ts` (los 20 dientes con su ventana).

**Pregunta guía**: los 20 dientes de leche, en qué orden y en qué ventanas de edad suelen salir, y que la variación es grande; las molestias y qué hacer (y qué no: geles para las encías, collares de ámbar); el primer cepillado y el flúor. Sin valorar: la app nunca dice que un diente «tarda» ni resalta uno «pendiente para su edad».

Etiquetas: **consenso** (dos o más organismos coinciden) · **recomendación de X** (un solo organismo; varias páginas de la AEP, o la AEP y su sección AEPap, cuentan como uno) · **orientativo / poca evidencia** · **NO VERIFICADO**.

**Cómo se ha usado cada fuente** (plan de la 2.2.0, tarea 9, tras la revisión R2):
- **Para familias, primero**: AEP En Familia (tres páginas de PrevInfad), el NHS (cuatro páginas) y, para las ventanas de cada diente, la tabla de la ADA. Sostienen las afirmaciones.
- **La AAP no suma a la ADA en las ventanas**: su página reproduce la tabla de la ADA («Used with permission from the American Dental Association»), así que son una sola fuente. En lo demás (orden, fiebre, geles, collares, cepillado) la AAP sí es un organismo distinto.
- **La SEOP solo acompaña**: es una sociedad científica, pero tiene como colaboradoras a marcas que venden lo que se trata aquí (Suavinex, MAM, Colgate, Chicco, ISDIN y Oral-B, en su página de colaboradores), y toda su web lleva el logo de la ACFF (Alliance for a Cavity-Free Future), una alianza que apoya Colgate-Palmolive. Sus preguntas frecuentes para familias no llevan marca; su documento de flúor de 2019 tampoco, pero recomienda, «siempre que se pueda», una pasta con arginina al 1,5 % y zinc, un ingrediente que no está en todas las marcas. No sostienen nada por sí solos: acompañan a lo que la AEP ya dice.
- **La FDA** (para familias, 2024) acompaña en lo que no hay que usar (geles, homeopáticos, joyas de dentición) y en cómo tiene que ser el mordedor.
- **Para profesionales**: PrevInfad (2011, con su propio aviso de que pasan de 5 años) y la tabla de la AAPD. Solo para contrastar; lo que solo dicen ellas se queda aquí.
- **La AEMPS**: no tiene, que se encuentre, un aviso sobre geles ni collares. Ver «NO VERIFICADO».
- **Nada de dosis** (D45): ni cantidades de analgésico, ni desde qué edad se da cada uno.

---

## 1. Cuántos son y cómo se nombran

- Son 20: diez arriba y diez abajo, cinco a cada lado del centro. **consenso** [ada-eruption, aap-teething-pain]
  - Desde el centro: incisivo central, incisivo lateral, colmillo (canino), primera muela y segunda muela (ADA: «central incisor, lateral incisor, canine (cuspid), first molar, second molar»; AAP: «Babies are born with all 20 primary teeth already in their jaws»).
- La notación de dos cifras de la FDI (ISO 3950) da a cada diente de leche un número: la primera cifra es el cuadrante (5, arriba a su derecha; 6, arriba a su izquierda; 7, abajo a su izquierda; 8, abajo a su derecha) y la segunda, la posición desde el centro (1, incisivo central, a 5, segunda muela). Es una convención, no una afirmación de salud: la app la usa por dentro (`51`…`85`) y **nunca la enseña** (la familia dice «el de arriba a la izquierda»). Derecha e izquierda son las de ella. [iso-3950]
  - El texto de la norma no es abierto; la correspondencia de cuadrantes y posiciones se ha comprobado en varias fuentes secundarias que coinciden.

## 2. El orden

- Los primeros suelen ser los incisivos centrales de abajo, los dos de delante. **consenso** [aep-ef-dientes, aap-first-tooth, nhs-teething-symptoms, seop-faq-0-2]
  - AEP: «casi siempre, son los incisivos inferiores (los de delante y en el centro, abajo)». AAP: «almost always the lower front teeth». NHS: los de abajo suelen salir antes que los de arriba, «for example, the bottom front teeth». SEOP: «comúnmente uno de los incisivos inferiores frontales».
- Después suelen venir los incisivos centrales de arriba, los laterales, las primeras muelas, los colmillos y, los últimos, las segundas muelas: los colmillos suelen salir después de las primeras muelas, aunque estén más adelante. **consenso** [nhs-teething-symptoms, aap-teething, fys-dientes-leche]
  - NHS: centrales, laterales, primeras muelas, colmillos y segundas muelas. AAP: los centrales, luego los opuestos, «the first molars come in next, followed by the canines». Familia y Salud (AEPap): el mismo orden, «en orden secuencial».
- Suelen estar los 20 antes de los 3 años. **consenso** [aep-ef-dientes, aap-first-tooth, nhs-teething-symptoms, seop-faq-0-2]
  - AEP: «Antes de los 3 años suele completarse». AAP: «by age 3». NHS: «by the time they are 2 to 3 years old». SEOP: «hacia los 3 años». Familia y Salud (AEPap): «alrededor de los 30 meses».

## 3. Las ventanas de cada diente (orientativo)

Una sola fuente primaria por par de dientes (el derecho y el izquierdo de cada tipo), como pide el plan. **La AEP no publica una ventana por diente**: da la de los primeros dientes, que casi siempre son los incisivos centrales de abajo. Por eso:
- **Incisivos centrales de abajo**: la AEP (de 6 a 12 meses), lo mismo que ya dice Su desarrollo del primer diente (`development.json`, `primer-diente`).
- **Los otros nueve pares**: la tabla de la ADA, la única fuente para familias con una ventana por diente, arriba y abajo por separado.

Todas **orientativo**: las fuentes coinciden en que hay mucha variación («No hay reglas fijas», AEP) y no coinciden entre ellas en las cifras (ver «Las fuentes no coinciden»). En la app, cada ventana va con «no hay reglas fijas» al lado.

| Par (FDI) | Diente | Suele salir (meses) | Fuente |
|---|---|---|---|
| 71 y 81 | Incisivos centrales de abajo | 6–12 | aep-ef-dientes («Los primeros dientes suelen salir entre los 6 y los 12 meses»). La AEP lo dice de los primeros dientes, no de este par: el alcance va a la app (`scope`: «Los primeros dientes, que casi siempre son estos»). La ADA y Familia y Salud, que dan una cifra para este par, dicen de 6 a 10 |
| 51 y 61 | Incisivos centrales de arriba | 8–12 | ada-eruption |
| 52 y 62 | Incisivos laterales de arriba | 9–13 | ada-eruption |
| 72 y 82 | Incisivos laterales de abajo | 10–16 | ada-eruption |
| 54 y 64 | Primeras muelas de arriba | 13–19 | ada-eruption |
| 74 y 84 | Primeras muelas de abajo | 14–18 | ada-eruption |
| 53 y 63 | Colmillos de arriba | 16–22 | ada-eruption |
| 73 y 83 | Colmillos de abajo | 17–23 | ada-eruption |
| 75 y 85 | Segundas muelas de abajo | 23–31 | ada-eruption |
| 55 y 65 | Segundas muelas de arriba | 25–33 | ada-eruption |

### Las fuentes no coinciden: cuándo sale cada uno

| Quién | Qué dice | Tipo de fuente |
|---|---|---|
| AEP En Familia | Los primeros, entre los 6 y los 12 meses; casi siempre los incisivos centrales de abajo. Antes de los 3 años suelen estar todos. | familias |
| ADA (tabla de 2012; la AAP la reproduce) | Incisivos centrales: de 6 a 10 meses abajo y de 8 a 12 arriba. Laterales: de 9 a 13 arriba y de 10 a 16 abajo. Primeras muelas: de 13 a 19 arriba y de 14 a 18 abajo. Colmillos: de 16 a 22 arriba y de 17 a 23 abajo. Segundas muelas: de 23 a 31 abajo y de 25 a 33 arriba. | familias |
| NHS (revisada el 14-may-2026) | Hacia los 6 meses los incisivos centrales, hacia los 8 los laterales, hacia los 12 las primeras muelas, hacia los 18 los colmillos y hacia los 24 las segundas muelas; sin separar arriba y abajo. | familias |
| AAP, en sus propias páginas | «between 6 and 12 months» (2022) y «between 6 to 10 months» (2025) para los primeros; que empiezan a salir hacia los 4 a 7 meses (2024; la FDA lo repite). | familias |
| SEOP (preguntas frecuentes, 2025) | El primero, «alrededor de los 6 meses»; los 8 de delante, «entre los 9 y 12 meses». | familias (solo acompaña) |
| Familia y Salud (AEPap, 2018) | Los incisivos centrales de abajo, «entre 6 y 10 meses»; todos, alrededor de los 30 meses. | familias (sección de la AEP) |
| AAPD (Logan y Kronfeld, 1933, adaptada en 2003) | Incisivos centrales, de 6 a 10 arriba y de 5 a 8 abajo; laterales, de 8 a 12 y de 7 a 10; colmillos, de 16 a 20; primeras muelas, de 11 a 18; segundas, de 20 a 30. «Many otherwise normal infants do not conform strictly to the stated schedule.» | profesionales |

**orientativo**. Lo que sí comparten todas: el orden (apartado 2), que hay mucha variación y que hacia los 3 años suelen estar los 20. En la app, el bloque «Las fuentes no coinciden» (D29) nombra a la AEP, la ADA (con la AAP) y el NHS; las demás se quedan aquí (la SEOP solo acompaña; Familia y Salud es la AEP; la AAPD es para profesionales). [aep-ef-dientes, ada-eruption, aap-first-tooth, nhs-teething-symptoms]

- El primer diente: la AEP y la AAP (2022) dicen de 6 a 12 meses, la ADA y Familia y Salud de 6 a 10 para los incisivos centrales de abajo. Su desarrollo ya dice «entre los 6 y los 12 meses» (AEP), y el mapa de dientes dirá lo mismo de esos dos dientes: no hay que cambiar `development.json`.

## 4. Mucha variación

- No hay reglas fijas: a algunos les salen antes (hay bebés que nacen con algún diente) y a otros les tardan más en salir. **consenso** [aep-ef-dientes, nhs-teething-symptoms, aap-first-tooth]
  - AEP: «No hay reglas fijas, como en tantas otras cosas del desarrollo del niño. A algunos les salen antes (incluso hay niños que nacen con dientes) y a otros les tardan más en salir». NHS: algunos empiezan antes de los 4 meses y otros después de los 12; «Some babies are even born with their first teeth». AAP: «some babies may not have any teeth by their first birthday».
- A quien le salen después, también se le cambian después por los definitivos. **recomendación de AEP** [aep-ef-dientes] («el tardío también lo será a la hora de cambiar los dientes "de leche" por la dentición definitiva»)
- Hacia los 3 meses muchos bebés se meten las manos en la boca: suele ser su forma de explorar, no los dientes, que suelen tardar todavía unos meses. **consenso** [aep-ef-dientes, aap-first-tooth]
  - AEP: «lo más habitual es que este comportamiento se deba a que bebé reconoce el entorno metiendo en su boca todo lo que alcanza»; los dientes «no van a salir probablemente hasta 3 o 4 meses más tarde». AAP: a los 3 meses aumenta la saliva y se meten las manos en la boca, «but a first tooth usually appears around 6 months old».

## 5. Las molestias

- Muchos bebés no notan nada; otros están más inquietos, babean más y lo muerden todo cuando la encía está hinchada y algo roja. **consenso** [aep-ef-dientes, nhs-teething-symptoms, aap-teething-pain]
  - El NHS añade una mejilla colorada, frotarse la oreja y dormir peor; la AAP, que el llanto de más puede ser de otra cosa. No entran: no cambian lo que se hace.
- A veces sale un pequeño hematoma en la encía antes del diente (más a menudo, de una muela): no tiene importancia y el diente acaba saliendo. **recomendación de AEP** [aep-ef-dientes]
- Babear más puede irritarle la piel de alrededor de la boca; limpiarle la cara con suavidad puede ayudar a evitarlo. **consenso** [nhs-teething-tips, aap-teething-pain] (lo de limpiarle la cara es del NHS, «may help»; la AAP dice que el sarpullido viene de las babas)

## 6. La fiebre y otros síntomas

- **La fiebre no se debe a los dientes: si tiene fiebre o se la nota enferma o decaída, hay que consultar con su pediatra.** **recomendación de AEP** [aep-ef-dientes, aep-ef-fiebre]
  - Es la misma frase, con las mismas fuentes, que la guía de la fiebre (`fiebre.md`, apartado 9; `fiebre.json → teeth`). AEP: «No producen fiebre» y «Si hay fiebre o los padres notan al niño enfermo o decaído, deben acudir al pediatra, porque estos síntomas no son debidos a la erupción de los dientes». AEP, «Fiebre. ¿Qué hay que saber?»: «No se ha comprobado que la erupción de los dientes produzca fiebre».
  - **Matiz entre fuentes** (no cambia la frase): el NHS dice que la temperatura puede subir algo, «slightly raised but less than 38C»; la AAP, que puede subir un poco, pero que la fiebre de verdad (más de 38 °C) no se asocia a los dientes (2022) o que no pasa de 38,3 °C (2024); la SEOP, que «no suele causar fiebre alta». Coinciden con la AEP en lo que dice la frase: lo que ya es fiebre no es de los dientes. Para ninguna de ellas una décima de más es fiebre, y la app no aplica ninguna cifra a una temperatura apuntada.
- Tampoco hay que achacar a los dientes la diarrea o los vómitos: puede ser otra enfermedad. **consenso** [aep-ef-dientes, nhs-teething-symptoms, aap-teething-pain]
  - AEP: no se debe atribuir a la dentición «fiebre alta, malestar importante, diarrea, vómitos… porque el niño podría tener una enfermedad no relacionada». NHS: «Some people think that teething causes symptoms such as diarrhoea, but there's no evidence to support this». AAP: «Teething does not change the way your baby's gut works».
  - «Fiebre alta» es la expresión de la AEP; la app no la usa (no valora una cifra) y la frase de la fiebre ya está arriba.

## 7. Qué hacer

- No hace falta tratar la salida de los dientes, ni llevarla al médico por eso. **recomendación de AEP** [aep-ef-dientes] («No es necesario tratar la salida de los dientes, ni es necesario acudir al médico por este motivo»)
- Para aliviarla: algo frío para morder (un mordedor o el chupete enfriados en la nevera) o frotarle la encía con un dedo limpio o con una cucharilla fría. **consenso** [aep-ef-dientes, nhs-teething-tips, aap-teething-pain]
- El mordedor, firme y no relleno de líquido, y en la nevera, no en el congelador: congelado se pone demasiado duro para sus encías. **consenso** [nhs-teething-tips, aap-teething, aap-first-tooth, fda-teething]
  - NHS: «Never put a teething ring in the freezer, as it could damage your baby's gums». AAP: «The teethers that you freeze tend to get too hard» y «solid, not liquid-filled, teething rings». FDA: «a firm (not liquid-filled) teether made of rubber (…) Make sure the teething ring is not frozen. If the object is too hard, it can hurt the child's gums». (La AAP, en otra página, propone una toallita húmeda congelada; no entra.)
- Que muerda solo cosas seguras: nada que pueda soltar trozos, como una zanahoria cruda, porque podría atragantarse. **recomendación de AEP** [aep-ef-dientes]
  - El NHS propone lo contrario desde los 6 meses («raw fruit and vegetables»): no entra (ver «Lo que no entra»).
- Lo que calma es la presión sobre la encía, no el producto que se ponga: por eso lo mejor son las medidas físicas, como la presión y el frío. **recomendación de AEP** [aep-ef-dientes] («lo que realmente calma el posible dolor en la encía es la presión ejercida al aplicar el producto»)
- Si una noche está muy incómoda, se le puede dar un analgésico por boca (paracetamol o ibuprofeno), nunca sobre las encías; cuál puede tomar a su edad y cuánto, por su peso, lo dicen el prospecto y su pediatra. **consenso** [aep-ef-dientes, nhs-teething-tips, aap-first-tooth]
  - «A su edad» recoge, sin dar ninguna edad, lo que dice la guía de la fiebre: con menos de 3 meses, ninguna medicina sin que la haya visto un médico.
  - AEP: «si el niño está muy incómodo por la noche (…) se le puede administrar un analgésico a las dosis habituales (paracetamol o ibuprofeno) en forma de jarabe. No se deben aplicar sobre las encías»; durante el día «sería excesivo tratarle durante las 24 horas». NHS: «a sugar-free painkilling medicine». AAP: con su pediatra, la dosis por su peso.
  - Las edades desde las que se da cada uno (NHS: paracetamol desde los 2 meses e ibuprofeno desde los 3; AAP: ibuprofeno desde los 6) no entran (D45).

## 8. Qué no

- Geles con benzocaína para las encías, no: pueden producir metahemoglobinemia, una enfermedad de la sangre que puede ser peligrosa. **consenso** [aep-ef-dientes, aap-first-tooth, aap-teething-pain, fda-teething]
  - AEP: «se ha visto que los geles que contienen benzocaína pueden producir una enfermedad de la sangre llamada metahemoglobinemia, que puede ser peligrosa, por lo que no son aconsejables». AAP: «Do not use (…) gels with benzocaine». FDA: los de benzocaína o lidocaína «offer little to no benefit and are associated with serious risks». Lo de la lidocaína, ver «Lo que no entra».
  - El NHS no nombra la benzocaína: dice que no hay pruebas de que los geles funcionen, que se prueben antes los mordedores y los analgésicos y, si se usa uno, que sea para niños pequeños. Ver «Lo que no entra».
- Collares de ámbar, no: no alivian nada y pueden estrangularla, como cualquier cosa alrededor del cuello; si se rompen, puede atragantarse con una cuenta. **consenso** [aep-ef-dientes, aap-amber, aap-first-tooth, fda-teething]
  - AEP: «no producen ningún beneficio sobre la dentición y (…) tienen peligro de poder producir estrangulamiento, como cualquier otro objeto colocado alrededor del cuello». AAP: «no research to support the necklace's effectiveness»; riesgo de estrangulamiento y de atragantamiento con las cuentas; aviso de la FDA de diciembre de 2018. FDA (2024): muertes y lesiones graves, «including strangulation and choking, caused by teething jewelry». Lo de las cuentas es de la AAP y la FDA.
- Tampoco pastillas o geles homeopáticos o «naturales»: también pueden ser tóxicos. **consenso** [aep-ef-dientes, aap-first-tooth, nhs-teething-tips, fda-teething]
  - AEP: «ante el riesgo de que estos medicamentos, aunque sean "naturales", puedan producir toxicidad». AAP: nada de pastillas ni geles homeopáticos (algunos llevaban belladona). NHS: «Homeopathic products are not recommended for teething».

## 9. El primer cepillado y el flúor

- Desde que sale el primer diente, se le limpian los dientes dos veces al día, una de ellas antes de dormir. **consenso** [aep-ef-fluor, aep-ef-primer-diente, seop-faq-0-2, nhs-baby-teeth, aap-first-tooth]
- Hasta los 3 años, con pasta de dientes de 1000 ppm de flúor y la cantidad de un grano de arroz. **consenso** [aep-ef-fluor, aep-ef-primer-diente, nhs-children-teeth, seop-faq-0-2]
  - AEP: «desde la salida del primer diente se debe iniciar la limpieza con pasta dental con 1000 ppm de ión flúor (…) La cantidad de pasta será como un grano de arroz». NHS: «no less than 1,000ppm», «a smear». SEOP: 1000 ppm, «un grano de arroz». AAP: «a smear (…) the size of a grain of rice», sin cifra de flúor. PrevInfad (2011): 1000 ppm, «raspado o mancha».
- Con una gasa, un dedil de silicona o un cepillo pequeño, del tamaño de su boca. **consenso** [aep-ef-fluor, nhs-baby-teeth] (la gasa y el dedil son de la AEP; el NHS dice «a baby toothbrush»)
- De los 3 a los 6 años, la cantidad de un guisante. **consenso** [aep-ef-fluor, nhs-baby-teeth, aap-first-tooth]
  - Cuánto flúor a esa edad no coincide del todo (AEP: de 1000 a 1450 ppm según el riesgo de caries; NHS: de 1000 a 1500; SEOP 2019: 1000): no entra hasta que haga falta (la app la mostrará como pronto a los 3 años; se revisa entonces).
- Cuando sepa, que escupa la pasta después de cepillarse, sin enjuagarse con agua: así el flúor hace más efecto. **consenso** [aep-ef-fluor, nhs-baby-teeth, aap-first-tooth, seop-faq-0-2]
  - AEP: «se recomienda escupir la pasta (…) pero no enjuagarse con agua». NHS: «encourage your child to spit the toothpaste out afterwards. There's no need to rinse». AAP: «When your child is able, teach them to spit out the excess toothpaste». SEOP: «A medida que el niño crezca, enséñale a escupir».
- Hasta los 7 u 8 años, un adulto la cepilla o la ayuda; después, conviene seguir mirando cómo lo hace. **consenso** [aep-ef-fluor, nhs-baby-teeth, aap-first-tooth]
  - AEP «Flúor»: lo hace un adulto «hasta aproximadamente los 8 años de edad y a partir de ahí supervisado hasta la adolescencia». NHS: «Carry on helping your child brush their teeth (…) until they're at least 7». AAP: «monitor and assist their child while brushing until they are around 7 or 8». Solo la AEP dice que lo haga el adulto; las otras, que la ayude: la frase dice las dos cosas. La AEP, en «Cepillado de los dientes» (2018), dice «hasta que el niño tenga unos 6 años»: se sigue la de flúor, que coincide con las demás.
- Que no chupe ni coma pasta del tubo. **consenso** [aep-ef-fluor, nhs-baby-teeth]
- Que no se duerma con el biberón de leche ni de otro líquido dulce, y el chupete, nunca mojado en azúcar, miel ni nada dulce. **consenso** [aep-ef-primer-diente, aap-first-tooth, aap-teething, nhs-baby-teeth]
  - Lo de no dormirse con el biberón de leche es de la AEP y la AAP; el NHS sostiene lo de las bebidas dulces y el chupete (por la noche, solo leche materna, de fórmula o agua hervida).

---

## Lo que no entra en la app

| Qué | Fuente | Por qué no entra |
|---|---|---|
| Darle fruta y verdura cruda para morder desde los 6 meses | nhs-teething-tips | La AEP dice lo contrario (nada que suelte trozos, como una zanahoria cruda) y la guía de alimentación de la app pone la manzana y la zanahoria crudas entre lo que evitar por el atragantamiento |
| Usar un gel para la dentición de farmacia, si se decide usar uno | nhs-teething-tips | La AEP desaconseja los de benzocaína y dice que lo que alivia es la presión; la app no recomienda productos |
| Desde qué edad se da cada analgésico (NHS: paracetamol desde los 2 meses, ibuprofeno desde los 3; AAP: ibuprofeno desde los 6) | nhs-teething-tips, aap-first-tooth | Edades mínimas de cada medicina (D45), y no coinciden |
| Que los que tardan más no deben preocupar porque puede ser herencia | aap-teething | Una sola fuente, que además choca con el criterio de PrevInfad para profesionales (abajo); la app no valora la edad de un diente ni en un sentido ni en otro |
| Que «se considerará anormal» que no haya salido ninguno a los 15 meses, o que falte alguno a los 30 | previnfad-bucodental | Criterio para profesionales, de 2011 (la propia página avisa de que pasan de 5 años); la app no valora |
| Cuándo ir por primera vez al dentista (NHS, AAP y SEOP: con el primer diente o antes del año; Familia y Salud: cuando estén todos, y revisiones desde los 2) | nhs-children-teeth, aap-teething, seop-faq-0-2, fys-dientes-leche | Coinciden el NHS, la AAP y la SEOP, pero no la de la AEP (Familia y Salud), y no se ha investigado qué cubre la sanidad pública en Andalucía; lo dice su pediatra |
| Los geles o soluciones con lidocaína para las encías | fda-teething, aap-teething-pain | Lo dicen la FDA y la AAP, pero no la AEP, y no se ha investigado qué hay a la venta en España; la frase de la benzocaína ya dice que los geles, no |
| El barniz de flúor en la consulta (NHS: desde los 3 años, dos veces al año; AAP: con el primer diente; AEP: solo a los niños con riesgo de caries) | nhs-children-teeth, aap-first-tooth, aep-ef-fluor | No coinciden, y lo decide el profesional |
| Suplementos de flúor en gotas o pastillas | aep-ef-fluor, aap-first-tooth, previnfad-bucodental | La AEP: casi nunca y solo si lo indica el dentista; la AAP los liga al agua del grifo de EE. UU. No es algo que la familia decida |
| Desde cuándo el hilo dental (AEP «Flúor»: desde que salen las muelas; AEP «Cepillado»: cuando los dientes se tocan, entre los 2 y los 6 años) | aep-ef-fluor, aep-ef-cepillado | Las dos páginas de la AEP no coinciden; se revisará cuando le toque |
| Cuánto flúor de los 3 a los 6 años (AEP 1000–1450 ppm; NHS 1000–1500; SEOP 1000) | aep-ef-fluor, nhs-children-teeth, seop-fluor-2019 | No coinciden del todo y la niña tiene meses; la cantidad (un guisante) sí entra |
| Evitar las tomas de pecho largas y seguidas por la noche una vez que hay dientes | aep-ef-primer-diente | Toca la lactancia, con su propia guía; hay recomendaciones conjuntas de la SEOP y la AEP que no se han investigado aquí |
| Las pastas de 250 o 500 ppm para los menores de 6 años | aepap-psi-2009 (PSI de AEPap, 2009) | Superado: la AEP y PrevInfad dicen hoy 1000 ppm desde el primer diente |
| La tabla de la AAPD (Logan y Kronfeld) | aapd-growth | Para profesionales; solo sirve para ver que las tablas no coinciden |
| Las molestias que da el NHS además (una mejilla colorada, frotarse la oreja, dormir peor) | nhs-teething-symptoms | No cambian lo que se hace; la frase de las molestias ya dice lo común |
| Cuándo se caen los de leche (ADA: de los 6 a los 12 años) | ada-eruption | No es de esta edad |

## NO VERIFICADO

- **Un aviso de la AEMPS sobre los geles con benzocaína o los collares de ámbar**: no se ha encontrado (búsquedas en aemps.gob.es, sanidad.gob.es y consumo.gob.es, dos veces: en la investigación y en la revisión; el buscador propio de la AEMPS carga con JavaScript y no se ha podido usar desde fuera). Lo que sí está en CIMA es la ficha técnica de un gel con benzocaína al 5 % autorizado para la dentición «en niños a partir de 4 meses» (CIMA 47137), que menciona la metahemoglobinemia por sobredosis. La ficha la redacta el titular del medicamento (comercial): no sostiene nada, y la app sigue a la AEP.
- **Una ventana por diente de la AEP o de un organismo español**: no la hay, que se encuentre (ni AEP En Familia, ni PrevInfad, ni la Junta, ni el Ministerio). Hay un estudio con niños de la Comunidad de Madrid (Universidad Complutense) que no se ha leído entero.
- **De qué estudio sale la tabla de la ADA**: la tabla no lo dice. Sus cifras coinciden con las que se suelen atribuir a Lunt y Law (JADA, 1974), pero no se ha podido leer ese artículo.
- **La fecha de las páginas de AEP En Familia sobre los dientes**: la web nueva no la muestra.

---

## Fuentes

| sourceId | Organismo | Documento | Para | Independencia | URL |
|---|---|---|---|---|---|
| aep-ef-dientes | AEP – En Familia (PrevInfad) | Le están saliendo los dientes a mi bebé (M. J. Esparza Olcina; la web nueva no muestra fecha) | familias | independiente (sociedad científica) | https://www.aeped.es/enfamilia/salud-en-familia/le-estan-saliendo-dientes-mi-bebe |
| aep-ef-fluor | AEP – En Familia (PrevInfad) | Flúor: previene caries, cómo aplicarlo y quién (M. J. Esparza Olcina; sin fecha en la web nueva) | familias | independiente (sociedad científica) | https://www.aeped.es/enfamilia/salud-en-familia/fluor-previene-caries-como-aplicarlo-quien |
| aep-ef-primer-diente | AEP – En Familia (PrevInfad) | Dientes del bebé. ¿Hay que limpiar ya el primer diente del bebé? (M. J. Esparza Olcina; 9-dic-2018, según el listado de En Familia) | familias | independiente (sociedad científica) | https://www.aeped.es/enfamilia/salud-en-familia/dientes-bebe-hay-que-limpiar-ya-primer-diente-bebe |
| aep-ef-cepillado | AEP – En Familia (PrevInfad) | Cepillado de los dientes (M. J. Esparza Olcina; 12-dic-2018, según el listado; solo para «Lo que no entra») | familias | independiente (sociedad científica) | https://www.aeped.es/enfamilia/salud-en-familia/cepillado-dientes |
| aep-ef-fiebre | AEP – En Familia | Fiebre. ¿Qué hay que saber? (8-jul-2011; la misma que cita la guía de la fiebre) | familias | independiente (sociedad científica) | https://www.aeped.es/enfamilia/salud-en-familia/la-fiebre |
| fys-dientes-leche | AEPap – Familia y Salud | Los dientes de leche, ¿por qué son tan importantes? (L. A. Moreno López, odontólogo, Universidad Complutense; 8-ago-2018) | familias | independiente (AEPap, sección de la AEP: no suma organismo) | https://www.familiaysalud.es/vivimos-sanos/higiene/salud-bucodental/los-dientes-de-leche-por-que-son-tan-importantes |
| previnfad-bucodental | PrevInfad (AEPap) / PAPPS | Vitoria Miñana I. Promoción de la salud bucodental. Recomendación (actualizada en marzo de 2011; la página avisa de que pasan de 5 años) | profesionales | independiente (sociedad científica) | https://previnfad.aepap.org/recomendacion/bucodental-rec |
| aepap-psi-2009 | AEPap | Programa de Salud Infantil: Promoción de la salud bucodental (2009; solo para «Lo que no entra») | profesionales | independiente (sociedad científica) | https://aepap.org/wp-content/uploads/2024/02/PSI-Promocion-de-la-salud-bucodental.pdf |
| seop-faq-0-2 | SEOP | Preguntas frecuentes: Cuidado dental en niños de 0 a 2 años (25-feb-2025; modificada el 11-mar-2025) | familias | sociedad científica con colaboradores comerciales del tema (Suavinex, MAM, Colgate, Chicco, ISDIN, Oral-B); la página no lleva marca, pero sí, como toda la web, el logo de la ACFF, una alianza que apoya Colgate-Palmolive. Solo acompaña | https://www.odontologiapediatrica.com/para-padres/preguntas-frecuentes/0-2-anos/ |
| seop-fluor-2019 | SEOP | La Sociedad Española de Odontopediatría informa: uso de compuestos fluorados para uso individual (2019; alojado por Rioja Salud) | profesionales | como la anterior; el documento no lleva marca, pero recomienda, «siempre que se pueda», una pasta con arginina al 1,5 % y zinc, un ingrediente que no está en todas las marcas. Solo acompaña | https://riojasalud.es/files/content/ciudadanos/escuela-salud/cuida-tu-salud/salud-bucodental/2019_SEOP%20Profesionales_Uso%20de%20compuestos%20fluorados.pdf |
| ada-eruption | ADA (American Dental Association) | Eruption Charts y su tabla «Primary Tooth Development» (PDF de 2012), en MouthHealthy | familias | independiente (asociación profesional de dentistas, sin ánimo de lucro, no sociedad científica; cobra a los fabricantes por evaluar productos para su Sello ADA, pero la tabla no es de ningún producto y la página no lleva patrocinio). **La AAP reproduce su tabla: no son dos fuentes** | https://www.mouthhealthy.org/all-topics-a-z/eruption-charts (PDF: https://www.mouthhealthy.org/-/media/project/ada-organization/ada/mouthhealthy/files/activity-sheets/adaprimarytoothdev_eng.pdf) |
| aap-first-tooth | AAP – HealthyChildren | Baby's First Tooth: 7 Facts Parents Should Know (actualizada el 19-nov-2022) | familias | independiente (sociedad científica; la web HealthyChildren tiene patrocinadores, ninguno de dientes: Regeneron, Sanofi, Genentech, BioMarin, Newport Healthcare y Goldfish Swim School). La tabla que incluye es la de la ADA | https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/Babys-First-Tooth-Facts-Parents-Should-Know.aspx |
| aap-teething | AAP – HealthyChildren | When Does Teething Start? (de Caring for Your Baby and Young Child, 7.ª ed., 2019; actualizada el 26-jun-2024) | familias | como la anterior | https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/Teething-4-to-7-Months.aspx |
| aap-teething-pain | AAP – HealthyChildren (Section on Oral Health) | Teething Pain Relief: How to Soothe Your Baby's Discomfort (actualizada el 9-jul-2025) | familias | como la anterior | https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/teething-pain.aspx |
| aap-amber | AAP – HealthyChildren | Teething Necklaces and Beads: A Caution for Parents (actualizada el 20-dic-2018) | familias | como la anterior | https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/Amber-Teething-Necklaces.aspx |
| aapd-growth | AAPD | Reference Manual, Resource section: Dental Growth and Development (Logan y Kronfeld, 1933, adaptada en 2003; PDF de 2016) | profesionales | independiente (sociedad científica) | https://www.aapd.org/assets/1/7/RS_DentGrowthandDev1.PDF |
| nhs-teething-symptoms | NHS | Baby teething symptoms (revisada el 14-may-2026; próxima, 14-may-2029) | familias | independiente (organismo público) | https://www.nhs.uk/baby/babys-development/teething/baby-teething-symptoms/ |
| nhs-teething-tips | NHS | Tips for helping your teething baby (revisada el 23-oct-2025; próxima, 23-oct-2028) | familias | independiente (organismo público) | https://www.nhs.uk/baby/babys-development/teething/tips-for-helping-your-teething-baby/ |
| nhs-baby-teeth | NHS | Looking after your baby's teeth (revisada el 1-abr-2025; próxima, 1-abr-2028) | familias | independiente (organismo público) | https://www.nhs.uk/baby/babys-development/teething/looking-after-your-babys-teeth/ |
| nhs-children-teeth | NHS | Taking care of children's teeth (revisada el 30-jun-2025; próxima, 30-jun-2028) | familias | independiente (organismo público) | https://www.nhs.uk/live-well/healthy-teeth-and-gums/taking-care-of-childrens-teeth/ |
| fda-teething | FDA | Safely Soothing Teething Pain in Infants and Children, Consumer Updates (26-jun-2024) | familias | independiente (organismo público de EE. UU.) | https://www.fda.gov/consumers/consumer-updates/safely-soothing-teething-pain-infants-and-children |
| cima-47137 | AEMPS (CIMA) | Ficha técnica de un gel con benzocaína al 5 % para la dentición (solo para «NO VERIFICADO») | profesionales | comercial (la redacta el titular; la autoriza la AEMPS) | https://cima.aemps.es/cima/pdfs/ft/47137/FT_47137.pdf |
| iso-3950 | ISO / FDI | ISO 3950, Dentistry — Designation system for teeth and areas of the oral cavity (la notación de dos cifras de la FDI; la URL es la de la edición de 1984, que la da por sustituida, hoy por la de 2016, cuya página no se ha podido abrir: iso.org bloquea las descargas) | convención | independiente (organismo de normalización) | https://www.iso.org/standard/9600.html |

Notas sobre las fuentes:
- Las páginas de En Familia se leyeron en la web nueva de la AEP (`www.aeped.es/enfamilia/…`), como en `fiebre.md`. Las tres de PrevInfad son de la misma autora y no siempre coinciden entre sí (hasta qué edad cepillan los adultos; desde cuándo el hilo dental): se dice dónde.
- La AEPap (PrevInfad, Familia y Salud) es una sección de la AEP: no cuenta como un organismo distinto para el `consenso`.
- La AAP y la ADA dan la misma tabla de ventanas: la de la AAP lleva «Used with permission from the American Dental Association». Para las ventanas cuentan como una sola fuente, la ADA.
- La SEOP, la sociedad española de odontopediatría, tiene seis marcas del tema como colaboradoras: solo acompaña.
- Consultadas y no usadas: el estudio de la Comunidad de Madrid sobre la cronología de la erupción (solo el resumen); los portales de marcas con tablas de erupción (Colgate, Oral-B), que no son fuente.
- Revisión en contexto fresco (26/10/2026; un subagente con la skill y la memoria de fuentes independientes, que volvió a descargar las fuentes): nada grave; las nueve ventanas de la ADA, la de la AEP, la notación FDI y los nombres, bien. Se corrigió: el adulto que cepilla «o ayuda» hasta los 7 u 8 años (solo la AEP dice que lo haga él); el alcance de la ventana de la AEP («los primeros dientes»), que ahora llega a la app; la independencia de la SEOP (el logo de la ACFF y la arginina), de la ADA (el Sello ADA) y de la AAP (sus patrocinadores, con nombre); el biberón de leche, que no lo sostiene el NHS; «puede ayudar» en las babas; las fuentes de la fiebre, las mismas que en la guía de la fiebre; la primera visita al dentista, en la que sí coinciden el NHS, la AAP y la SEOP; el texto y la solidez del bloque «Las fuentes no coinciden»; el analgésico «a su edad»; escupir «cuando sepa». Entró la FDA (para familias) en los geles, los homeopáticos, los collares y el mordedor, que gana «firme y no relleno de líquido»; y en «Lo que no entra», la lidocaína y el barniz de flúor.
