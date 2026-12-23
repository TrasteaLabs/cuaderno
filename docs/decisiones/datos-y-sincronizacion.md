# Decisiones · Datos y sincronización

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D3. Sincronización directa entre los dos móviles por wifi local · Sustituida por D39 (17/10/2026)

> **17/10/2026**: una de las dos personas tiene iPhone y usará la versión web, que no puede hablar con otro móvil por la red local. La sincronización pasa por una carpeta cifrada en Drive (opción B): ver D39.

> **Actualización del 10/10/2026**:
> - De momento registra datos una sola persona, así que la sincronización no es prioritaria.
> - Todo se sigue diseñando para poder activarla sin migraciones: marcas HLC por registro, dispositivo y fusión «gana el más reciente».
> - La forma (wifi de casa o Drive cifrado) se decidirá cuando toque.

Los dos tenéis que poder apuntar cosas, así que es imprescindible **sincronizar**.

**Opciones**:

| Opción | Privacidad | Comodidad | Dependencias |
|---|---|---|---|
| **A. Wifi local, emparejado por QR (propuesta)** | Máxima: nada pasa por internet | Sincroniza al abrir la app con los dos móviles en la misma wifi | Ninguna |
| B. Carpeta compartida en vuestra nube (Drive) con paquetes cifrados | Alta (cifrado de extremo a extremo) | Automática en cualquier sitio | Google, configurar OAuth, permiso de internet |
| C. Solo traspaso manual de paquetes (Quick Share, WhatsApp…) | Máxima | Manual | Ninguna |

**Propuesta**:

- La **A** como mecanismo principal.
- La **C** sale gratis, porque es el mismo formato de paquete que las copias, y sirve cuando estéis fuera de casa.
- El modelo de datos está preparado para cualquiera de las tres, así que la decisión no bloquea nada hasta la fase de sincronización.

---

## D4. Almacén de registros tipados en una tabla genérica · Tomada

Ver [ARQUITECTURA.md](../ARQUITECTURA.md). Hace que la evolución durante años sea barata y que la sincronización, las copias y el Diario sean genéricos.

---

## D5. Seguridad: cifrado de Android + bloqueo de la app, y cifrado propio en todo lo que sale · Tomada

- **Riesgos reales**:
  - alguien coge el móvil desbloqueado;
  - se pierde el móvil;
  - se filtra una copia.
- **Cómo se cubren**:
  - el bloqueo con huella o PIN cubre el primero;
  - el cifrado de Android, el segundo;
  - el cifrado de extremo a extremo de copias y paquetes, el tercero.
- **Descartado: cifrar además la base de datos y cada foto dentro del móvil** (SQLCipher y archivos cifrados). Ralentiza la visualización de fotos y complica la gestión de claves (y su pérdida), y casi no reduce el riesgo una vez el móvil ya cifra el almacenamiento.

---

## D7. Fotos guardadas con «calidad de archivo», no el original · Tomada

- Las fotos se guardan con un lado largo de 2560 px y JPEG de alta calidad (alrededor de 1 MB por foto).
  - Es suficiente para imprimir un álbum a página completa.
  - Hace viable guardar años de fotos en el móvil y en las copias.
- El original sigue en vuestra galería o en Google Fotos.
- Los documentos (PDF) se guardan sin tocar.

---

## D9. Copias = paquetes cifrados que se fusionan, no que reemplazan · Tomada

- **Restaurar una copia** fusiona por el criterio «gana el cambio más reciente», así que nunca destruye datos más nuevos.
- **Ventaja**: el mismo formato sirve para el traspaso entre móviles.
- **Recuperación ante desastre**: en un móvil vacío, fusionar es lo mismo que restaurar.

---

## D33. Copia en Google Drive y liberar espacio · Hecha en D39 y D40 (17/10/2026)

> **17/10/2026**: la carpeta de la sincronización (D39) es la copia automática en Drive del paso 1, con su historia de cambios. «Liberar espacio» (paso 2) está en D40, sin la versión ligera de 1280 px: en el móvil queda la miniatura.

- **Contexto**: la familia propone sincronizar la copia con Google Drive para que la app no ocupe muchos gigas ni se ponga lenta con los años. Análisis de Drive (retirado del repo en el 021).
- **Propuesta**: copia cifrada automática en Drive con la API de Drive (permiso `drive.file`, solo los archivos que crea la app), y después «Liberar espacio»: los originales antiguos pasan a Drive, cifrados, y en el móvil quedan una versión ligera y la miniatura.
- **Por qué no está hecha**: necesita que creéis un proyecto en Google Cloud (gratis) para obtener el identificador de la app, y añadir el permiso de internet, que hoy la app no tiene (D2). Ambas cosas las tenéis que decidir y hacer vosotros.

---

## D36. Peso de las copias: vídeos en 1080p y Almacenamiento · Tomada (16/10/2026)

- **Contexto**: con el uso real, la familia ve que las copias van a pesar muchísimo. Lo que pesa no son las fotos: desde el principio se guardan a 2560 px en JPEG (1–1,5 MB), lo que pide el álbum de 21 cm. Pesan los **vídeos**, que se guardaban tal cual (un minuto en 4K son unos 350 MB), y las fotos **HEIC**, que el WebView no sabe leer y se guardaban sin reducir.
- **Decisión** (la familia eligió 1080p frente a 720p):
  - al añadir un vídeo, el móvil lo pasa a **1080p** (el lado corto), H.264 a unos 8 Mb/s más AAC: unos 60 MB por minuto. Plugin propio `Media` con **Media3 Transformer**, la herramienta oficial de Android;
  - antes de guardarlo se **elige el fragmento** (como mucho 60 s): un vídeo largo ya no se rechaza;
  - las HEIC se pasan a JPEG en el móvil (`ImageDecoder`) con el tamaño de archivo de siempre;
  - si el móvil no puede convertir un vídeo entero, se guarda el original, como antes;
  - **Almacenamiento** en Ajustes: todo lo guardado de lo que más pesa a lo que menos, por tipo, con dónde se usa. Desde ahí se aligera un vídeo (o todos), se elige un fragmento o se quita un archivo. También avisa de los **archivos sin usar** (elegidos en un formulario que no se guardó), que hasta ahora entraban en las copias sin que se viera.
- **Los archivos son inmutables**: recortar una foto, aligerar o recortar un vídeo crea un archivo nuevo, se cambia en todos los registros que lo usan y el viejo se borra.
- **Un solo archivo por foto o vídeo** (decidido por la familia el 16/10/2026, tras la 0.14.0): dentro de la app no queda nada de respaldo detrás.
  - Lo que se quita o se sustituye (aligerar, recortar) **se borra del móvil en el momento**. Su ficha se queda marcada como borrada, sin bytes, para que el otro móvil y las copias sepan que ya no está. Quitar no se puede deshacer; la app lo avisa al confirmar.
  - Al abrir la app se ordena: se vacía `tmp/`, se borra lo que nadie usa desde hace más de un día (formularios que no se guardaron; si el archivo es del otro móvil, desde hace más de 30, porque su registro puede no haber llegado) y los bytes de lo que ya está borrado (por ejemplo, lo quitado en el otro móvil). Si en un móvil se cambia un archivo por otro (se recorta la foto, se aligera el vídeo) mientras en el otro, sin conexión, se edita el registro, y gana esa edición, al fusionar se queda la edición con el archivo nuevo. Si el archivo solo se quitó y el registro que gana aún lo usa, vuelve en los dos; si del original no queda copia ni en ese móvil ni en Drive, vuelve solo la miniatura. Lo mismo tras cargar una copia: lo quitado no vuelve con una copia antigua.
  - **Nada se queda «Sin usar»** (19/10/2026, lo pidió la familia: antes los archivos de un registro borrado no se tocaban nunca y se acumulaban):
    - al **borrar un registro**, pasado el «Deshacer» (6 s), sus fotos y documentos se borran si no los usa otro registro. Si la app se cierra antes, lo hace el orden de al abrir, al día siguiente;
    - al **salir de un formulario** (guardado o descartado), lo elegido en él que no ha quedado en ningún registro se borra en el momento, y también lo quitado al editar;
    - la sincronización **solo sube los archivos que usa algún registro**: lo elegido en un formulario que aún no se ha guardado no sale del móvil.
  - Por eso, lo que se hace con la **cámara desde la app** (la foto del mes y los botones «Cámara» y «Vídeo» al añadir) se guarda también, entero, en la **galería del móvil** (Imágenes/Cuaderno o Películas/Cuaderno; desde Android 10, sin permiso). Así nada depende solo de la app.
  - Es una excepción acordada a «borrado lógico siempre»: los registros siguen con borrado lógico; los bytes de los archivos, no.
- **Drive (D33)** resuelve dónde se guarda la copia, no cuánto pesa: sigue aparcado.

---

## D39. El iPhone: versión web y sincronización por Drive · Tomada (17/10/2026)

- **Contexto**: una de las dos personas tiene iPhone (D38). La quiere sobre todo para consultar y subir alguna foto. Lo importante para la familia: que los dos móviles estén al día, que lo que suba quien usa el iPhone lo vea quien usa el Android y que entre en las copias que se hacen desde Android. Avisos, bloqueo con Face ID y PDF de álbumes en el iPhone no importan. Se adelanta a la 1.0, en versiones 0.x.
- **Opciones valoradas** para el iPhone:
  - **App nativa con Capacitor para iOS**: necesita un Mac (o compilar en la nube), cuenta de desarrollador de Apple (99 €/año) y TestFlight (cada versión caduca a los 90 días), o una cuenta gratuita que caduca cada 7 días. Rehacer en Swift los plugins propios.
  - **Versión web instalada en la pantalla de inicio (elegida)**: la app ya funciona en el navegador. Gratis, sin Mac ni caducidades, se actualiza sola. Límites en iOS: sin avisos (no hay notificaciones locales en la web), sin Face ID, sin PDF de álbumes ni archivo cifrado; el almacenamiento lo puede vaciar iOS si se borra el icono o si falta espacio.
- **Por qué la web**: con la sincronización, el iPhone es una réplica. Si iOS vaciara sus datos, el Android lo tiene todo y basta con volver a conectar. Lo que se pierde no le importa a la familia.
- **Sincronización por una carpeta en Drive** (la B de D3), en la cuenta de Google de la familia, usada por los dos móviles:
  - `Cuaderno/cuaderno.json` (sal de la carpeta y una comprobación de la frase de paso), `Cuaderno/cambios/<móvil>-<n.º>.cdc` (paquetes de cambios de cada móvil, que nunca se reescriben) y `Cuaderno/archivos/<id>.<ext>` y `<id>.thumb` (cada foto, vídeo o PDF y su miniatura).
  - **Todo va cifrado** con la frase de paso de la familia (AES-256-GCM, el formato de las copias). La clave se deriva una vez por carpeta (sal común) y cada archivo se puede abrir solo con la frase. Google solo ve nombres técnicos, tamaños y fechas.
  - **Fusión de siempre**: por registro gana el HLC mayor, y los borrados viajan como lápidas. Lo quitado (D36) se borra también de la carpeta (a la papelera de Drive, que se vacía a los 30 días).
  - **Cuándo**: al abrir la app, al volver a ella y 20 s después del último cambio. También con «Sincronizar ahora».
  - **Android baja todos los originales**, así sus copias de seguridad lo incluyen todo. **El iPhone baja solo las miniaturas** y trae cada original al abrirlo.
  - La carpeta guarda la historia de cambios y todos los archivos: es la copia automática del paso 1 de D33. Un móvil nuevo recupera todo al conectarse.
  - Si la frase de paso de un móvil no coincide con la de la carpeta, no lee ni sube nada.
- **Cuenta de Google**:
  - Android: el servicio de autorización de Google Play (plugin propio `GoogleAuth`). La app no ve contraseñas.
  - Web: OAuth con PKCE y token de renovación guardado en el iPhone, para no tener que volver a entrar.
  - Permiso `drive.file`: la app solo ve lo que ha creado ella, nunca el resto de vuestro Drive.
- **Privacidad (cambia D2)**:
  - La APK tiene ahora permiso de internet, solo para Google Drive. Sin conectar la sincronización, no sale nada.
  - La versión web se publica en Firebase Hosting (Google), sin datos: solo el código. Lleva una política de seguridad que solo le deja hablar con Google Drive, y no se indexa.
- **Primer arranque**: en el iPhone se empieza por «Traer su cuaderno» (frase de paso, quién usa el móvil y cuenta de Google). En Android se ofrece como alternativa a crear uno nuevo. Al conectar se pregunta quién usa el móvil: es la firma de lo que se apunte desde él (D38, punto 3).
- **Pendiente**:
  - compactar la carpeta cuando haya muchos paquetes;
  - «Liberar espacio» (D33, paso 2);
  - subir los vídeos grandes por trozos (hoy cada archivo se lee entero en memoria).
- **Lo que tiene que hacer la familia**: ver [sincronizacion.md](../sincronizacion.md).

---

## D40. La copia vive en Drive y lo antiguo puede quedarse solo allí · Tomada (17/10/2026)

- **Contexto**: la familia pide que la copia de seguridad esté en Drive para que la app no ocupe tanto en el móvil.
- **Lo que ya resolvía D39**: con la sincronización conectada, la carpeta de Drive ya es la copia: todos los registros con su historia y cada foto y vídeo, cifrados. La copia `.cuaderno` del móvil solo existe mientras se comparte (se borra en la siguiente). **Lo que ocupa en el móvil no es la copia, son los originales de las fotos y vídeos.**
- **Opciones valoradas**:
  - **Dejar lo antiguo solo en Drive** (elegida): el original de las fotos y vídeos de más de N meses se borra del móvil cuando está comprobado en Drive; queda su miniatura y se trae al abrirlo.
  - **Versión ligera de 1280 px en el móvil** (la propuesta de D33): permite ver en grande sin conexión, pero sigue ocupando un 25 % y complica el modelo (un tercer archivo por foto). Se descarta de momento: la miniatura basta para las listas y sin conexión se ve en grande con la miniatura.
  - **Enlazar la galería en vez de copiar**: descartada en D33 (si se borra del carrete, se pierde).
  - **Bajar más la calidad**: no; las fotos a 2560 px y los vídeos a 1080p son para imprimir álbumes (D7, D36).
- **Cómo funciona**:
  - Ajustes → Almacenamiento → **«Qué se guarda en el móvil»**: Todo (por defecto), último año, últimos 6 o 3 meses. Solo en el móvil que guarda los originales (Android) y con la sincronización conectada.
  - Cuenta la fecha de la foto (o, si no la tiene, la de guardarla).
  - **Solo se borra un original si está entero en la carpeta**: su tamaño en Drive es exactamente el del cifrado de los bytes del móvil. Y una foto o un vídeo, solo si tiene su miniatura aquí.
  - Lo que se abre se trae de Drive y se guarda; la siguiente sincronización lo vuelve a liberar. Sin conexión, una foto se ve con su miniatura.
  - **La copia completa sigue siendo completa**: trae de Drive lo que no está en el móvil, sin guardarlo. Igual «Su archivo», compartir un recuerdo y aligerar un vídeo, que traen el original antes de usarlo.
  - Volver a «Todo» baja otra vez los originales.
  - Con la sincronización conectada, Copia de seguridad explica que la copia está en Drive y la copia completa pasa a ser opcional (otra copia fuera de Google, en el ordenador).
- **Riesgo asumido**: lo liberado queda en dos sitios, la carpeta de Drive y la galería del móvil (lo hecho con la cámara de la app va también a la galería desde la 0.15). Si se pierden a la vez la cuenta de Google y la frase de paso, esos originales se pierden. Por eso es opcional y empieza en «Todo».

---

## D41. Lo del otro móvil, en unos segundos con la app abierta · Tomada (17/10/2026) · Cambiada en parte por D112

- **Contexto**: la sincronización funciona, pero la familia quiere que lo que apunte quien usa el iPhone aparezca enseguida en el Android (y al revés) aunque se esté usando la app, sin tener que ir a «Sincronizar ahora».
- **Opciones valoradas**:
  - **Preguntar a Drive cada pocos segundos con la app abierta** (elegida): una petición pequeña («¿hay algo creado en la carpeta después de lo último que vi?»). Si lo hay y no es de este móvil, se sincroniza. Sin servidor y sin cambiar la privacidad.
  - **Avisos de Drive** (`changes.watch`): Drive avisa a una dirección web, así que hace falta un servidor propio que reciba el aviso y lo reenvíe al móvil. Va contra D2.
  - **Notificaciones push** (Firebase Cloud Messaging en Android, Web Push en el iPhone): también necesitan un servidor que las envíe.
  - **Que los móviles hablen entre sí**: un navegador no puede abrir conexiones con otro móvil sin un servidor que los presente (WebRTC necesita señalización), y por la wifi de casa no funciona fuera de casa.
- **Cómo funciona**:
  - Con la app abierta y a la vista, cada 10 s una petición a la carpeta: los archivos de `cambios` y `archivos` creados desde la última vez (fecha de creación de Drive, `peek`). Si hay algo que no ha creado este móvil, se sincroniza enseguida.
  - Un cambio propio se envía a los 3 s (antes, 20 s). Las fotos se suben antes que el paquete de cambios, así el otro móvil recibe cada recuerdo ya con su foto. **Desde D112** el paquete sube antes que los originales (después de las miniaturas): el recuerdo llega con su miniatura y el original, al terminar de subir.
  - Resultado medido con la nube de desarrollo: una nota aparece en el otro en unos 5 a 10 s.
  - Con la app en segundo plano o cerrada no se pregunta nada. Al volver a ella, se sincroniza (salvo si se acaba de hacer).
  - Coste: unas 360 peticiones por hora y móvil con la app abierta, de menos de 1 kB cada una. Lejos de los límites de Drive.
- **Arreglo incluido**: el service worker de la web buscaba la página en todas sus cachés y servía la de la versión anterior, así que el iPhone se quedaba una versión por detrás. Ahora la busca en la de la versión actual. Las webs ya instaladas se corrigen solas en la segunda apertura tras publicar.
- **No incluido**: avisar con la app cerrada («Se han subido 2 fotos») necesitaría notificaciones push y, por tanto, un servidor.

---

## D42. La carpeta compacta y los vídeos grandes por trozos · Tomada (17/10/2026) · Cambiada en parte por D113

- **Contexto**: las dos tareas técnicas que quedaban de la sincronización (S-12 y S-13).
- **Fotos del cuaderno** (compactar):
  - Cuando hay 100 paquetes o más que no recoge la última foto, el móvil que sincroniza escribe `cambios/snap-<móvil>-<total>.cdc`: todos los registros y fichas de archivos, cifrados, con hasta qué paquete de cada móvil incluye (`vector`). `total` es la suma de ese vector, así se elige la más completa sin abrirlas.
  - Un móvil que se conecta por primera vez (o un iPhone al que iOS le borró los datos) empieza por la foto más completa de otro móvil y solo baja los paquetes posteriores. Lo que trae la foto no se devuelve a la carpeta.
  - **Los paquetes no se borran**: son la historia y ocupan poco (solo texto). Las versiones anteriores de la app ignoran las fotos. *(Cambiado por D113: lo que está dentro de las dos fotos más completas va a la papelera de Drive.)*
- **Archivos grandes por trozos** (más de 8 MB, en Android):
  - Se leen con el plugin propio `AppFiles` (`RandomAccessFile`): el servidor interno del WebView respeta dónde empieza un rango, pero devuelve hasta el final del archivo.
  - Se cifran por bloques de 1 MB y se suben a Drive en partes de 8 MB (subida reanudable). Si algo falla, no queda nada a medias en la carpeta y se reintenta entero la próxima vez.
  - Se bajan por rangos de 8 MB y se descifran bloque a bloque, escribiendo por trozos.
  - El iPhone (web) sigue con archivos enteros: guarda sus datos en el navegador, donde leer por trozos no ahorra nada.
- **Descargas a prueba de cortes**: todo se baja a `tmp/` y se mueve a su sitio al terminar. Al arrancar, de `tmp/` solo se borra lo que lleva más de una hora sin tocarse: antes se vaciaba entero y podía cortar una descarga recién empezada.
- **Probado**:
  - tests con dos y tres móviles;
  - en el emulador, un vídeo de 25 MB sube por trozos y vuelve idéntico, y 20 MB se leen en 21 trozos en 2,6 s;
  - contra Google Drive real, la subida por partes de 20 MB (unos 3 s) y la lectura por rangos.

---

## D43. La web del iPhone se actualiza sola · Tomada (17/10/2026)

- **Contexto**: al publicar una versión, la app añadida a la pantalla de inicio del iPhone seguía con la anterior; había que quitarla y volver a añadirla. iOS no recarga la app al volver a ella, y el service worker solo buscaba versión nueva al cargar la página.
- **Qué hace ahora** (`src/sw/register.ts`):
  - busca versión nueva al abrir la app, cada vez que se vuelve a ella y cada media hora con ella abierta;
  - cuando la nueva toma el control, la página se recarga sola en cuanto es seguro: en una pestaña (sin pantallas encima), sin hojas ni visores abiertos y sin un campo con el cursor. Si no es seguro, espera y lo vuelve a mirar cada 2 s;
  - en la primera instalación no recarga.
- **Por qué sin preguntar**: la familia lo quiere automático, y los formularios no guardan borrador, así que la única condición es no recargar con algo a medias.
- **Probado**: en la versión compilada, una compilación nueva se instala al «volver a la app»; con una pantalla abierta espera, y al volver a la pestaña se recarga sola.
- **«Buscar actualización»** (1.1.1, en Ajustes › Acerca de, solo en la web): busca en el momento sin esperar a volver a la app. Si hay versión nueva, o ya se bajó y faltaba recargar, la recarga vale en cualquier pantalla, no solo en una pestaña: se ha pedido y las pantallas no guardan nada a medias (sigue esperando si hay una hoja abierta o un campo con el cursor).
- **Paso único**: el iPhone tiene aún la versión sin este arreglo. Para pasar a esta, basta cerrar la app del todo (deslizar hacia arriba) y abrirla dos veces; no hace falta quitarla de la pantalla de inicio.

---

## D65. Ponerse al día de una vez y saber si está al día · Tomada (21/10/2026) · Cambiada en parte por D112

- **Contexto**: con los dos móviles en uso, al abrir la web en el iPhone se veía el cuaderno de hace horas y los cambios del Android iban apareciendo uno a uno, despacio. Además no había forma de saber si un móvil estaba al día o le faltaba algo.
- **Diagnóstico**:
  - **Uno a uno**: cada cambio del Android sube como un paquete (3 s después de apuntarlo), y al abrir, el otro móvil bajaba los paquetes en fila, uno detrás de otro, y aplicaba cada uno por separado. Cada paquete repintaba la pantalla, así que se veían todas las versiones intermedias (un sueño apuntado y corregido dos veces se veía cambiar tres veces).
  - **Tarde**: un cambio apuntado mientras había una vuelta en marcha (por ejemplo, al abrir la app) no programaba otra, y se quedaba sin subir hasta la siguiente ocasión, que podía ser horas después. Tampoco se subía nada al salir de la app si no habían pasado los 3 s.
  - **Sin saber**: solo se veía «Al día hace…» dentro de Ajustes.
- **Qué se hace**:
  - **Todo de una vez**: los paquetes pendientes se bajan en paralelo (6 a la vez) y se aplican juntos, en una sola fusión, con la última versión de cada registro. La pantalla se repinta una vez, ya con lo último. Si falla uno, se aplican los anteriores de ese móvil y el resto se pide la próxima vez.
  - **Menos esperas**: la ficha de la carpeta se pide una vez por sesión (no en cada vuelta), la lista de archivos se pide a la vez que la de paquetes y la primera vuelta empieza a 1 s de abrir (antes 2,5 s).
  - **Nada se queda sin subir**: al terminar una vuelta se mira si hay algo de este móvil posterior a lo subido y, si lo hay, va otra enseguida; al salir de la app, lo pendiente se sube en el acto.
  - **Estado a la vista en Hoy**, junto a la fecha: «Poniéndose al día…» al abrir o volver hasta que termina la vuelta, «Enviando…» con cambios propios por subir, «Al día», «Sin conexión» (o «Sin conexión: falta enviar») y «Revisar sincronización» si hace falta hacer algo. Al tocarlo, Ajustes → Sincronización. **Desde D112** va como un icono fijo junto a la fecha, y solo «Sin conexión», «Volver a conectar» y «Revisar sincronización» llevan texto, en una línea reservada.
  - **De quién es lo último**: cada paquete lleva quién usa el móvil (`author`, opcional), y Sincronización dice «Lo último de Papá lo subió hace 20 min». Así, con el otro móvil lejos, se sabe hasta cuándo llega lo que se ve.
- **Límite que no se puede quitar sin servidor (D2, D41)**: un móvil solo sabe lo que hay en la carpeta. Lo que el otro aún no ha subido (apuntado sin conexión, o desde el widget o la notificación del sueño sin abrir la app, D51) llega cuando la app se abra allí. Por eso se dice cuándo subió lo último el otro, y no «todo está al día» sin más.
- **Sin migración**: `author` es un campo opcional del paquete, y las versiones anteriores lo ignoran.

---

## D67. Lo tocado en el widget llega al otro móvil sin abrir la app · Tomada (23/10/2026)

- **Contexto**: lo apuntado en el widget o en la notificación del sueño (D51) se quedaba en una cola de Android hasta abrir la app, y a quien usa el iPhone no le llegaba hasta entonces (el límite que dejó D65). La familia lo pide como siguiente prioridad (PF-03).
- **Opciones valoradas**:
  - **Rehacer en Java el paso de la cola y la subida**: habría que copiar `planTap`, el formato de los registros, las marcas HLC, el cifrado y los paquetes. Dos copias de la misma lógica acaban distintas, y aquí lo que está en juego son los datos de la familia.
  - **Abrir la app sin que se vea** (una actividad transparente): Android no deja abrir actividades desde un botón de notificación sin desbloquear, y robaría el primer plano.
  - **La propia app, sin pantalla (elegida)**: un trabajo de Android abre la app en un WebView invisible, que usa el mismo código de siempre. Lo único nuevo en Java es el puente: la base de datos, el token de Drive y la cola.
- **Cómo funciona**:
  - Cada toque programa un trabajo (`SleepSyncJob`, JobScheduler) para **3 s después**, y solo con conexión. Varios toques seguidos van juntos; uno que llega mientras se sube otro va en una vuelta nueva al terminar, sin cortar la que está en marcha. Si la app está delante, no hace nada: lo hace ella.
  - **Sin «Deshacer» en el widget ni en la notificación** (pedido por la familia el 23/10/2026): al principio el trabajo esperaba 5 min a que caducara, porque deshacer un toque ya subido no se puede desde Android. La familia prefiere que llegue enseguida; un toque equivocado se corrige en la app, en Sueño de hoy.
  - El trabajo abre `headless.html`, servida desde la APK con el mismo origen que la app. La página pasa los toques al cuaderno (`applyWidgetTaps`, lo mismo que hace la app al abrirse), pone la foto nueva al widget y sube lo pendiente con `pushInBackground`.
  - **Solo sube registros**: si hay fotos o documentos nuevos sin subir, espera a la app (que sube las fotos antes que sus registros, D41). Nunca baja nada ni borra archivos (D36): eso es de la app. *Matizada por D110: ahora sí baja registros, nunca archivos.*
  - **Una serie de paquetes aparte**, `<móvil>w-<n.º>.cdc`: la app puede estar sincronizando a la vez desde segundo plano y su numeración nunca choca. Al abrirse, la app no se baja su propio paquete y vuelve a enviar esos registros en su serie; al otro móvil le llegan repetidos y la fusión los deja igual.
  - **La base de datos** se abre con SQLCipher sin cifrar, la misma biblioteca y versión que el plugin de la app: dos copias distintas de SQLite en un proceso pueden estropear el archivo al bloquearlo. Si el esquema no coincide (la app se ha actualizado y aún no se ha abierto), no hace nada: las migraciones son siempre de la app.
  - **Google**: el token se pide sin preguntar nada. Si Google pide volver a entrar, se espera a la app.
  - Sin conexión o si Google no responde, Android lo reintenta más tarde. Al volver a la app, si se escribió algo con ella cerrada, se vuelve a leer el cuaderno y se reprograman los avisos de sueño.
- **Privacidad**: no cambia nada. Sale lo mismo, cifrado, a la misma carpeta y solo con la sincronización conectada; solo cambia cuándo.
- **Límites**: con el móvil en reposo, Android puede retrasar el trabajo un rato más (y ColorOS, si no tiene permiso para segundo plano). Con la app cerrada no se baja lo de la otra persona: el widget lo ve al abrir la app. *Matizada por D110: el modo sin pantalla ya baja registros cada 15 min.*
- **Probado** en el emulador (Android 16) con la nube de desarrollo: con la app en segundo plano y cerrada del todo, «Deshacer» antes de que corra, la app delante y la página cargando desde la APK; el otro móvil (simulado en el navegador) recibe la siesta con la hora del toque y sabe que es de Papá. Tests de `pushInBackground`. Falta en el móvil de pruebas con Drive de verdad.

---

## D106. La web entra en Drive sin secreto, con un permiso de una hora · Tomada (30/11/2026) · Cambiada en parte por D112

- **Contexto**: Cuaderno va a ser pública (encargo 020). La web canjeaba el código de Google con el secreto del cliente para guardar en el navegador un token de renovación (D39). Un secreto dentro de una web no protege nada y no puede ir en un repo público; y sin servidor (D2) no hay dónde guardarlo. La investigación está en [sincronizacion-publica.md](../investigacion/sincronizacion-publica.md).
- **Opciones valoradas**:
  - **Biblioteca de Google (GIS), modelo de token**: da el mismo permiso corto, pero por ventana emergente; renovarlo sin un toque lo bloquea el navegador, y en la web instalada del iPhone las ventanas emergentes salen mal.
  - **GIS, modelo de código**: necesita el secreto o un servidor que canjee el código.
  - **Flujo implícito de OAuth por redirección (elegida)**: `response_type=token` y permiso `drive.file`. Google devuelve en el fragmento de la dirección un permiso de una hora, sin secreto y sin token de renovación. Google lo llama «heredado» pero lo mantiene; si un día lo quita, se vuelve a decidir.
- **Cómo funciona**:
  - El permiso se guarda en el navegador (`cuaderno.google`) con su caducidad, compartido entre pestañas. El token de renovación de versiones anteriores se olvida al abrir.
  - **Renovar sin preguntar**: al abrir la app y al volver a ella, si ha caducado, va a Google con `prompt=none` y vuelve. **Desde D112** se renueva antes de que caduque (con menos de 10 min de margen), con un intento cada 10 min como mucho en lugar de uno por apertura, y reintentando cada 2 s hasta que la página esté quieta; mientras quepa un intento, `caducado` no sale como aviso. Nunca un bucle, a la vista, con conexión y fuera de un formulario o la cámara (`canLeavePage`, las mismas pantallas que `resume.ts` reabre); antes, lo escrito se guarda (`flush`).
  - Dentro de una vuelta de sincronización nunca se sale de la página: un permiso caducado la para con «Hay que volver a conectar con Google» (`caducado`) y lo pendiente sube al reconectar. Si Drive rechaza un permiso que aún valía, lo han retirado (`auth`).
  - Al volver de Google, `captureWebLogin` recoge el fragmento antes del enrutador y deja la dirección como estaba; la respuesta se comprueba con un `state` al azar.
  - Android no cambia: el servicio de autorización del sistema, sin secreto ni identificador en la app.
- **Fallos con salida**: cada fallo de la nube tiene su frase y su botón (caducado, retirado, otra cuenta o carpeta borrada, papelera, Drive lleno, sin conexión, sin configurar). Un móvil que ya sincronizaba mira si la carpeta sigue (`rootState`) antes de cada vuelta y no crea otra por su cuenta; «Crear la carpeta de nuevo» lo hace solo si se pide. Nada local se borra por un fallo de la nube.
- **Lo que cerró la revisión**:
  - Solo puede crear la carpeta un móvil con cuaderno que aún no ha sincronizado, y solo dentro de una vuelta (`canCreateRoot` en Drive): ni la consulta de cada 10 s, ni el modo sin pantalla, ni un móvil recién instalado que viene a traer el cuaderno (con otra cuenta crearía una carpeta vacía; ahora dice «carpeta» y deja volver atrás).
  - Si la carpeta cambia (`nueva`, o su ficha es otra: `sync_folder`), el móvil olvida lo guardado de la anterior y vuelve a subir todo lo suyo: «Crear la carpeta de nuevo» en un móvil basta, el otro se pone al día solo.
  - Salir a Google sin preguntar solo con la página tranquila (`pageIsQuiet`): sin hojas ni diálogos abiertos, sin `?nueva=1` y sin el cursor en un campo. `Db.flush` solo escribe si hay algo pendiente, para no pisar lo de otra pestaña. La respuesta pendiente va en `sessionStorage`: cada pestaña, la suya.
- **Configuración**: el identificador del cliente web llega al compilar (`VITE_GOOGLE_WEB_CLIENT_ID`, ejemplo en `google.env.ejemplo`); sin él, la app funciona entera y la sincronización lo dice. Un test caza identificadores reales y el secreto en el repo.
- **Coste**: en la web, si la sesión de Google del navegador se cierra, hay que tocar «Volver a conectar» (sin perder nada). Con la sesión abierta, la renovación es un parpadeo al abrir la app. Lo prueba la familia en el iPhone tras publicar.

## D108. La mudanza va por la copia cifrada, y el alta sabe traerla · Tomada (30/11/2026)

- **Contexto**: con el identificador nuevo (D107) la app nueva es otra app en el móvil. Google solo deja ver a cada app lo que ella creó en Drive (`drive.file`), así que la app nueva no puede leer la carpeta de la antigua (`com.alvaro.cuaderno`, 2.12.0). Hacía falta un camino para la familia sin perder nada.
- **Decisión**: la mudanza va por la copia cifrada de siempre, sin cambiar su formato. La app antigua hace la copia; la nueva la trae (restaurar es fusionar, D36) y después conecta Drive en una carpeta nueva, que sube todo desde cero (`META_SYNC_PUSHED` vacío); el otro móvil se une a esa carpeta.
- **El alta trae una copia**: «¿Tenéis una copia de su cuaderno? Traerla», bajo «Traerlo de Drive», abre la misma hoja de Ajustes › Copia de seguridad sin crear antes un niño (antes había que inventarse uno). Al llegar el niño, la app pasa sola a Hoy; `active_child` queda sin fijar y se elige el primer niño (`pickActive`). La copia no lleva `meta`: lo que es de cada móvil (frase de paso, Drive, asistente, avisos, apariencia, quién apunta) se vuelve a poner. La comunidad sí viaja: es del niño (`vaccinePlan`), y un cuaderno sin ese dato es Andalucía (`regionOf`).
- **Cómo se comprueba**: `src/store/backup/fixtures/copia-2.12.0.cuaderno`, hecha con el código de la 2.12.0 y datos inventados, se restaura entera en `mudanza.test.ts` (registros por tipo con sus lápidas y cada archivo por su SHA-256; dos veces no duplica; sobre un cuaderno con cosas, las conserva; después, por Drive a la web) y en el alta (`Onboarding.test.tsx`).
- **Lo que no**: leer la carpeta de Drive de la app antigua, cambiar el formato de la copia y llevar los ajustes del móvil en la copia.

---

## D110. Con la app cerrada, el móvil baja lo del otro cada 15 min · Tomada (04/12/2026)

- **Contexto**: con la app cerrada, el widget del sueño solo se enteraba de lo que apuntaba el otro móvil al abrir la app (el límite que dejaron D65 y D67). La familia quiere el widget al día con lo que apunta la otra persona.
- **Opciones valoradas**:
  - **Al instante**: exigiría un servidor que avise a cada móvil (push). Cuaderno no tiene servidores: fuera por privacidad y por D2.
  - **Sondear más a menudo, o un servicio en primer plano con una notificación fija**: gasta batería y molesta a cambio de poco. Descartado.
  - **Cada 15 minutos, con la propia app sin pantalla (elegida)**: el mínimo que permite Android para un trabajo periódico.
- **Qué se decidió**: con la sincronización conectada, el móvil Android mira la carpeta cifrada cada 15 minutos aunque la app esté cerrada, baja lo nuevo de los otros móviles, repinta el widget y sube lo que tuviera pendiente. Matiza D67: el modo sin pantalla ya baja registros; sigue sin bajar fotos ni documentos y sin migrar.
- **Cómo funciona**:
  - `pullInBackground` (`src/sync/engine.ts`) baja los paquetes nuevos y los fusiona por HLC, con lápidas. Solo registros y fichas de archivos: nunca baja ni borra bytes (D36). Lleva su propio cursor en `meta` (`sync_applied_bg`); el de la app (`sync_applied`) no se toca, así que la app al abrirse vuelve a bajar esos paquetes (la fusión los deja igual) y hace lo demás: traer las fotos nuevas y quitar los bytes de lo borrado en el otro. El cursor solo avanza tras fusionar y, de cada móvil, solo por los paquetes seguidos que llegaron bien. Como mucho 60 paquetes por vuelta.
  - No hace nada si la app aún no ha hecho su primera vuelta, si la carpeta de Drive no es la de siempre (`sync_folder`) o ante un paquete de una versión más nueva.
  - `src/headless/run.ts` tiene dos modos: `toques` (D67: pasa los toques del widget y sube) y `al-dia` (`headless.html?modo=al-dia`): además baja y repinta el widget con `currentWidgetSnapshot`. Si la última vuelta de la app dejó un aviso que necesita a la familia (permiso de Google, carpeta, frase, versión), espera a la app y no baja nada.
  - `SleepSyncJob` lleva ahora dos trabajos de JobScheduler: el de D67, tras un toque, y uno periódico (`CATCH_UP_JOB_ID` 6702) cada 15 min, con red y persistente (sobrevive a un reinicio). Lo programa la app al arrancar si la sincronización está conectada y lo quita al desconectarla. Si la app está delante no hace nada; nunca hay dos WebViews sin pantalla a la vez (un toque que llega con otro trabajo en marcha va detrás; una vuelta de 15 min se salta).
  - La subida sin pantalla solo manda lo escrito en este móvil (su `device`): lo bajado del otro no se le devuelve, ni cuenta como foto nueva de aquí, aunque una vuelta anterior no llegara a subir.
  - Si la familia abre la app mientras baja, no se fusiona nada y lo hace ella: nunca dos escritores bajando a la vez.
  - Cada vuelta sin pantalla (también la de un toque) vuelve a programar la de 15 min si se perdió (detener la app a la fuerza la borra) y la quita si ya no hay sincronización.
  - Al terminar, si entró algo, la misma marca de D67: la app al volver relee el cuaderno entero y reprograma los avisos de sueño de cada hijo.
- **Privacidad**: no sale nada nuevo del móvil. Se lee la misma carpeta cifrada de Drive, más a menudo con la app cerrada. Lo tocado en el widget sigue subiendo como en D67.
- **Límites**: Android no garantiza el plazo: en reposo (Doze) y en ColorOS sin permiso de segundo plano se retrasa. No es instantáneo. No cambia nada en el iPhone ni en la web.

---

## D112. Lo apuntado llega solo: reintentos, permiso renovado a tiempo y un estado discreto · Tomada (11/12/2026)

- **Contexto**: a la familia le pasaba que apuntaba algo y no llegaba al otro móvil, con un aviso que pedía tocar «Volver a conectar» o esperar (encargo 026). Y en Hoy el estado ocupaba más que la fecha y movía toda la pantalla. Se quiere que lo apuntado llegue solo, que la app se recupere de un corte o de un permiso caducado, y que solo pida ayuda cuando de verdad no pueda seguir. Es el mismo motor de D39 (paquetes cifrados y fusión por HLC): no cambian el formato de los paquetes, `cuaderno.json` ni el cifrado, y no hay migraciones. Matiza D41, D65 y D106.
- **Qué fallaba**:
  - La web renovaba el permiso solo al abrir y al volver a la app, una vez por apertura. Si caducaba con la app en uso, salía el aviso y no había otro intento hasta cerrarla.
  - Tras un fallo de red no se volvía a intentar hasta el siguiente cambio o hasta volver a la app, y no se escuchaba la vuelta de la conexión.
  - Un vídeo grande o una subida cortada dejaba sin enviar lo apuntado después, porque los archivos subían antes que el paquete de cambios.
  - Si una respuesta se perdía, el reintento creaba el mismo archivo otra vez en Drive, y los dos con el mismo nombre se tomaban por uno.
- **Qué se decide**:
  - **Permiso de la web, renovado antes de caducar** (matiza D106): al abrir y al volver a la app con menos de 10 min de margen, se renueva sin avisar. Solo con la página quieta (`pageIsQuiet`, y tras `flush`): si no lo está, se vuelve a mirar cada 2 s hasta que lo esté, y nunca se sale a mitad de una vuelta. Como mucho un intento silencioso cada 10 min (la hora del intento va en `sessionStorage`): nunca un ir y venir seguido. Mientras quepa un intento, `caducado` no es un aviso, y Hoy sigue con «Enviando». «Volver a conectar» sale solo cuando Google dice que no o el permiso está retirado (`auth`).
  - **Reintentos con espera creciente** (matiza D65): tras `red`, `otro` o un 5xx, o con cosas por subir, 5 s, 15 s, 60 s y 5 min (tope), mientras la app esté a la vista. Al volver la conexión (`online`), en el momento. Al volver a la app con algo pendiente o fallido, una vuelta aunque la última fuera hace menos de 5 s (en el iPhone iOS congela la vuelta al bloquear el móvil). Con la app oculta no se reintenta, salvo el envío al salir de D65. Sin reintento automático cuando hace falta la familia (`auth`, `carpeta`, `papelera`, `clave`, `frase`, `version`, `lleno`). Si la vuelta fue bien y solo quedan archivos pendientes, como mucho seis reintentos seguidos (un vídeo que falla siempre no se sube entero cada 5 min); después, al volver a la app, con la red o con el próximo cambio.
  - **Primero lo apuntado** (matiza D41): miniaturas, paquete de cambios y originales, en ese orden. Lo apuntado nunca espera a un vídeo. Un original que falla no frena el paquete ni marca la vuelta como fallida: queda pendiente y se reintenta. La promesa de D41 («cada recuerdo con su foto») pasa a «con su miniatura»: el otro móvil enseña la miniatura hasta que llega el original, y un documento sin miniatura (un PDF, un vídeo sin póster) que se abre antes de llegar dice «Este documento aún no ha llegado del otro móvil».
  - **Subida por partes que se reanuda** (D42): si una parte de 8 MB se corta, se pregunta a Drive hasta dónde llegó (`Content-Range: bytes */total`, respuesta 308 con `Range`) y se sigue en la misma sesión, hasta 3 intentos por parte. La sesión no se guarda entre vueltas: si la vuelta muere, se empieza de cero. Si el navegador no deja leer `Range` (CORS), una parte que no es la última se da por llegada con el 308, como antes, y la última solo cuenta con el 200; sin saber hasta dónde llegó tras un corte, la vuelta siguiente empieza de cero.
  - **Sin duplicados, y los repetidos se leen todos**: antes de volver a subir tras un fallo, se busca el nombre y, si está con el mismo tamaño (y en `cambios`, el mismo contenido), se da por subido. Un límite de Google (429) no cuenta como corte: se espera y se reintenta. Si en `cambios/` hay dos archivos con el mismo nombre (dos pestañas de la web comparten móvil y numeración), se bajan y fusionan los dos, también en el modo sin pantalla (D110). La fusión es idempotente; el cursor solo avanza tras fusionar y el tope por vuelta no parte un grupo.
  - **Hoy, discreto** (matiza D65): junto a la fecha, un icono fijo, siempre en el mismo sitio y sin girar, para Al día (`cloud_done`), Poniéndose al día (`sync`) y Enviando (`cloud_upload`), con su `aria-label` y un toque de 48 px que lleva a Ajustes › Sincronización. Un trabajo de menos de 0,8 s estando al día no cambia el icono. Bajo la edad hay una línea fija, reservada siempre que hay sincronización para que la cabecera mida lo mismo en todos los estados, con texto solo cuando la familia tiene algo que saber o hacer: «Sin conexión · lo apuntado se guarda aquí», «Volver a conectar» y «Revisar sincronización». Con letra muy grande pasa a dos líneas, sin cortarse. Se prueba con `__demo.sync(estado)`.
- **Por qué no un servidor que renueve el permiso**: tendría que guardar un secreto de Google, y eso es un servidor, contra D2 y contra la privacidad del producto (D106 ya lo descartó por lo mismo). Se acepta el límite: tras horas con la web cerrada, Google puede pedir volver a entrar.
- **Queda fuera**: limpiar la carpeta de Drive y pedir solo lo nuevo (encargo 027), cambiar el formato de los paquetes, y avisar con la app cerrada en el iPhone.
- **Privacidad**: no sale nada nuevo del móvil. Se habla con Drive en los mismos casos, y los reintentos solo repiten peticiones que ya se hacían.

## D113. La carpeta de Drive, ligera: se pide solo lo nuevo y lo viejo va a la papelera · Tomada (11/12/2026)

- **Contexto**: la carpeta guardaba para siempre cada paquete y cada foto del cuaderno (D42). Con unos 15 paquetes al día serían unos 5.500 archivos al año, y cada vuelta pedía la lista entera de `cambios/` y `archivos/` y recorría todos los registros y archivos del móvil (encargo 027). Se quiere que sincronizar cueste lo mismo dentro de dos años que hoy, y que en la carpeta no se quede lo que ya no sirve. Sustituye en parte a D42 («los paquetes no se borran») y matiza D65 y D110. No cambian el cifrado ni el formato de los paquetes, y no hay migraciones.
- **Pedir solo lo nuevo**: cada vuelta pide lo creado en `cambios/` y en `archivos/` desde la fecha de creación de lo último visto (la del servidor de Drive, `createdTime`), con 10 min de solape porque Drive tarda a veces unos segundos en enseñar lo recién creado. El cursor (`sync_cursor` en `meta`, junto con la carpeta a la que se refiere) solo avanza tras fusionar y subir. Las listas enteras, como red de seguridad: la primera vez, en otra carpeta, tras cualquier fallo, tras un hueco que se espera, al cargar una copia, al cambiar qué se guarda en el móvil (D40) y una vez al día. Se usa la consulta por fecha, como `peek` (D41), y no el registro de cambios de Drive (`changes.list`): con `drive.file` basta, y el registro trae también lo movido y lo quitado, que aquí no hace falta. El modo sin pantalla (D110) sigue con su lista entera cada 15 min: tras compactar, `cambios/` tiene unos cientos de archivos como mucho.
- **Archivos sin recorrerlo todo**: en una vuelta normal solo se miran las fichas y los registros de este móvil posteriores al último repaso (por el índice de `hlc`), lo que acaba de llegar del otro y lo nuevo en `archivos/`; lo que no sale en esa lista se pregunta por su nombre. El repaso entero (todos los archivos contra la lista entera de `archivos/`, que se pide para eso) va con las listas enteras, tras una vuelta con archivos pendientes y cuando se ha cargado una foto del cuaderno. Liberar espacio (D40) va con el repaso entero: no corre prisa.
- **Compactar**: el móvil que acaba de escribir una foto del cuaderno, cuando la ve en la carpeta con su tamaño exacto, conserva las dos fotos más completas y los paquetes que no estén dentro de las dos (según su `vector`). Lo demás de `cambios/` va a la papelera de Drive (que se vacía sola a los 30 días), como mucho 30 archivos por vuelta y al final de la vuelta. También las fotos viejas que las dos incluyen enteras. Nunca va a la papelera un paquete de otro móvil posterior a lo que incluyen las fotos, ni copias con el mismo nombre (026) y contenido distinto; las iguales, sí. En los móviles no se toca nada, y `archivos/` tampoco.
- **El `vector` de cada foto** dice hasta qué paquete de cada móvil incluye, también la serie de la app cerrada de quien la escribe (`<móvil>w`, D67). Se lee antes de leer el cuaderno, así que todo lo que dice ya está en la foto. Antes de mandar nada a la papelera, quien compacta lee su foto de vuelta una vez, entera y descifrada.
- **La numeración de cada móvil nunca baja**: como sus paquetes pueden haber ido a la papelera, el siguiente número es el mayor entre lo guardado, lo que hay en la carpeta y lo que dicen las fotos. En otra carpeta (la primera vez o creada de nuevo, D41), lo bajado y la numeración de la anterior no valen: cada móvil sigue donde lo dejó en esa carpeta, así que nadie ve un hueco al principio.
- **Copias con el mismo nombre (026)**: tras cargar una foto, las copias que siguen en la carpeta se aplican igual, porque la foto solo lleva una.
- **Un móvil atrasado arranca de la foto**: los paquetes de cada móvil se aplican seguidos. Si falta uno (un hueco, o su siguiente número ya no está) y una foto lo incluye, se carga esa foto (fusionar es idempotente), su `vector` pasa a ser el punto de partida y se sigue con los posteriores. Con la lista entera, en una carpeta que se compacta, se mira también qué incluyen las dos fotos más completas: así se sabe de un móvil cuyos paquetes se compactaron sin llegar a verlos. Un hueco que ninguna foto explica se espera mientras su paquete siguiente tenga menos de 10 min (Drive aún no lo enseña) y, si sigue, se salta, como antes: ese paquete no está en ninguna parte. El modo sin pantalla no carga fotos: si falta un paquete, deja ese móvil para la app.
- **Las versiones anteriores no pueden perderse cambios**: una app antigua se saltaría un hueco sin enterarse. Antes de mandar nada a la papelera, el primer móvil que compacta vuelve a leer `cuaderno.json` y lo reescribe con `format: 2` y `compactAfter` (una semana después), conservando sal, comprobación, fecha de creación y quién la creó, para que la carpeta siga siendo la misma (`folderId`). La 2.19 y la 2.21 (beta 58), en `openFolder`, paran con «La carpeta de Drive es de una versión más nueva de la app: actualízala primero» si `format` es mayor que 1, y no suben ni bajan nada; con la app cerrada, igual (leen la ficha cada vez). Con la app abierta tienen la ficha en memoria y solo se enteran al volver a abrirse: por eso la semana de espera. Una app antigua que siguiera abierta más de una semana sin cerrarse podría saltarse lo compactado: es el riesgo que queda, y las notas de la versión piden actualizar los dos móviles el mismo día. La familia tiene que actualizar los dos móviles el mismo día; el que no se actualice deja de sincronizar hasta hacerlo, y no pierde nada: lo suyo se queda en el móvil y sube al actualizar.
- **Privacidad**: no sale nada nuevo del móvil. Se habla con Drive menos que antes, y lo que va a la papelera son archivos cifrados que ya estaban en la carpeta.
