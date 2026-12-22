# Decisiones · Recuerdos y álbumes

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D32. Recuerdos: su libro, ordenado por su edad · Tomada (12/10/2026)

- **Contexto**: la familia quiere que Recuerdos sea potente, desde que nace hasta que sea mayor. Revisión, investigación y propuesta en la propuesta de Recuerdos (retirada del repo en el 021), con su lienzo. La familia acepta las recomendaciones del §4 y pide hacer las fases M1 a M9 seguidas.
- **Las seis decisiones**:
  1. **Vídeo, sí**, con un límite de 60 s por vídeo.
  2. **Compartir fuera, sí**, solo foto a foto (o un momento) con el menú de Android, nunca automático. Sale sin cifrar, y la app lo dice.
  3. **Su archivo, cifrado** con la frase de paso: un ZIP con AES-256 que se abre con 7-Zip, sin Cuaderno.
  4. **Firma, sí**: cada recuerdo guarda quién lo apuntó («Mamá», «Papá»…), que se elige una vez por móvil.
  5. **Cartas cerradas, cierre simbólico**: hasta su fecha se ve el sobre, no el texto; se pueden abrir antes con confirmación.
  6. **Orden**: M1 primero y el resto a continuación.
- **Navegación de Recuerdos** (tras ver el lienzo): la pestaña es un **índice**, no una pantalla larga con todo.
  - Arriba, un único destacado: «Hoy cumple N meses» si falta la foto del mes; si no, «Tal día como hoy»; si no, el último favorito.
  - Debajo, los apartados en una lista agrupada con su miniatura: su mes de ahora, Mes a mes, Momentos, Sus primeras veces, Cartas, Su voz, Entrevistas (desde los 3 años), Libros y Mirar juntas.
  - Cada apartado es una pantalla propia, y los meses llevan a la página del mes.
- **Datos**: solo campos opcionales nuevos en `note`, `milestone` y `monthly` (`author`, `favorite`, `people`, `place`, `captions`, `hideFromPast`, `private`, `openOn`, `coverFileId`) y un tipo nuevo, `interview`. Sin migración SQL: la duración de vídeos y audios se lee del propio archivo al mostrarlo.
- **Permisos nuevos**: micrófono (grabar su voz) y cámara (la foto del mes con el encuadre del mes anterior). Se piden al usarlos. Sigue sin haber permiso de internet.

---

## D34. Álbumes editables, en cuadrado de 21 cm · Tomada e implementada (12/10/2026, 0.13.0)

- **Contexto**: la familia quiere un álbum de fotos de la niña por cada año, bonito para compartir e imprimir, y que se pueda retocar antes de generarlo. Propuesta de álbumes (retirada del repo en el 021), con su lienzo (página «Más visual»). Sustituye a «El libro» de la 0.12.0 (M5, D32).
- **Decisiones**:
  1. **Formato cuadrado de 21 cm**, el de los fotolibros, con el estilo de la página «Más visual»: las fotos mandan y una sola frase por página.
  2. **Letra manuscrita Caveat** en títulos y frases.
  3. **Medidas, opcionales y dentro de la composición** (una etiqueta junto a la foto del mes). Nunca una página que sea solo datos.
  4. **Recomendados**: uno por cada año de vida, verano, Navidad y todos los especiales del §6 (recién nacida, su cumpleaños, con una persona, un viaje y un mes de primavera en la ciudad).
  5. **Vista previa primero**: un recomendado se abre ya montado, y todo se edita (fotos, textos, composición). «Fotos del álbum» abre la cuadrícula del periodo con las fotos del álbum marcadas, y al cambiarlas la app vuelve a montar los meses afectados.
  6. **Álbum del año: de 1 a 2 páginas por mes**. En «Nuevo álbum» no hay límite.
  7. **Sin IA**: un maquetador por reglas, en el dominio y con tests. Qué aportaría una IA a la app se estudiará aparte, más adelante.
- **Datos**: campos opcionales nuevos en `AlbumData` (`format`, `recommended`, `selection`, `pages`, `photo`, `measures`). Sin migración SQL.

- **Tras empezar** (12/10/2026), la familia pidió:
  - **dibujitos** que acompañen sin cargar: trazos finos (hojitas, soles, estrellas, nubes, flores…), uno o dos por página, según la temporada del álbum;
  - **otro fondo que el blanco**: papel cálido, alternado con salvia, melocotón y arena.
- **El PDF, en el propio móvil**: el diálogo de impresión de Android fuerza un tamaño de papel (A4) y el álbum quedaría encajado en folios. El plugin `Printer` tiene `savePdf`, que escribe el PDF desde el WebView con páginas de 21 × 21 cm, sin diálogo, y después se guarda o se manda con el menú de Android.
- **Versión de prueba** (0.13.1): los datos de ejemplo llevan una versión (`DEMO_DATA_VERSION`). Un cuaderno de prueba creado antes ofrece «Datos nuevos» en su franja, porque no se regenera solo. Cada hito tiene su dibujo.
- **Versión de prueba**: las imágenes con números se sustituyen por dibujos de un bebé según su edad (recién nacida, boca abajo, sentada, gateando, de pie), detalles (pies, manita) y escenas, más uno para algunos hitos (su primera comida, el cumpleaños).

---

## D35. Dónde se hacen los recuerdos · Tomada (12/10/2026)

- **Contexto**: para proponer el álbum de un viaje, la familia pide que las fotos guarden dónde se hicieron.
- **Decisión**:
  - **ubicación aproximada** (permiso `ACCESS_COARSE_LOCATION`, la precisa no se declara), redondeada a 3 decimales y guardada en el recuerdo (`geo`, campo opcional, sin migración);
  - se toma de la propia foto si la trae y, si no, del móvil, **solo al guardar un recuerdo con fotos de hoy o de ayer**: una foto antigua subida desde casa no se queda con la ubicación de casa;
  - activada por defecto; se quita en Ajustes, en «Este móvil». Android pide el permiso la primera vez;
  - se toma con el plugin oficial de Capacitor (ubicación combinada de Android): la del WebView depende de un proveedor de red que no siempre está. Guardar no espera a la ubicación: se añade al recuerdo después;
  - la app no tiene internet, así que no convierte coordenadas en nombres: el viaje se llama como el «Dónde» que más se repite y, si no hay, «Un viaje».
- **Viajes**: «casa» es la zona con más recuerdos; un viaje son días seguidos (con huecos de hasta 2) con fotos a más de 40 km, con 6 fotos o más. Sin ubicación, vale un «Dónde» distinto del de siempre.
- **Privacidad**: no sale del móvil salvo en las copias y en su archivo, que van cifrados.
- **Revisada el 16/10/2026 (U3-04)**, tras el uso real: la familia quiere la **ubicación precisa** en **cualquier recuerdo** (momentos, hitos, cartas, la foto del mes), con fotos o sin ellas, pensando en un mapa de recuerdos. Se pide `ACCESS_FINE_LOCATION` (si solo se concede la aproximada, vale esa), con el GPS y una posición de hace 2 minutos como mucho, redondeada a 5 decimales. Se mantiene que solo se toma la del móvil en recuerdos de hoy o de ayer: uno antiguo apuntado desde casa se quedaría con la de casa.

---
- **Confirmado el 22/12/2026**: en un móvil nuevo viene encendida, y se apaga en Ajustes.

## D37. Su primer mes, día a día · Tomada (16/10/2026)

- **Contexto**: con la niña recién nacida, la familia pide una colección como «Mes a mes» pero del primer mes, con una foto cada día, porque es cuando más cambia la cara.
- **Decisión** (la familia eligió el primer mes, frente a 15 días o 3 meses):
  - días del **1 (el día que nace) al 30**; después sigue «Mes a mes»;
  - un tipo de registro nuevo, `daily` (`day`, `files`, `coverFileId`, `text` y los campos de recuerdo). No necesita migración: los registros guardan su tipo en una columna de texto;
  - **Hoy** pide «Su foto del día N» mientras falte, y abre la cámara de la app con la foto del día anterior encima (como la foto del mes);
  - en **Recuerdos**, «Su primer mes»: los 30 días en cuadrícula; un día pasado sin foto se rellena con la galería; **«Verlo seguido»** pasa las fotos una tras otra, con el día;
  - no entra en `MEMORY_TYPES`: así no llena el mes de «recién nacida», ni los álbumes, ni «Tal día como hoy» con 30 fotos casi iguales.
- **Las cartas son otro recuerdo** (U3-03): lo que la familia llamaba «notas» son las cartas. El formulario de un momento ya no tiene la casilla «Es una carta…», y la etiqueta de un momento es «Momento», no «Nota».

---

## D38. Dónde, firma por móvil y el segundo móvil · Tomada en parte (16/10/2026)

- **Botón de ubicación en «Dónde»** (U4-01): al tocarlo, la app toma la ubicación precisa y pone el nombre del sitio («Plaza de las Tendillas»), que se puede cambiar. Sin tocarlo, el campo queda en blanco, pero la ubicación de un recuerdo de hoy se guarda igual (D35).
  - **Privacidad**: la app sigue sin permiso de internet. El nombre lo da el servicio de direcciones de Android (`Geocoder`), que es del sistema y sí sale a internet: las coordenadas viajan a ese servicio, **solo al tocar el botón**. Es una excepción acordada a «nada sale del móvil sin que lo pidan»: lo pide la familia con el toque.
- **Firma por móvil** (U4-02): los formularios ya no preguntan quién apunta. La firma sale de «Este móvil» en Ajustes, una vez por móvil.
- **Pendiente: el segundo móvil** (U4-07). Es un **iPhone**. Para que use Cuaderno hace falta:
  1. una versión para iOS. Opciones a estudiar: Capacitor para iOS (necesita un Mac para compilar y una cuenta de desarrollador de Apple, 99 €/año, o instalarla cada 7 días con una cuenta gratuita) o la app web instalada en la pantalla de inicio (PWA), con sus límites (notificaciones, cámara, almacenamiento);
  2. la **sincronización** (F9), con el formato de copia actual como base. D3 la planteaba en la red local; con dos sistemas distintos, habrá que revisarla;
  3. la **firma por dispositivo**: cada móvil sabe quién es al emparejarse.
  Se estudiará después de la 1.0. **Actualización (17/10/2026)**: se adelanta y se resuelve en D39.

---

## D46. Foto de perfil aparte, avisos de fotos, consultas por médico y zoom · Tomada (17/10/2026)

- **Foto de perfil aparte de la del nacimiento**. La familia quiere ir cambiando la foto de perfil sin perder la de recién nacida.
  - Nuevo campo `birthPhotoFileId` en la ficha. `photoFileId` es la de perfil (Hoy, la pestaña de la niña, la barra), y `birthPhotoFileId` la de «Nace …» (con su nombre) en el Diario.
  - **Cuadernos anteriores**: sin el campo nuevo, la foto del nacimiento es la de perfil (`birthPhotoOf`). Al guardar el perfil por primera vez, las dos quedan separadas.
  - Al registrar el nacimiento, su primera foto es las dos cosas. Perfil tiene «Foto de perfil» arriba y «Foto al nacer» con los datos del nacimiento.
  - **Los datos no se tocan**: una foto que sigue siendo la del nacimiento no cuenta como «sin usar», así que quitarla del perfil no la borra (D36).
- **Avisos de fotos** (Ajustes → Notificaciones → Recuerdos, encendido): el día que cumple meses, a las 10:00, hasta los 3 años, salvo si ya está la foto del mes; y durante su primer mes, a las 18:00, si aún falta la foto del día. Abren la foto del mes o la cámara del día.
- **Consultas de cada médico**: la ficha de un médico o centro muestra sus próximas citas, las consultas con él (con el diagnóstico) y «Apuntar una cita», con ese médico ya elegido.
- **Zoom en el visor de fotos**:
  - pellizcar amplía sobre el punto entre los dedos (hasta 5 veces);
  - con la foto ampliada, el dedo la mueve sin salirse de sus bordes y no pasa a la siguiente;
  - doble toque acerca (2,5 veces) o vuelve al tamaño normal. Al pasar de foto, vuelve sola.

---

## D47. La foto del día y del mes: elegir cómo y la cámara sin zoom · Tomada (17/10/2026)

- **Contexto**: con la 0.22.0 en el móvil de pruebas, la familia ve que la cámara de la foto del día sale con demasiado zoom, y que «Su foto del día» abre la cámara sin dejar elegir una foto de la galería.
- **Elegir cómo**: «Su foto del día» (Hoy, Su primer mes y el aviso) y «Hoy cumple meses» (Hoy y el aviso) abren primero una pantalla con dos opciones (`/recuerdos/foto`):
  - **Hacerla ahora**: la cámara de la app, con la foto anterior encima;
  - **Elegir de la galería**: abre la galería y lleva al formulario con esa foto, para recortarla o escribir algo antes de guardar. En la del mes, la fecha es la de la foto si cae dentro de su mes; si no, el día que cumple.
  - Donde ya había dos botones («Hacerla» y «Elegir una», en Recuerdos y en el mes), no cambia nada.
- **La cámara sin zoom**: se pedía vídeo 4K en 16:9. Muchos móviles recortan el sensor para el 4K y, en vertical, la app recortaba además ese 9:16 a 3:4. Ahora:
  - se pide 4:3, el formato del sensor entero, que en vertical llega como 3:4, justo el recuadro;
  - si hay varias cámaras traseras y el navegador ha abierto otra (un teleobjetivo), se pasa a la principal («camera2» de número más bajo);
  - si la cámara deja ajustar el zoom, se pone a 1×.
  - La foto se sigue haciendo a la resolución del sensor cuando el móvil lo permite (ImageCapture).
- **Sueño de hoy, el mismo bloque de día y de noche** (añadido el 17/10/2026): «Cambiar la hora» bajaba el interruptor del día y la noche solo en el día en curso. Ahora se toca «desde las 11:44 ✎» para cambiarla, también en el modo noche, y la cifra y la línea de debajo miden siempre lo mismo, así que el interruptor no se mueve al cambiar de día a noche.

---

## D56. Los hitos, solo del desarrollo · Tomada (19/10/2026)

- **Contexto**: la familia usaba «Hito» para cualquier primera vez («conoce a los abuelos») y pidió que los hitos sean exclusivamente del desarrollo; las primeras veces van como foto o momento.
- **Su desarrollo** (Recuerdos, antes «Sus primeras veces»):
  - arriba, **lo que ya hace**, con su fecha y su foto;
  - debajo, **lo que hace la mayoría al llegar a cada edad**: los indicadores de los CDC (revisión 2022, el 75 %), de 2 meses a 5 años, por áreas (social y emocional, habla, aprendizaje y movimiento). Se abre en la siguiente edad que va a cumplir y se cambia con las píldoras. Tocar uno abre el hito ya escrito; lo apuntado sale con su fecha;
  - al final, la guía general: cada niño lleva su ritmo y, si algo preocupa, el pediatra (CDC), con las fuentes.
- **Sin valorar**: no se cuenta lo que «falta», no hay avisos ni colores de alerta. Es la referencia publicada, con su fuente, y la fecha en que ella lo hizo (regla del proyecto).
- **El formulario del hito**: «Qué ha aprendido», con ideas de su edad (las sugerencias de la investigación y las listas de su edad y la anterior, sin las ya apuntadas) y «Apuntarlo como momento» para lo que no es desarrollo.
- **Pasar a Momentos**: en el detalle de un hito. Crea un momento con el mismo día, texto, fotos, con quién y dónde, y manda el hito a la papelera. Las fotos no se tocan (las usa el momento). Si alguno de los hitos guardados no es del desarrollo, Su desarrollo lo recuerda.
- **Hitos de movimiento**: su detalle lleva la ventana de la OMS («los bebés sanos lo hicieron entre los 8,2 y los 17,6 meses; la mitad, antes de los 12»).
- **Contenido**: [desarrollo.md](../investigacion/desarrollo.md), verificado el 19/10/2026 contra las 24 páginas de los CDC (español e inglés), la tabla de la OMS, Zubler 2022 y la AEP; `build-content.mjs` lo convierte en `src/content/development.json`. Lógica en `src/domain/development.ts` (con tests); pantalla en `src/app/memories/DevelopmentScreen.tsx`.
- **Los datos no cambian**: los hitos guardados siguen igual; los de antes con otro nombre de idea (primera carcajada, se sienta…) se reconocen. En el álbum, su página pasa a «Lo que fue aprendiendo».

---

## D74. Dientes: un mapa sin números, y el primero como hito · Sustituida por D79 (26/10/2026)

- **Contexto**: la tarea 10 de la 2.2.0 trae el tipo de registro `tooth` y la pantalla Dientes (Recuerdos › Su desarrollo › Dientes, y «+ → Diente nuevo» desde los 4 meses), con la referencia de la tarea 9 (D73).
- **El mapa**: dos arcos de 10, como si se le mirara la boca de frente (su derecha, a la izquierda de quien mira, y así lo dice debajo del de arriba). Cada diente es un botón redondo de 40 px con una diana de 48 por `::after`, a 49 px del siguiente a lo largo de media elipse: 10 en fila no caben en 375 px. Lo que ya salió va relleno y con una marca (no solo color); lo que no, sin marcar. Nunca se enseña el número de la FDI, que es solo el id (la familia dice «el de arriba a la izquierda»); el lector de pantalla oye «Incisivo central superior derecho, salió el 4 mar» o «…, todavía no». Nada dice que uno «falta» ni que «tarda».
- **Apuntar en el sitio**: tocar un diente abre una hoja con el día (hoy) y una nota; en uno que ya salió, la misma hoja corrige o «Quitar» (borrado lógico, con «Deshacer»). Debajo, la guía general del que se eligió (su ventana, orientativa, con «no hay reglas fijas» y su fuente), el cepillado de su edad y «Las fuentes no coinciden». La fecha corta del diente va en la línea de debajo del mapa, no bajo el diente (no cabe sin tapar al vecino).
- **El primero, también hito**: al guardar un diente sin ningún otro vivo, y si no está ya el hito de la idea `primer-diente`, se crea el hito «Primer diente» con su fecha y la firma, en el mismo guardado (`saveTooth`, un solo `store.batch`). **El diente no lleva fotos; la del primero va en su hito** (decisión del 26/10/2026): un solo sitio para la foto, y ningún archivo compartido entre dos registros (quitar la foto de uno borraría sus bytes, D36). Al crearse el hito, el aviso del guardado lo dice («Diente guardado · también el hito «Primer diente»») y ofrece «Ver el hito», donde la foto se añade como en cualquier hito; si el hito ya estaba, el aviso de siempre. El hito no sigue al diente después: ni al corregir su fecha, ni al quitarlo, ni si luego se apunta otro con fecha anterior (se corrige a mano).
- **Dos móviles**: si los dos apuntan antes de sincronizar, pueden quedar dos copias de un diente o dos hitos «Primer diente»; la fusión los guarda todos (no se pierde nada). El mapa enseña de cada diente la copia corregida la última; «Quitar» quita todas las copias vivas. Los hitos repetidos se borran a mano.
- **En el Diario**: «Le salió el incisivo central inferior derecho», con la nota; la hoja lleva a Dientes. Un número que este móvil no conoce no cuenta en el mapa ni impide el hito.
- **Los datos**: `ToothData { tooth, note? }`, `'tooth'` al final de `RecordType`, sin migración. El cuaderno de ejemplo gana sus dientes (el primero, el día de su hito; los 20 a los 800 días): `DEMO_DATA_VERSION` 4 (6 al quitar la foto del diente).

---

## D75. Sus palabras: cómo las dice, una vez cada una y sin comparar · Tomada (26/10/2026)

- **Contexto**: la tarea 11 de la 2.2.0 trae el tipo de registro `word` y la pantalla Sus palabras (Recuerdos › Su desarrollo › Sus palabras, arriba en Su voz y «+ → Una palabra nueva» desde los 9 meses).
- **Qué se guarda**: la palabra **como la dice** (`word`, «aba»), lo que quiere decir si no se entiende (`means`, «agua»), el día y, si se quiere, cómo fue (`context`). Se enseña lo que quiere decir y, al lado, cómo la dice («agua · 14 mar · «aba»»); sin `means`, la palabra tal cual. Una «palabra» es lo que la familia escriba: también «más agua» o un ruido que siempre significa lo mismo.
- **La misma palabra, una vez**: es la misma sin mayúsculas ni espacios de más; las tildes cuentan («papá» no es «papa»). Si ya está, la hoja lo dice (««aba» ya está, del 14 mar»), no la guarda otra vez y ofrece abrir la de entonces; el formulario del Diario lo comprueba igual al guardar. Que la diga mejor después («agua» tras «aba», agua) es otra palabra y se guarda (se ve cómo cambia), pero la hoja avisa de que ya está con otra forma para no repetirla sin querer. Con dos móviles, si los dos la apuntan antes de sincronizar, la fusión guarda las dos y la lista enseña la del primer día.
- **Sin comparar** (punto de revisión 6 del plan): ni cifras de referencia, ni «a su edad suelen…», ni guía. El texto propio de la pantalla es una lista cerrada y la única cifra es la cuenta de las suyas; lo vigila `WordsScreen.test.tsx`. Por lo mismo, la fila de Su desarrollo no lleva la cuenta, solo la última y su día («la última, «agua», el 11 oct»): va junto a las referencias de su edad («Al llegar a los 18 meses») y juntas se leerían como una comparación; la cuenta está en Sus palabras y en la fila de Su voz. Al lado de cada mes, si hay grabaciones de Su voz de ese mes, un botón de reproducir (una, la abre; varias, Su voz).
- **En el Diario**: «Palabra nueva: agua» con «la dice «aba»»; varias del mismo día van en **una fila** («3 palabras nuevas: pan, perro, adiós») que abre la lista. Es una pieza común del registro de tipos (`timeline.day` del módulo; `buildTimeline` las junta), que de momento solo usan las palabras.
- **Los datos**: `WordData { word, means?, context? }`, `'word'` al final de `RecordType`, sin migración; quitar una es borrado lógico, con «Deshacer». No entra en los recuerdos de cada mes (`MEMORY_TYPES`) ni en los álbumes. El cuaderno de ejemplo gana sus palabras desde el año: `DEMO_DATA_VERSION` 5.
