# Ideas de juego por edad (0 a 36 meses)

**Esto es información general. No describe a nuestra hija ni dice cómo «tiene que» ir: son ideas de las guías oficiales para jugar, no una lista que cumplir.**
Pregunta guía: ¿Qué juegos y actividades recomiendan las guías oficiales para cada edad de 0 a 36 meses?
Fecha de consulta: 2026-11-15; verificado el 2026-11-15 (ver «Verificación»). Datos estructurados en `juego.json` (mismos `sourceIds`); `scripts/build-content.mjs` genera de él `src/content/play.json`.

Etiquetas: **consenso** (dos o más organismos oficiales distintos lo dicen) · **recomendación** (lo dice uno) · **orientativo** (solo lo sostiene una fuente que no es de primer orden) · **NO VERIFICADO**. Dos páginas del mismo organismo (por ejemplo, dos de los CDC) cuentan como una sola fuente.

## 1. Cómo se ha hecho

- Tramos: los de la lista de los CDC que ya usa la app (0–2, 2–4, 4–6, 6–9, 9–12, 12–15, 15–18, 18–24, 24–30 y 30–36 meses; desde incluido, hasta excluido).
- Fuentes de primer orden: CDC (páginas en español de indicadores, apartado «Consejos y actividades»), NHS (play and learning y Start for Life) y la AAP (HealthyChildren.org en español). Todas son organismos distintos entre sí y ninguna es comercial (`independent: true`).
- Cada tramo usa la página de los CDC de su edad de inicio («lo que usted puede hacer por su bebé de N meses») más las páginas de NHS y AAP que hablan de esa edad. **Los CDC no tienen página de menos de 2 meses:** en 0–2 solo entran ideas generales (hablar, cantar, responder, mimar, boca abajo) que NHS o la AAP también dicen para recién nacidos; las que piden mover el cuerpo o seguir con la vista se quedan en 2–4.
- Redacción: palabras propias, describiendo el juego (qué hacer y con qué), sin objetivo de desarrollo, sin comparar, sin pantallas y sin cifras de edad. Cuando la fuente liga la idea a un riesgo (piezas pequeñas, agua, cordones) y la advertencia cabe en la frase, va dentro; si no cabe, la idea se queda fuera (ver «NO VERIFICADO o pendiente»).
- Las páginas en inglés (NHS) se han leído y reescrito, no traducido frase a frase.
- Ninguna página se ha copiado al repositorio: en `juego.json` el campo `where` dice en qué apartado se vuelve a encontrar lo que sostiene cada idea.

## 2. Fuentes consultadas

| Id | Organismo | Documento | URL | Fecha de la página | Consulta |
|---|---|---|---|---|---|
| `cdc-2m` | CDC | Indicadores del desarrollo a los 2 meses | https://www.cdc.gov/act-early/es/milestones/2-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-4m` | CDC | Indicadores del desarrollo a los 4 meses | https://www.cdc.gov/act-early/es/milestones/4-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-6m` | CDC | Indicadores del desarrollo a los 6 meses | https://www.cdc.gov/act-early/es/milestones/6-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-9m` | CDC | Indicadores del desarrollo a los 9 meses | https://www.cdc.gov/act-early/es/milestones/9-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-1a` | CDC | Indicadores del desarrollo a 1 año de edad | https://www.cdc.gov/act-early/es/milestones/1-year.html | 2026-02-17 | 2026-11-15 |
| `cdc-15m` | CDC | Indicadores del desarrollo a los 15 meses | https://www.cdc.gov/act-early/es/milestones/15-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-18m` | CDC | Indicadores del desarrollo a los 18 meses | https://www.cdc.gov/act-early/es/milestones/18-months.html | 2026-02-17 | 2026-11-15 |
| `cdc-2a` | CDC | Indicadores del desarrollo a los 2 años | https://www.cdc.gov/act-early/es/milestones/2-years.html | 2026-02-17 | 2026-11-15 |
| `cdc-30m` | CDC | Indicadores del desarrollo a los 30 meses | https://www.cdc.gov/act-early/es/milestones/30-months.html | 2026-02-17 | 2026-11-15 |
| `nhs-juegos` | NHS | Baby and toddler play ideas | https://www.nhs.uk/baby/babys-development/play-and-learning/baby-and-toddler-play-ideas/ | 2024-08-27 | 2026-11-15 |
| `nhs-hablar-0-6` | NHS | First sounds: 0 to 6 months (Best Start in Life) | https://www.nhs.uk/start-for-life/baby/learning-to-talk/learning-to-talk-0-to-6-months/ | — | 2026-11-15 |
| `nhs-hablar-6-12` | NHS | Listening and learning: 6 to 12 months (Best Start in Life) | https://www.nhs.uk/best-start-in-life/baby/learning-to-talk/listening-and-learning-6-to-12-months/ | — | 2026-11-15 |
| `nhs-hablar-1-2` | NHS | First words and little sentences: 1 to 2 years (Best Start in Life) | https://www.nhs.uk/start-for-life/toddler/learning-to-talk/learning-to-talk-1-to-2-years/ | — | 2026-11-15 |
| `aap-formas-sencillas` | AAP (HealthyChildren.org) | Formas sencillas de entretener a su bebé y fomentar su desarrollo en casa | https://www.healthychildren.org/Spanish/family-life/power-of-play/Paginas/simple-ways-to-entertain-and-boost-your-babys-development-at-home.aspx | 2022-08-29 | 2026-11-15 |
| `aap-boca-abajo` | AAP (HealthyChildren.org) | 3 actividades para que su bebé pase tiempo supervizado boca abajo | https://www.healthychildren.org/Spanish/ages-stages/baby/sleep/Paginas/the-importance-of-tummy-time.aspx | 2023-05-09 | 2026-11-15 |
| `aap-poder-del-juego` | AAP (HealthyChildren.org) | El poder del juego: cómo la diversión y los juegos ayudan a los niños a prosperar | https://www.healthychildren.org/Spanish/family-life/power-of-play/Paginas/The-Power-of-Play-How-Fun-and-Games-Help-Children-Thrive.aspx | 2019-11-26 | 2026-11-15 |

Los CDC publican «Reviewed: 17 de febrero del 2026» (actualizada el 1 de junio de 2026). Las páginas de Start for Life del NHS no muestran fecha.

## 3. Ideas por tramo

### De 0 a 2 meses (8 ideas)

- **juego-0-2-turnos-de-sonidos** · consenso · fuentes: `cdc-2m`, `nhs-hablar-0-6` · independiente: sí
  Responder con sonrisas y palabras a los sonidos que hace, esperando un momento entre uno y otro, como en una conversación.
  *Dónde:* CDC 2 meses › «Lo que usted puede hacer» (turnarse en una «conversación»); NHS 0 a 6 meses › «Out and about» (respond to your baby's sounds and faces)
- **juego-0-2-cantar-cara-a-cara** · consenso · fuentes: `cdc-2m`, `nhs-hablar-0-6` · independiente: sí
  Cantarle muy cerca y de frente, con la boca a la vista, y repetir las mismas canciones.
  *Dónde:* CDC 2 meses › «Lo que usted puede hacer» (hable, lea y cante); NHS 0 a 6 meses › «Singing songs with your baby» y «Feeding time»
- **juego-0-2-boca-abajo-pecho** · recomendacion · fuentes: `aap-boca-abajo` · independiente: sí
  Un ratito boca abajo, en un momento de vigilia y con alguien siempre a su lado: panza con panza sobre el pecho de la persona adulta, o en su regazo con la cabeza alineada con el cuerpo.
  *Dónde:* AAP › actividades 1 («panza con panza») y 2 («tiempo en el regazo») y avisos de vigilancia
- **juego-0-2-hablar-en-los-cuidados** · consenso · fuentes: `cdc-2m`, `nhs-hablar-0-6`, `nhs-juegos` · independiente: sí
  Hablarle y cantarle mientras come, en el cambio de pañal o en el baño, contándole lo que hacéis; en el baño, sin soltar al bebé en ningún momento.
  *Dónde:* CDC 2 meses › «Más consejos» (hable y juegue durante la alimentación, el cambio de ropa o el baño); NHS 0 a 6 meses › «Nappy changing»; NHS juegos › «Playing with water» (nunca solo en el baño)
- **juego-0-2-caras-y-lengua** · consenso · fuentes: `nhs-hablar-0-6`, `aap-formas-sencillas` · independiente: sí
  Ponerse frente al bebé y sacar la lengua, parpadear o hacer muecas, y dejar que responda a su manera.
  *Dónde:* NHS 0 a 6 meses › «Little tips for everyday play» (stick out your tongue or blink); AAP › «Desde el nacimiento hasta los 3 meses» («Sin ti no puedo sonreír»)
- **juego-0-2-baile-en-el-hombro** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Bailar despacio con el bebé en brazos, sujetándole bien la cabeza contra el hombro, al ritmo de una canción suave.
  *Dónde:* AAP › «Desde el nacimiento hasta los 3 meses» («Baile libre»)
- **juego-0-2-palmadas-con-rima** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Coger sus manitas y juntarlas en palmadas suaves mientras cantáis una rima.
  *Dónde:* AAP › «Desde el nacimiento hasta los 3 meses» («Palmaditas»)
- **juego-0-2-libros-de-tela** · consenso · fuentes: `nhs-hablar-0-6`, `cdc-2m` · independiente: sí
  Mirar juntos libros de tela con texturas o láminas de colores vivos y caras, y hablarle de lo que se ve.
  *Dónde:* NHS 0 a 6 meses › «Activities using music, sounds and touch» (fabric books); CDC 2 meses › «Más consejos» (imágenes de colores brillantes o caras)

### De 2 a 4 meses (6 ideas)

- **juego-2-4-sonajero-al-lado** · recomendacion · fuentes: `cdc-2m` · independiente: sí
  Agitar un sonajero cerca de un lado de su cabeza y dejar que se vuelva hacia el sonido.
  *Dónde:* CDC 2 meses › «Más consejos» (sostenga un sonajero a un lado de su cabeza)
- **juego-2-4-espejo-para-bebes** · recomendacion · fuentes: `cdc-2m` · independiente: sí
  Poner cerca del bebé un espejo seguro, hecho para bebés, y dejar que se mire.
  *Dónde:* CDC 2 meses › «Más consejos» (espejo seguro para bebés)
- **juego-2-4-repetir-sus-sonidos** · recomendacion · fuentes: `cdc-2m` · independiente: sí
  Repetir los sonidos que hace y ver cuántas idas y venidas aguantáis, como una charla.
  *Dónde:* CDC 2 meses › «Más consejos» (imite sus sonidos y vea cuántos turnos)
- **juego-2-4-canciones-con-gestos** · recomendacion · fuentes: `nhs-hablar-0-6` · independiente: sí
  Cantar canciones y rimas con gestos, repitiéndolas muchas veces.
  *Dónde:* NHS 0 a 6 meses › «Activities using music, sounds and touch»
- **juego-2-4-boca-abajo-con-juguetes** · consenso · fuentes: `cdc-2m`, `aap-boca-abajo` · independiente: sí
  Un rato boca abajo, en un momento de vigilia, con juguetes a la altura de sus ojos y alguien siempre a su lado.
  *Dónde:* CDC 2 meses › «Más consejos» (boca abajo con juguetes a la altura de sus ojos); AAP › avisos de vigilancia
- **juego-2-4-titere-de-calcetin** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Mover delante del bebé un títere hecho con un calcetín, mientras cantáis una canción tonta.
  *Dónde:* AAP › «Desde el nacimiento hasta los 3 meses» («Juego con títeres»)

### De 4 a 6 meses (8 ideas)

- **juego-4-6-juguetes-al-alcance** · consenso · fuentes: `cdc-4m`, `nhs-juegos` · independiente: sí
  Dejar juguetes seguros al alcance de sus manos y dejar que los agarre y los explore.
  *Dónde:* CDC 4 meses › «Lo que usted puede hacer»; NHS juegos › «Play ideas from 4 months» (place toys within reach)
- **juego-4-6-llevarse-a-la-boca** · consenso · fuentes: `cdc-4m`, `aap-poder-del-juego` · independiente: sí
  Dejar que se lleve a la boca cosas seguras y las explore: nada punzante, ni caliente, ni tan pequeño que atragante.
  *Dónde:* CDC 4 meses › «Lo que usted puede hacer»; AAP poder del juego › «Del nacimiento a los 6 meses»
- **juego-4-6-cu-cu** · recomendacion · fuentes: `cdc-4m` · independiente: sí
  Jugar al cu-cú, tapándose y destapándose la cara, y dejar que se ría.
  *Dónde:* CDC 4 meses › «Más consejos» (escondidas / peek-a-boo)
- **juego-4-6-seguir-un-juguete** · recomendacion · fuentes: `cdc-4m` · independiente: sí
  Con el bebé boca arriba, mover despacio un juguete de colores vivos de un lado a otro y de arriba abajo.
  *Dónde:* CDC 4 meses › «Más consejos» (juguete de colores brillantes)
- **juego-4-6-mover-brazos-y-piernas** · recomendacion · fuentes: `cdc-4m` · independiente: sí
  Mover con suavidad sus brazos y sus piernas mientras le habláis o le cantáis.
  *Dónde:* CDC 4 meses › «Más consejos» («hacer ejercicio»)
- **juego-4-6-rebotar-en-las-rodillas** · consenso · fuentes: `cdc-4m`, `aap-formas-sencillas` · independiente: sí
  Sostener al bebé con firmeza, bajo los brazos, sobre vuestras rodillas, y rebotar suavemente.
  *Dónde:* CDC 4 meses › «Más consejos» (rebotarlo); AAP › «De 4 a 6 meses» («El jinete»)
- **juego-4-6-juguetes-faciles-de-agarrar** · recomendacion · fuentes: `cdc-4m` · independiente: sí
  Ofrecerle sonajeros o libros de tela fáciles de sostener.
  *Dónde:* CDC 4 meses › «Más consejos» (juguetes seguros y fáciles de sostener)
- **juego-4-6-rima-de-los-dedos-del-pie** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Mover cada dedito del pie con una rima y acabar con cosquillas.
  *Dónde:* AAP › «De 4 a 6 meses» («Juego de dedos»)

### De 6 a 9 meses (8 ideas)

- **juego-6-9-soltar-y-devolver** · recomendacion · fuentes: `cdc-6m` · independiente: sí
  Cuando tire un juguete al suelo, recogerlo y devolvérselo, una y otra vez, como un juego.
  *Dónde:* CDC 6 meses › «Más consejos» (cuando el bebé deje caer un juguete)
- **juego-6-9-juguetes-un-poco-lejos** · recomendacion · fuentes: `cdc-6m` · independiente: sí
  Sobre una manta en el suelo, dejar juguetes un poco lejos de su mano y dejar que vaya a por ellos.
  *Dónde:* CDC 6 meses › «Más consejos» (juguetes apenas fuera de su alcance)
- **juego-6-9-cu-cu-y-escondites** · consenso · fuentes: `nhs-hablar-6-12`, `aap-poder-del-juego` · independiente: sí
  Esconder la cara y volver a aparecer, jugando al cu-cú.
  *Dónde:* NHS 6 a 12 meses › «Make daily routines fun» (play peekaboo); AAP poder del juego › «De los 7 a los 12 meses» («Cu-cú»)
- **juego-6-9-mirarse-en-el-espejo** · recomendacion · fuentes: `aap-poder-del-juego` · independiente: sí
  Dejar que se mire en un espejo y vea sus propios gestos.
  *Dónde:* AAP poder del juego › «De los 7 a los 12 meses» («Espejo»)
- **juego-6-9-sonidos-y-voces-distintos** · recomendacion · fuentes: `cdc-6m` · independiente: sí
  Susurrar, dar palmadas o hacer ruidos graciosos, con voces y sonidos distintos.
  *Dónde:* CDC 6 meses › «Más consejos» (presénteles diferentes sonidos y voces)
- **juego-6-9-senalar-y-nombrar** · consenso · fuentes: `cdc-6m`, `nhs-hablar-6-12` · independiente: sí
  Señalar lo que mira y decirle cómo se llama, o contarle lo que se ve por la calle.
  *Dónde:* CDC 6 meses › «Lo que usted puede hacer» y «Más consejos»; NHS 6 a 12 meses › «Out and about»
- **juego-6-9-chapoteo-en-el-bano** · recomendacion · fuentes: `nhs-hablar-6-12`, `nhs-juegos` · independiente: sí
  En el baño, chapotear y hacer ruidos de agua, parar un momento y dejar que haga lo mismo; siempre con alguien a su lado.
  *Dónde:* NHS 6 a 12 meses › «Bath time»; NHS juegos › «Playing with water» (nunca solo)
- **juego-6-9-subir-y-bajar-en-el-aire** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Levantar al bebé despacio sobre vuestra cabeza y volver a bajar al ritmo de una canción; si se asusta, ir más despacio y hablarle con calma.
  *Dónde:* AAP › «De 7 a 9 meses» («Vuela la luna»)

### De 9 a 12 meses (8 ideas)

- **juego-9-12-esconder-bajo-una-manta** · consenso · fuentes: `cdc-9m`, `aap-formas-sencillas` · independiente: sí
  Esconder un juguete a su vista, por ejemplo bajo una manta, y preguntarle dónde está.
  *Dónde:* CDC 9 meses › «Más consejos» (esconder cosas); AAP › «De 7 a 9 meses» («Hasta la vista, cocodrilo»)
- **juego-9-12-bloques-y-recipiente** · recomendacion · fuentes: `cdc-9m` · independiente: sí
  Sacar bloques grandes de un recipiente y volver a meterlos, bloques que no quepan en su boca.
  *Dónde:* CDC 9 meses › «Más consejos» (bloques de un recipiente)
- **juego-9-12-pasar-el-juguete** · recomendacion · fuentes: `cdc-9m` · independiente: sí
  Darle un juguete y que os lo devuelva, una y otra vez, por turnos.
  *Dónde:* CDC 9 meses › «Más consejos» (pasarle un juguete)
- **juego-9-12-rodar-la-pelota** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Sentándoos frente a frente con las piernas abiertas, rodar una pelota grande y blanda de uno a otro.
  *Dónde:* AAP › «De 10 a 12 meses» («Golpe golpea nena»)
- **juego-9-12-tambor-de-carton** · recomendacion · fuentes: `aap-formas-sencillas` · independiente: sí
  Tamborilear con las manos o con una cuchara en una caja de cartón, como la de la avena, y dejar que haga lo mismo.
  *Dónde:* AAP › «De 10 a 12 meses» («Juguete casero, tambores para el bebé»)
- **juego-9-12-decir-adios-con-la-mano** · recomendacion · fuentes: `cdc-9m` · independiente: sí
  Despedirse con la mano y repetirlo como juego; también mover la cabeza para decir que no.
  *Dónde:* CDC 9 meses › «Lo que usted puede hacer»
- **juego-9-12-describir-lo-que-mira** · consenso · fuentes: `cdc-9m`, `nhs-hablar-6-12` · independiente: sí
  Decir con palabras sencillas lo que mira, como «pelota roja y redonda».
  *Dónde:* CDC 9 meses › «Más consejos» (describa lo que mira); NHS 6 a 12 meses › «Make daily routines fun»
- **juego-9-12-bolsa-de-objetos** · recomendacion · fuentes: `nhs-hablar-6-12` · independiente: sí
  Meter en una bolsa de tela objetos de casa grandes e inofensivos y dejar que los vaya sacando mientras los nombráis.
  *Dónde:* NHS 6 a 12 meses › «Make daily routines fun» (everyday items in a bag)

### De 12 a 15 meses (8 ideas)

- **juego-12-15-ollas-y-tambores** · consenso · fuentes: `cdc-1a`, `nhs-hablar-1-2` · independiente: sí
  Darle ollas, cacerolas o un tambor pequeño y dejar que haga ruido.
  *Dónde:* CDC 1 año › «Más consejos» (ollas, cacerolas o instrumento pequeño); NHS 1 a 2 años › «Get creative» (music with pots and pans)
- **juego-12-15-empujar-cajas-y-andar** · recomendacion · fuentes: `cdc-1a` · independiente: sí
  Dejar que empuje cajas vacías o un juguete de empuje por la casa, y que ande sujetándose a vuestras manos o a un mueble firme.
  *Dónde:* CDC 1 año › «Más consejos» (empujar objetos, practicar a caminar)
- **juego-12-15-libros-con-texturas** · consenso · fuentes: `cdc-1a`, `nhs-hablar-6-12` · independiente: sí
  Mirar libros juntos, aunque solo habléis de los dibujos; también valen los de texturas o con solapas que se levantan.
  *Dónde:* CDC 1 año › «Más consejos» (libros con texturas o solapas); NHS 6 a 12 meses › «Activities using music, sounds and touch»
- **juego-12-15-construir-con-bloques** · consenso · fuentes: `cdc-1a`, `aap-poder-del-juego` · independiente: sí
  Construir con bloques grandes y otros juguetes que pidan usar las manos.
  *Dónde:* CDC 1 año › «Más consejos»; AAP poder del juego › «De 1 a 3 años» («Juguetes simples»)
- **juego-12-15-esponjas-en-el-bano** · consenso · fuentes: `aap-formas-sencillas`, `nhs-juegos` · independiente: sí
  En el baño, jugar con esponjas: mojarlas, ver cómo se llenan y exprimirlas; sin dejar nunca solo al bebé con agua.
  *Dónde:* AAP › «De 12 a 24 meses» («El gran apretón»); NHS juegos › «Playing with water» (sponges, nunca solo)
- **juego-12-15-contar-lo-que-hacemos** · consenso · fuentes: `cdc-1a`, `nhs-hablar-1-2` · independiente: sí
  Contarle en voz alta, o cantarle, lo que estáis haciendo, como lavarse las manos o vestirse.
  *Dónde:* CDC 1 año › «Lo que usted puede hacer»; NHS 1 a 2 años › «Getting dressed»
- **juego-12-15-senalar-vehiculos-y-animales** · recomendacion · fuentes: `cdc-1a` · independiente: sí
  Señalarle camiones, autobuses o animales cuando salís y comentarlos juntos.
  *Dónde:* CDC 1 año › «Más consejos» (señale cosas interesantes)
- **juego-12-15-bolsa-de-ropa** · recomendacion · fuentes: `nhs-hablar-1-2` · independiente: sí
  Meter la ropa del día en una bolsa de tela y sacar las prendas por turnos.
  *Dónde:* NHS 1 a 2 años › «Getting dressed» (make it a game)

### De 15 a 18 meses (8 ideas)

- **juego-15-18-canciones-con-gestos-y-autobus** · consenso · fuentes: `cdc-15m`, `nhs-hablar-1-2` · independiente: sí
  Cantar canciones con gestos, como «Las ruedas del autobús».
  *Dónde:* CDC 15 meses › «Más consejos» (canciones con gestos); NHS 1 a 2 años › «Get creative» (Wheels on the bus)
- **juego-15-18-apilar-y-derribar** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Apilar bloques grandes y dejar que los derribe.
  *Dónde:* CDC 15 meses › «Más consejos» (bloques)
- **juego-15-18-burbujas-que-revienta** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Soplar burbujas y dejar que las reviente.
  *Dónde:* CDC 15 meses › «Más consejos» (burbujas)
- **juego-15-18-libro-de-fotos-de-la-familia** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Hacer un libro con fotos de las personas y las mascotas de su vida y mirarlo juntos.
  *Dónde:* CDC 15 meses › «Más consejos» (haga un «libro» con fotos)
- **juego-15-18-escondidas-sencillas** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Jugar a juegos sencillos, como las escondidas.
  *Dónde:* CDC 15 meses › «Más consejos» (juegos sencillos, como a las escondidas)
- **juego-15-18-cancion-de-recoger** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Inventar una canción sencilla de recoger y cantarla mientras guardáis los juguetes juntos.
  *Dónde:* CDC 15 meses › «Más consejos» («canción de limpieza»)
- **juego-15-18-peluche-que-habla** · consenso · fuentes: `cdc-15m`, `nhs-hablar-1-2` · independiente: sí
  Jugar a las cosas de mentira con un peluche: hablar con el peluche, hacerle un picnic.
  *Dónde:* CDC 15 meses › «Más consejos» («finja hablar» con un peluche); NHS 1 a 2 años › «Play pretend games»
- **juego-15-18-objetos-distintos** · recomendacion · fuentes: `cdc-15m` · independiente: sí
  Enseñarle objetos distintos, como un sombrero, y dejar que los explore.
  *Dónde:* CDC 15 meses › «Más consejos» (muéstrele diferentes cosas, como un sombrero)

### De 18 a 24 meses (8 ideas)

- **juego-18-24-cuidar-un-peluche** · consenso · fuentes: `cdc-18m`, `nhs-hablar-1-2` · independiente: sí
  Jugar a cuidar a un peluche o a una muñeca: darle de comer con una cuchara, bañarlo, por turnos.
  *Dónde:* CDC 18 meses › «Lo que usted puede hacer» (dar de comer a un peluche con una cuchara, por turnos); NHS 1 a 2 años › «Play pretend games» (bathe a doll)
- **juego-18-24-rodar-la-pelota-de-ida-y-vuelta** · recomendacion · fuentes: `cdc-18m` · independiente: sí
  Rodar una pelota grande de ida y vuelta.
  *Dónde:* CDC 18 meses › «Más consejos»
- **juego-18-24-meter-y-sacar-bloques** · consenso · fuentes: `cdc-18m`, `aap-poder-del-juego` · independiente: sí
  Meter y sacar bloques grandes de un recipiente, o empujar carritos.
  *Dónde:* CDC 18 meses › «Más consejos»; AAP poder del juego › «De 1 a 3 años» (bloques, envases vacíos)
- **juego-18-24-burbujas-con-ruidos** · recomendacion · fuentes: `cdc-18m` · independiente: sí
  Reventar burbujas haciendo sonidos graciosos.
  *Dónde:* CDC 18 meses › «Más consejos»
- **juego-18-24-dibujar-con-ceras** · recomendacion · fuentes: `nhs-juegos` · independiente: sí
  Dibujar con ceras o rotuladores, con una persona adulta al lado y mostrándole cómo cogerlos; sirve el reverso de una caja de cereales como papel.
  *Dónde:* NHS juegos › «Play ideas from 18 months» (drawing and painting)
- **juego-18-24-titeres-de-calcetin** · recomendacion · fuentes: `nhs-juegos` · independiente: sí
  Hacer títeres con calcetines y dejar que hablen entre ellos o con quien juega.
  *Dónde:* NHS juegos › «Play ideas from 18 months» (sock puppets)
- **juego-18-24-partes-del-cuerpo** · recomendacion · fuentes: `cdc-18m` · independiente: sí
  Señalar las partes del cuerpo en el propio cuerpo y en el vuestro, nombrándolas.
  *Dónde:* CDC 18 meses › «Más consejos»
- **juego-18-24-leer-y-comentar-dibujos** · consenso · fuentes: `cdc-18m`, `nhs-juegos`, `aap-poder-del-juego` · independiente: sí
  Leer libros y comentar los dibujos con palabras sencillas.
  *Dónde:* CDC 18 meses › «Más consejos»; NHS juegos › «Reading to your baby»; AAP poder del juego › «De 1 a 3 años» («Lectura e imitación»)

### De 24 a 30 meses (8 ideas)

- **juego-24-30-pelotas-para-patear** · recomendacion · fuentes: `cdc-2a` · independiente: sí
  Dar pelotas grandes para patear, lanzar o rodar.
  *Dónde:* CDC 2 años › «Más consejos»
- **juego-24-30-disfrazarse** · consenso · fuentes: `cdc-2a`, `nhs-juegos` · independiente: sí
  Disfrazarse con ropa de persona adulta, como zapatos, sombreros o camisas, sin cordones ni cintas sueltas que puedan enredarse en el cuello.
  *Dónde:* CDC 2 años › «Más consejos» (disfrazarse); NHS juegos › «Play ideas from 24 months» (dressing up, aviso de cordones)
- **juego-24-30-rompecabezas-sencillos** · consenso · fuentes: `cdc-2a`, `aap-poder-del-juego` · independiente: sí
  Armar rompecabezas sencillos de piezas grandes, de formas, colores o animales, nombrando cada pieza al ponerla.
  *Dónde:* CDC 2 años › «Más consejos»; AAP poder del juego › «De 1 a 3 años» (rompecabezas)
- **juego-24-30-pintar-y-colgar** · consenso · fuentes: `cdc-2a`, `nhs-juegos` · independiente: sí
  Pintar con ceras o con los dedos, con una persona adulta al lado, y colgar la obra en la pared o en la nevera.
  *Dónde:* CDC 2 años › «Más consejos» (proyectos de arte); NHS juegos › «Play ideas from 18 months» (drawing and painting)
- **juego-24-30-arena-y-agua** · consenso · fuentes: `cdc-2a`, `nhs-juegos` · independiente: sí
  Jugar en la bañera o en un arenero con recipientes, cucharas o un embudo de plástico, con una persona adulta siempre al lado.
  *Dónde:* CDC 2 años › «Más consejos»; NHS juegos › «Playing with water» (nunca solo)
- **juego-24-30-torres-por-turnos** · recomendacion · fuentes: `cdc-2a` · independiente: sí
  Construir torres con bloques por turnos y derribarlas.
  *Dónde:* CDC 2 años › «Más consejos»
- **juego-24-30-en-sus-marcas-en-el-columpio** · recomendacion · fuentes: `cdc-2a` · independiente: sí
  En el columpio, con una persona adulta siempre al lado, decir «en sus marcas, listos…», hacer una pausa y empujar al decir «ya».
  *Dónde:* CDC 2 años › «Más consejos»
- **juego-24-30-canciones-del-cuerpo** · recomendacion · fuentes: `cdc-2a` · independiente: sí
  Cantar canciones de las partes del cuerpo y, tras repetirlas, tocarse una y esperar a ver si dice algo.
  *Dónde:* CDC 2 años › «Más consejos»

### De 30 a 36 meses (8 ideas)

- **juego-30-36-juego-libre** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Dejar que juegue a su aire, siguiendo sus intereses y usando los objetos a su manera.
  *Dónde:* CDC 30 meses › «Lo que usted puede hacer» (juego libre)
- **juego-30-36-cajas-de-carton** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Jugar con cajas grandes de cartón como si fueran un coche, un tren o una casa, y pintarlas o decorarlas.
  *Dónde:* CDC 30 meses › «Más consejos» (cajas grandes de cartón)
- **juego-30-36-sigamos-al-lider** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Jugar a «Sigamos al líder»: caminar en línea recta, girar, ir hacia atrás o de puntillas, y dejar que dirija.
  *Dónde:* CDC 30 meses › «Más consejos»
- **juego-30-36-simon-dice** · recomendacion · fuentes: `aap-poder-del-juego` · independiente: sí
  Jugar a «Simón dice» o a imitar movimientos.
  *Dónde:* AAP poder del juego › «De 1 a 3 años» («Ritmo y canto»)
- **juego-30-36-pasarse-la-pelota** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Pasarse la pelota de uno a otro.
  *Dónde:* CDC 30 meses › «Más consejos»
- **juego-30-36-dibujar-con-ceras-o-tiza** · consenso · fuentes: `cdc-30m`, `nhs-juegos` · independiente: sí
  Dibujar con ceras o tiza, con una persona adulta al lado.
  *Dónde:* CDC 30 meses › «Más consejos»; NHS juegos › «Play ideas from 18 months» (drawing)
- **juego-30-36-cocinar-de-mentira** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Jugar a cocinar con utensilios de cocina que no hagan daño.
  *Dónde:* CDC 30 meses › «Más consejos» (juegos de imaginación)
- **juego-30-36-leer-y-preguntar** · recomendacion · fuentes: `cdc-30m` · independiente: sí
  Leer cuentos y preguntarle «¿quién?», «¿qué?» y «¿dónde?».
  *Dónde:* CDC 30 meses › «Más consejos»

## 4. NO VERIFICADO o pendiente

Ningún tramo se queda con menos de 3 ideas verificadas. Lo que no entra:

- **todos los tramos** · Las páginas de En Familia (AEP) sobre cada edad y sobre el juego y los juguetes. — NO VERIFICADO: el servidor de la AEP (aeped.es y enfamilia.aeped.es) devuelve 403 a WebFetch y al navegador integrado el 15/11/2026; no se pudo leer ninguna y no se usa ninguna idea que dependa de ellas.
- **todos los tramos** · El Programa de Salud Infantil y Adolescente de Andalucía (guías anticipatorias y consejos, 2014). — NO VERIFICADO: el PDF no se pudo leer en texto (imágenes) y la búsqueda no encontró una guía de juego de la Junta de Andalucía; queda pendiente de la revisión anual.
- **tramo 12–15** · Pandereta casera con dos platos de papel sellados y cereal seco por dentro. — NO VERIFICADO: la fuente (AAP) la propone, pero si el plato se rompe el cereal queda suelto y es un riesgo de atragantamiento; la advertencia no cabe en la propia idea, así que se deja fuera.
- **tramo 9–12** · Mover una linterna por la pared para que la siga con la vista. — NO VERIFICADO: la AAP la propone, pero no dice nada sobre la luz y los ojos y la idea necesitaría esa advertencia; se deja fuera.

## 5. Verificación

- **Quien las escribe** vuelve a leer el apartado de cada fuente (WebFetch, 15/11/2026) y comprueba que dice lo mismo sin el objetivo de desarrollo. La AEP (aeped.es y enfamilia.aeped.es) devuelve 403 tanto a WebFetch como al navegador integrado: no se ha podido leer y no se usa.
- **Segunda lectura (15/11/2026)**: un subagente `general-purpose`, sin esta investigación delante salvo 20 ideas elegidas (dos por tramo) y sus URL, las comprobó contra las páginas. Resultado, sobre 34 pares idea-fuente: 15 «la sostiene», 18 «solo en parte» y 1 «no la sostiene» (la AAP en «cuidar un peluche», ya quitada); cada una de las 20 ideas queda sostenida, entera o en parte, por al menos una de sus fuentes. Su tabla completa estaba en la revisión del encargo 010 (retirada del repo en el 021). Las otras 58 ideas no tienen una segunda lectura independiente: las revisó quien las escribe y `becario:revisor`.
- **Lo que cambió tras la segunda lectura**: la AAP salió de «cuidar un peluche» (no la sostenía); «cajas de cartón» pasó de consenso a recomendación (el NHS solo habla de manualidades con cajas); se quitaron de las frases lo que la página no decía («suave» y «con la mirada» en el sonajero, «al ritmo de una canción» al rebotar, «de colores» en las esponjas) y «enseñándole a cogerlos» pasó a «mostrándole cómo cogerlos»; se corrigieron los títulos de tres páginas.
- **Lo que cambió tras la revisión**: los textos están en neutro (sin «él» ni «lo/la» que sustituya al bebé, porque `gendered()` solo cambia «o/a» y la familia es una niña), sin «para que» de finalidad (antes, p. ej., «para que se mueva hacia ellos»), y con la advertencia dentro cuando hay riesgo (bolsa de tela, pelotas grandes, una persona adulta al lado en el columpio, el agua y las ceras; 18–24, 24–30 y 30–36). Lo vigila `play.test.ts`.
- **Precauciones propias** (no vienen de la fuente, pero son de sentido común y la advertencia cabe en la frase): «bloques grandes que no quepan en su boca», «objetos de casa grandes e inofensivos» en «una bolsa de tela», «pelota grande», «de piezas grandes» en los rompecabezas y «con una persona adulta al lado» con las ceras (18–24, 24–30 y 30–36).
- **Solidez**: la regla de H1 (dos o más organismos de primer orden distintos = consenso; uno = recomendación; solo sin primer orden = orientativo) la comprueba `src/content/play.test.ts` contra este JSON. Ninguna idea es `orientativo`: todas tienen al menos una fuente de primer orden (CDC, NHS o AAP). Algunos `consenso` descansan en dos fuentes que sostienen cada una una parte del juego (por ejemplo «cuidar un peluche»: los CDC la cuchara, el NHS el baño de la muñeca) o el núcleo del juego sin el detalle (el NHS cita «Las ruedas del autobús» sin decir que lleve gestos): la revisión anual puede bajarlos si lo ve necesario.
- **Para la revisión anual**: volver a intentar la AEP (En Familia, juego y juguetes) y buscar una guía de juego de la Junta de Andalucía.
