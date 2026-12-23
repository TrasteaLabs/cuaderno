# Cuaderno: propuesta de producto

> Nombre de trabajo: **Cuaderno**. Dentro de la app, el título es «El cuaderno de *nombre*».

## 1. Qué es

Es una app para la familia de un bebé, en Android y en la web, abierta a cualquier familia de España. Funciona como **el cuaderno de vida de ese bebé**: un único lugar donde queda registrado lo que le pasa, con fecha, y donde se puede volver atrás años después.

No es una app genérica para padres ni un tablero de métricas. Tiene tres usos, por orden de frecuencia:

1. **Apuntar en segundos** lo que acaba de pasar, como una foto, una siesta, un alimento nuevo, una vacuna o un primer diente.
2. **Encontrar algo concreto**, como el número de la tarjeta sanitaria, la fecha de la última vacuna o el informe de urgencias de marzo.
3. **Mirar atrás**: cómo ha crecido, qué hacía con 6 meses o un álbum de su primer año.

## 2. Qué hemos reinterpretado respecto a la idea original y por qué

La idea original tenía siete apartados. Analizándolos, el problema real no está en siete secciones, sino en un **eje temporal** y unos pocos **tipos de cosas**. Estos son los cambios:

### 2.1 El Diario es la columna vertebral, no una sección más

Todo lo que tiene fecha es un **registro** en una línea temporal común. Por ejemplo, una consulta, una medida, una vacuna, un alimento nuevo, un hito, la foto del mes o un paso de un trámite. Las «secciones» (salud, crecimiento, alimentación…) son **vistas** sobre esos registros, no silos.

- **Por qué**: así el histórico existe solo y no hay que construirlo. Un mismo hecho aparece donde tiene sentido sin duplicarse. Por ejemplo, «primera vez que come huevo» es a la vez un alimento introducido y un hito.

### 2.2 La revisión del pediatra es un solo registro, no tres

En la vida real, en una revisión del niño sano la pesan, la miden, le ponen vacunas y os dan indicaciones, todo a la vez. Por eso la app tiene un registro **«Revisión / consulta»** que puede incluir medidas, vacunas puestas, notas y documentos. Desde D45 la visita se apunta por su motivo (revisión, está mala o consulta) y puede llevar las **medicinas que os mandan, con su pauta**: la app avisa de cada toma y deja marcar «Dada» desde los dos móviles.

- **Por qué**: así se introduce todo una vez, en el momento en que ocurre. Después se ve en Crecimiento, en Vacunas y en el Diario.

### 2.3 «Trámites» y «documentos» se juntan en **Papeles**, y aparece la **Ficha**

- **Trámites**: cada uno con un estado (*pendiente → en curso → hecho*, o *no aplica*), su plazo, su próximo paso y sus documentos.
- **Documentos**: los documentos son entidades propias. Un documento puede pertenecer a un trámite, a una consulta o a ambos, y el DNI escaneado está siempre a mano.
- **Ficha** (nuevo): una pantalla con los datos que se consultan de pie en un mostrador. Incluye el CIP o tarjeta sanitaria, el NSS, el DNI, la póliza del seguro, el pediatra y su teléfono, el grupo sanguíneo, las alergias y las condiciones relevantes. Muchos trámites terminan produciendo uno de estos datos, como el número de DNI o el de póliza.
- **«Estado de alta»**: lo interpreto como el alta de la niña como beneficiaria en la Seguridad Social o en el seguro. Es un trámite, y su resultado (el número de afiliación o la póliza) queda en la Ficha. Si os referíais al alta hospitalaria, entra como un acontecimiento médico con su informe de alta.

### 2.4 Salud: hechos permanentes frente a acontecimientos

- **Acontecimientos** (con fecha, en el Diario): consultas, revisiones, urgencias, enfermedades, pruebas, medicación y vacunas.
- **Hechos vigentes** (en la Ficha): alergias, condiciones y grupo sanguíneo. Cada uno guarda cuándo se registró, así que también tiene historia.
- **Vacunas**: separamos el **calendario** (orientativo, de fuente oficial) de las **dosis puestas** (los datos de vuestra hija: fecha, lote y centro). La app compara uno con otro y avisa de la siguiente dosis.

### 2.5 Crecimiento con contexto

Se registran el peso, la longitud o talla y el **perímetro craneal**, que es la medida que se toma en todas las revisiones de los dos primeros años y no estaba en la idea original. Cada medida se dibuja sobre las curvas de la OMS, que son el estándar que usan los pediatras en España. También se muestra su percentil, en lenguaje neutro y sin semáforos.

### 2.6 Alimentación: el catálogo es lo importante, no cada toma

La parte valiosa a largo plazo es **qué alimentos ha probado, cuándo y cómo los toleró**. Por eso la sección es **su registro**: lo que le queda por probar y lo que ya ha probado, con lo anotado de cada vez. Cada alimento tiene una ficha práctica (cómo ofrecerlo, prepararlo y conservarlo). La guía por edad está aparte, en segundo plano. No hay recetas, menús ni planificación (D24, D26).

- **Cuestiono** el registro de cada toma (biberones, lactancia o pañales) para el día a día: da mucho trabajo, se abandona a las pocas semanas y no aporta valor años después. No lo incluyo. Si lo necesitáis en algún momento (por ejemplo, porque el pediatra os lo pida), es fácil añadirlo como otro tipo de registro.

### 2.7 Sueño: que sirva aunque no se apunte todo

Hay dos formas de registrar el sueño:

- un **cronómetro** de un toque («se ha dormido» / «se ha despertado»);
- un **resumen rápido de la noche** a posteriori.

Las estadísticas solo usan los días registrados, así que la sección sigue siendo útil aunque dejéis de apuntar una temporada. Junto a los datos se muestra la **referencia general por edad**, indicando lo sólida que es. Por ejemplo, las horas totales recomendadas tienen consenso médico, mientras que las «ventanas de sueño» son orientativas y tienen poca evidencia.

### 2.8 Recuerdos: su libro, ordenado por su edad (D32)

> La pestaña es un índice con un destacado (la foto del mes si falta, «Tal día como hoy» o lo último guardado) y sus apartados: el mes de ahora, Su primer mes, día a día, Mes a mes (un capítulo por año), Momentos, Su desarrollo, Cartas (que se pueden cerrar hasta un día), Su voz, Entrevistas de cumpleaños, Mirar juntos y Álbumes. Su archivo está en Ajustes. El porqué, en D32 y D34 ([recuerdos-y-albumes.md](decisiones/recuerdos-y-albumes.md)). Lo que sigue es la idea original.

### 2.8.1 La idea original: «mes a mes», hitos y cartas

- **Mes a mes**: el día que cumple meses, la app propone la foto del mes y la guarda en su hueco: 1 mes, 2 meses… Más adelante se podrá superponer la foto del mes anterior al hacer la nueva, para repetir el encuadre. La foto puede llevar las medidas de ese mes.
- **Hitos**: llevan fecha, título, texto, fotos y detalles. Hay sugerencias habituales (primera sonrisa, primer diente…), pero se puede crear cualquiera.
- **Cartas** (nuevo, pequeño): notas escritas para que ella las lea de mayor. Es solo un tipo de nota, pero en un álbum es de lo más valioso.

### 2.9 Álbumes como libro, no como galería

Un álbum se genera eligiendo fechas y qué incluir (mes a mes, hitos, o ambos, más las cartas si se quiere). Se ve como un **libro** maquetado, con portada, páginas por mes y textos. Se puede **exportar a PDF** para guardarlo o imprimirlo.

### 2.10 Lo que añado y no estaba

- La pantalla **Hoy**, que muestra la edad exacta, lo próximo (vacuna, cumplemés, plazo de un trámite, alimento en observación), los accesos rápidos y la guía general de su etapa.
- **Búsqueda global** y **filtros** en el Diario.
- **Recordatorios** locales.
- ~~**Bloqueo** con huella o PIN del móvil~~: fuera desde D50, basta con el bloqueo del propio móvil; se retomará si se echa de menos.
- **Copias de seguridad cifradas** y **sincronización entre los dos móviles** (ver la arquitectura).
- **Varios hijos en un cuaderno** (D103): se añade otro, también sin nacer, y se cambia de uno a otro; cada móvil recuerda cuál tiene abierto.

### 2.11 Lo que dejo fuera, a propósito

- Un dashboard con tarjetas y métricas: la app no es un panel de control.
- Cuentas de usuario y un servidor propio.
- Cualquier tipo de recomendación personalizada «inteligente» por su cuenta. La app compara datos con referencias publicadas y cita la fuente, pero no valora ni diagnostica. *Matizado por D86 (2.5.0):* si la familia activa el asistente, responde a lo que se le pregunta con las cifras de la app y las guías con fuente, sin diagnóstico ni dosis, y cada respuesta dice de dónde sale (ver 2.12). Nunca avisa ni aconseja por iniciativa propia.

### 2.12 El asistente: preguntarle al cuaderno (2.5.0, D86 a D92)

- **Qué es**: una tortuga apoyada sobre el primer bloque de las pestañas y de las pantallas de consulta (Vacunas, Crecimiento, Sueño, Alimentación y Dudas). Al tocarla se abre una conversación para preguntarle al cuaderno con vuestras palabras: «¿cuánto pesaba al mes?», «¿cuándo le toca la siguiente vacuna?», «enséñame la foto de cuando tenía 4 días», «¿qué alimento le puedo dar hoy?». La respuesta sale palabra a palabra, se puede parar, enlaza a los registros que cita y enseña las fotos dentro.
- **Apagado de fábrica y de cada móvil**: se activa en Ajustes › Asistente tras un aviso de qué sale y a quién. Hace falta una clave propia de la API del proveedor: Claude (el recomendado) o Gemini (disponible y no recomendado: sus condiciones prohíben el consejo médico). ChatGPT está hecho, pero no se ofrece todavía (D87). Conviene poner un tope de gasto en la cuenta del proveedor; con el modelo barato, unos 0,70 $ al mes con Claude. «Pensar más» pide la siguiente respuesta al modelo capaz.
- **De dónde sale cada respuesta**: «Del cuaderno», la guía con su fuente, o «Respuesta de IA, sin revisar». Las cifras (edades, percentiles, duraciones, fechas) las calcula la app; el modelo las redacta.
- **Lo médico**: ni diagnóstico ni dosis. Si la pregunta casa con una señal de alarma (por ejemplo, fiebre con menos de tres meses), la app pone su aviso con fuente antes que nada, aunque no haya conexión.
- **Dudas**: las preguntas de crianza se guardan solas, con su respuesta y su origen, en la pantalla Dudas, donde se pueden marcar «para preguntar al pediatra». **Lo que sabe de vosotros**: unos pocos hechos que el asistente tiene en cuenta, que se ven y se editan en Ajustes › Asistente y que solo se guardan si los aceptáis. Los dos viajan cifrados entre los móviles como cualquier registro; la conversación no se guarda.
- **Lo que nunca sale**: las fotos y los números de la Ficha (NUHSA, DNI, Seguridad Social, póliza). Si se pregunta por ellos, la app los enseña en una tarjeta en el móvil.
- **Lo que no hace (todavía)**: leer fotos o informes, ni avisos por su cuenta. Apuntar, la voz y el resumen para el pediatra llegaron con la 2.6.0 (2.13).

### 2.13 Apuntar hablando, la voz y «Para el pediatra» (2.6.0, D93 a D95)

- **Apuntar contando**: en la conversación se puede decir o escribir lo que ha pasado («ha dormido dos horas desde las tres, se ha comido un plátano y pesa seis kilos trescientos»). El asistente no apunta: prepara una tarjeta con cada registro como lo enseñaría el Diario, con su día y su hora ya resueltos por la app, una casilla para dejar fuera lo que no sea, «Corregir» (abre el formulario de siempre relleno) y **«Apuntar»**, que guarda lo marcado de una vez. Hasta tocarlo no hay nada guardado, y tras apuntar, «Deshacer» quita justo eso. Apunta sueño ya terminado, alimentos, medidas, palabras, hitos y notas; vacunas, visitas, medicinas y sus tomas se siguen apuntando en su formulario, y lo que no cuadra sale marcado y sin marcar. Solo crea: nunca cambia ni borra lo que ya estaba (D93).
- **La voz, en el móvil**: un micrófono dentro del campo dicta en español **dentro del propio móvil** (sin red; si el móvil no tiene el español, no hay botón y Ajustes explica cómo bajarlo). Lo dictado cae en el campo y **no se envía solo**. En la respuesta, un altavoz la lee en voz alta con la voz del móvil, sin red, solo cuando se toca; se para al tocarlo, al salir y al dictar (D94).
- **Para el pediatra** (`/pediatra`, con o sin asistente): lo apuntado desde la última revisión (o desde que nació, o desde la fecha que se elija), calculado por la app y sin valorar: medidas con su percentil, vacunas puestas y siguientes, sueño de media, alimentos nuevos con su reacción y las dudas marcadas. Se abre desde una cita futura del Diario, desde Dudas o pidiéndoselo a la tortuga. «Enseñar» lo pone a pantalla completa para dar el móvil; «Compartir» lo manda como texto, tras avisar de que sale sin cifrar. Con el asistente activado, «Redactar con la tortuga» escribe un párrafo corto para leerlo de un vistazo, editable, marcado «Redactado por IA, revisadlo» y descartado si trae una cifra que no está en el resumen (D95).
- **Lo que no hace**: no apunta vacunas, medicinas ni visitas por voz, no corrige lo ya apuntado, no hace el resumen en PDF y no dicta con servidores de Google o Apple (necesitaría una decisión de quien mantiene la app y su aviso).

### 2.14 Borradores para los recuerdos (2.7.0, D96)

- **Proponer un pie**: con el asistente encendido, en «Pie de cada foto» de una nota o un hito, cada foto tiene «Proponer un pie». La tortuga escribe una frase con lo que hay escrito del recuerdo (su nombre de pila, fecha, edad de ese día, título, texto, «con quién», el lugar si lo habéis escrito y los pies de las otras fotos). **No ve la foto**: no dice qué se ve. Sin nada escrito, el botón pide escribir algo antes; en «Solo para nosotros» y en las cartas no está.
- **Redactar el mes**: en la foto del mes, la tortuga redacta un párrafo corto con lo que la app ha calculado de ese mes (hitos, primeras palabras, alimentos nuevos, medidas con su diferencia, vacunas puestas y lo escrito en los recuerdos del mes), con los mismos números que enseñan sus pantallas. Un mes sin nada apuntado no llama a nadie.
- **Vosotros mandáis**: la propuesta sale en un bloque bajo el campo con «Usar», «Otra vez» y «Descartar», marcada «Redactado por IA, revisadlo». Hasta «Guardar» no hay nada escrito en el cuaderno y la marca no se guarda con el recuerdo. La app descarta lo que traiga una cifra que no está en lo enviado y lo que parezca el pensamiento del modelo (varias frases o texto en inglés en un pie), y avisa.
- **Lo que no hace**: no ve ni describe fotos (leer papeles y fotos sería el 008, con otro cambio de la constitución), no propone pies para la foto del mes ni para los días, y no valora, diagnostica ni inventa lo que el título solo deja entender.

## 3. Información general frente a datos de ella

Esta distinción es un principio visual y de datos:

| Qué | Cómo se ve | De dónde sale |
|---|---|---|
| **Datos de ella** | Estilo principal: tinta, fotos, su nombre | Lo que registráis vosotros |
| **Guía general** | Bloque con fondo distinto, el rótulo «Guía general», la fuente y la fecha de revisión | Contenido seleccionado de fuentes oficiales (AEP, Ministerio de Sanidad, OMS, AESAN, AASM, CDC), incluido en la app |
| **Orientativo / poca evidencia** | Igual que la guía general, con la etiqueta «Orientativo» | Ídem, con la solidez indicada |
| **No verificado** | No se incluye en la app | — |

- La app **no se conecta a internet** para descargar contenido. Las guías van dentro de la app, con su fuente y la fecha en que se revisaron, y se actualizan con cada versión. Si una guía tiene más de 12 meses, la app lo indica.
- **Las comparaciones son neutras.** Por ejemplo: «Ha dormido 13 h 20 min. La AASM recomienda entre 12 y 16 h a su edad». Nunca dice «Duerme poco».

## 4. Estructura de la app

En la parte inferior hay cuatro pestañas con un botón central para apuntar, pensadas para usarse con una mano:

```
 Hoy · Diario · [ + ] · Recuerdos · <Nombre>
```

- **Hoy cambia con su edad** (D68, D69): la fecha, su nombre, su edad, su foto y el engranaje de Ajustes; después, solo los bloques que tienen razón de estar. La medicación en curso, si la hay; un solo destacado: el sueño del día mientras se apunta (y sus diez primeros días) o, cuando deja de apuntarse, «Esta semana» con sus fotos, y el sueño en una fila hasta los 3 años; lo pendiente y lo próximo; y «Tal día como hoy», una idea de desarrollo de su edad y las ideas para su etapa.
- **Diario**: el pasado, con búsqueda, filtros por tipo (recordados en cada móvil), «Sin el sueño» e «Ir a un mes». Las citas futuras van en una sola línea que abre el **calendario** del mes, con lo apuntado y lo previsto de cada día (D44).
- **+ (Apuntar)**: una hoja con tres losetas (la foto y las dos cosas que más apuntáis, siempre en el mismo orden y con el sueño a la derecha) y, debajo, todo lo demás que se puede apuntar a su edad, por grupos, con «Palabra nueva» desde los 9 meses (2.2.0). Cada formulario es corto, con la fecha y hora de ahora por defecto, y se puede guardar con un solo campo relleno.
- **Recuerdos**: mes a mes, hitos, cartas y álbumes. En **Su desarrollo**, «Más de su desarrollo» lleva a **Sus palabras** (la lista por meses con cómo las dice, también arriba en Su voz; sin comparar con nada ni con nadie, D75). La fila dice la última, sin la cuenta: va junto a las referencias de su edad. Lo primero de la pantalla es un bloque de guía general, **«Ideas para jugar»** (D97), con tres ideas a la vista y el resto plegado: las ideas de juego del tramo de su edad de ahora (de 0 a 36 meses, de guías oficiales, cada tramo con 6 a 8 ideas), con sus fuentes plegadas y «· orientativo» en las que lo sean; no se apuntan y no salen antes de nacer ni desde los 3 años. La fiebre y los dientes, que trajo la 2.2.0, salieron en la 2.2.1 (D79): la familia no los quería.
- **<Nombre>**: **Su pestaña es su expediente** (D68, 2.0.0), una pantalla con contenido y no un menú. Arriba, lo que se pregunta en un mostrador: su foto (abre el perfil), su nombre y su edad y, en una tarjeta, el número de su tarjeta sanitaria (en Andalucía, el NUHSA; si no lo hay, el primero que esté apuntado) con «Copiar» (el número abre la Ficha, con el resto de sus números, el grupo sanguíneo, el seguro y todas sus alergias y condiciones) y sus alergias en rojo. Después, **Ahora** si hay algo (la medicación en curso y la próxima cita, aunque falten meses); **Su salud**, con lo que antes era la pantalla Salud y cada fila a un toque: Vacunas con la fecha de las siguientes («Al día · las de los 4 meses, el 26 feb») o lo que falta por apuntar, Crecimiento con su última medida y la curva en miniatura, Consultas, Médicos y centros (con su escuela infantil aparte, al final, que no es sanitaria, D76), si le habéis dado alguna, Medicación. Y **Su día a día**: Alimentación (antes de los 5 meses solo dice cuándo empieza y lleva a la guía), Papeles (trámites, ayudas y documentos; D48) y, desde los 3 años, cuando Hoy ya no lo destaca, Sueño. Antes de esa edad, al sueño se entra por Hoy (D62).

Ajustes, copias y sincronización: en el **engranaje** de arriba, en Hoy y en su pestaña.

**Volver donde estabais** (D70, 2.2.0): si la app se cierra (Android la cierra en segundo plano) y se abre antes de 2 horas, vuelve a la pestaña y a la pantalla que teníais abierta; nunca a un formulario a medias. Tras una noche, Hoy.
