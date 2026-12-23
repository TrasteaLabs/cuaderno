# Sincronizar dos móviles cuando Cuaderno sea pública

> **Decisión (29/11/2026):** la nube de cada familia, solo con **Google Drive bien hecho** (proyecto de Google nuevo con la cuenta del estudio, en producción y verificado, sin el secreto dentro de la web). Sin Dropbox y sin buzón del estudio. Es lo que construye el encargo 020.

> Investigación para decidir (29/11/2026). Todas las fuentes se leyeron el 29/11/2026. Precios de Cloudflare en dólares, sin IVA.

## Qué recomiendo y por qué

**Recomiendo un buzón cifrado de Trastea Labs en Cloudflare** (Workers, el código que corre en sus servidores; R2, su almacén de archivos; y un Durable Object por familia, una pequeña memoria que avisa al otro móvil). Se empareja con un QR, sin cuentas ni correos.

- **Por qué encaja**: la app ya tiene casi todo. El protocolo de hoy (`src/sync/engine.ts`) cifra en el móvil, numera los paquetes y fusiona con HLC. Además, solo pide a la nube ocho operaciones de archivos (`Remote` en `src/sync/remote.ts`). Cambiar Drive por el buzón es escribir otro `Remote` y el servidor pequeño, no rehacer la sincronización.
- **Qué cambia en el diseño**: el buzón **no guarda el cuaderno**, solo lo entrega. Cada paquete se borra cuando lo han recibido todos los móviles de la familia, o a los 30 días como mucho. Viajan los registros, las miniaturas y una versión ligera de cada foto (1280 px). Los originales de Android se quedan en Android. Los del iPhone pasan por el buzón hasta que Android los recibe. La copia completa va aparte, a la nube que elija cada familia (última sección).
- **Coste estimado** (supuestos en §1):
  - **100 familias**: cabe en la capa gratuita, salvo céntimos de R2. Recomiendo el plan de pago de Workers, **5 $/mes**, para no chocar con el tope de 10 ms de CPU por petición.
  - **5.000 familias**: **unos 70–100 $/mes**.
  - Guardar también los originales en el buzón costaría unos 600 $/mes el primer año, y la cifra crece cada año. Por eso no se guardan.
- **Lo que cambia de las reglas de la casa**:
  - «Sin servidores» pasa a «un buzón del estudio que solo ve paquetes cifrados y los borra al entregarlos».
  - «No se recoge ningún dato» hay que afinarlo. El buzón no ve el contenido, pero sí ve (a través de Cloudflare) la IP, un identificador al azar de la familia, el tamaño y la hora de cada paquete. Eso pide una política de privacidad honesta, el contrato de encargado de Cloudflare (DPA) y guardar los archivos en la UE.
  - La carpeta de Drive deja de ser también la copia (D39 cambia).
  - La web puede hablar con un dominio más (`connect-src`).
- **La segunda mejor opción**: **la nube de cada familia, bien hecha**. Sería Google Drive verificado y sin secreto en la web, y además Dropbox. Sigue sin haber servidor del estudio, pero cada familia necesita una cuenta. En Drive, los dos móviles tienen que entrar con la misma cuenta de Google. Además, Google y Dropbox ponen trámites de publicación y pueden cambiarlos cuando quieran.

## Tabla comparativa

| Opción | Qué necesita la familia | Qué necesita el estudio | Coste para el estudio | iPhone por web | Privacidad | Esfuerzo (bloques) | Riesgos |
|---|---|---|---|---|---|---|---|
| **1. Buzón cifrado (Cloudflare)** | Nada: escanear un QR | Cuenta de Cloudflare con tarjeta, dominio, política de privacidad | ~5 $/mes (100 familias); ~70–100 $/mes (5.000) | Sí | El contenido va cifrado; el estudio ve IP, tamaños y horas | 5 | Abuso, depender de un proveedor, ser responsable de un servicio |
| **2. Directo entre móviles (WebRTC)** | Los dos móviles abiertos a la vez | Señalización y un TURN (un repetidor para las redes que no se ven) | Bajo; TURN a 0,05 $/GB | Con pegas: se corta al bloquear la pantalla | La mejor: no se guarda nada | 4, y aun así hace falta un servidor | Casi nunca coinciden abiertos; las redes móviles bloquean la conexión directa |
| **3a. Evolu** (local-first, cifrado) | Nada | Su relé (MIT) en un servidor propio | Un servidor | Sí (SQLite en el navegador) | Cifrado de extremo a extremo | 8 o más: cambiar el almacén | Rehacer datos sagrados; no habla de archivos |
| **3b. Automerge, Yjs, Jazz** | Nada | Servidor propio | Un servidor | Sí | Sin cifrado propio (Automerge, Yjs) | 8 o más | Otro modelo de datos |
| **3c. ElectricSQL, PowerSync** | Nada | Postgres u otra base central | PowerSync: gratis hasta 50 clientes a la vez, después desde 49 $/mes | Sí | El servidor lee los datos | — | Descartadas: chocan con la privacidad |
| **4a. Drive bien hecho** | Una cuenta de Google, la misma en los dos móviles | Proyecto en producción, verificación de marca y canje del token sin secreto | 0 | Con pegas: hay que volver a dar permiso | Contenido cifrado; Google ve metadatos | 2 | Políticas de Google; cuenta compartida |
| **4b. Dropbox** | Una cuenta de Dropbox | Pasar a producción a partir de 50 usuarios | 0 | Sí (PKCE con renovación) | Igual que Drive | 2–3 | Revisión de Dropbox; poca gente lo usa |
| **4c. OneDrive** | Una cuenta de Microsoft | Verificación de editor: programa de socios, cuenta de empresa y dominio | 0 | Sin comprobar | Igual que Drive | 3 | Trámite pensado para empresas |
| **4d. WebDAV / Nextcloud** | Un servidor propio o contratado | Nada | 0 | Con pegas: el navegador necesita CORS, que Nextcloud no da de serie | Buena | 1–2 | Solo para familias técnicas |
| **4e. iCloud** | Un iPhone | Programa de Apple (de pago) | Sin comprobar | Sin comprobar | — | — | No sirve para Android |
| **5. Autoalojado** | Montar el buzón (o un Nextcloud) en casa | Publicar el código del buzón | 0 | Sí | La mejor con servidor | +1 sobre la opción 1 | Mantenimiento de la familia |
| **6. Solo copia a mano** | Pasar la copia de un móvil al otro | Nada | 0 | Sí, a mano | La mejor | 0 (ya existe) | Nadie se acuerda; no es sincronizar |

## 1. Buzón cifrado del estudio (Cloudflare)

**Cómo sería**:
- El primer móvil crea un secreto al azar. El QR lo pasa al segundo; si lleva un enlace, el secreto va tras `#`, la parte que nunca llega al servidor (como Bitwarden Send).
- Del secreto salen la clave de cifrado, el nombre del buzón y la contraseña para escribir en él. El servidor no conoce ninguno de los tres.
- R2 guarda los paquetes. El Durable Object de la familia cuenta qué ha recibido cada móvil y avisa al otro por WebSocket, una conexión que queda abierta. Así se evita preguntar cada 10 s, como se hace hoy con Drive.
- Los archivos de más de 8 MB ya se suben a trozos (D42). Encaja con el tope de 100 MB por petición.

**Hechos de Cloudflare**:
- **Workers** ([precios](https://developers.cloudflare.com/workers/platform/pricing/), [límites](https://developers.cloudflare.com/workers/platform/limits/)):
  - Gratis: 100.000 peticiones al día y 10 ms de CPU por petición.
  - De pago: 5 $/mes con 10 millones de peticiones; después, 0,30 $ por millón.
  - Cuerpo de petición: hasta 100 MB en los planes Free y Pro.
- **Durable Objects** (mismas páginas y [sus límites](https://developers.cloudflare.com/durable-objects/platform/limits/)):
  - Gratis: 100.000 peticiones al día, 5 GB en total y 1 GB por objeto.
  - De pago: 1 millón de peticiones al mes y después 0,15 $ por millón; la duración, 12,50 $ por millón de GB-s, más allá de 400.000.
  - Con la [hibernación de WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) no se cobra la duración mientras duerme.
  - Mensajes recibidos por WebSocket: hasta 32 MiB.
- **R2** ([precios](https://developers.cloudflare.com/r2/pricing/)):
  - Gratis cada mes: 10 GB, 1 millón de operaciones de clase A (escribir) y 10 millones de clase B (leer).
  - Después: 0,015 $/GB-mes, 4,50 $ por millón de clase A y 0,36 $ por millón de clase B.
  - Descargar es gratis.
  - Las [reglas de ciclo de vida](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) borran solas lo que tenga más de N días, normalmente en menos de 24 h.
  - Un almacén con [jurisdicción UE](https://developers.cloudflare.com/r2/reference/data-location/) garantiza que los objetos se quedan en la UE.
- **Logs**: los [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) vienen encendidos por defecto (3 días en Free y 7 en Paid). Se pueden apagar con `invocation_logs = false`. Habría que apagarlos.
- **Abuso**: hay un [límite de peticiones](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) por clave. Es aproximado y va por centro de datos; para uno exacto, la página recomienda hacerlo con un Durable Object. A eso se suman un cupo por familia (por ejemplo, 2 GB pendientes) y el borrado a los 30 días. Como no hay enlaces públicos y todo pide la contraseña del buzón, no sirve como alojamiento gratis de archivos para extraños.

**Supuestos del coste** (estimación mía, no de Cloudflare):
- Por familia y día: unas 200 peticiones y unas 50 escrituras en R2 (paquetes, miniaturas, versiones ligeras y originales del iPhone).
- Unos 0,3 GB pendientes de entregar de media.
- Con 5.000 familias sale: plan 5 $, peticiones de Workers ~6 $, peticiones de Durable Objects ~4 $, almacenamiento en R2 ~22 $ y escrituras en R2 ~29 $. En total, unos 66 $. Le añado margen por la duración de los Durable Objects, que no he medido.
- Guardar los originales para siempre: unos 8 GB por familia y año (fotos y vídeos, según el análisis de Drive, retirado del repo en el 021). Con 5.000 familias son unos 40 TB, unos 600 $/mes el primer año, y crece cada año.

**RGPD (no es asesoría legal)**:
- La familia que apunta lo de su hija está exenta por uso doméstico. Pero el [considerando 18](https://gdpr-info.eu/recitals/no-18/) dice que el reglamento sí se aplica a quien da los medios: el estudio.
- El Tribunal de Justicia de la UE ([C-413/23 P, 4/9/2025, nota de prensa 107/25](https://curia.europa.eu/site/upload/docs/application/pdf/2025-09/cp250107en.pdf)) aclaró algo importante: unos datos seudonimizados no son datos personales «en todos los casos y para cualquier persona». Unos paquetes que el estudio no puede descifrar podrían no ser datos personales para él. Esto lo dicen la nota de prensa y los análisis de despachos que salieron en la búsqueda; la sentencia entera no la he leído.
- La IP y la hora sí lo son. Cloudflare se declara encargado de tratamiento en su [DPA](https://www.cloudflare.com/cloudflare-customer-dpa/), con cláusulas tipo de la UE. La página no dice si se aplica sola a una cuenta gratuita.
- Lo honrado es decir: «No tenemos cuentas, ni correos, ni analítica. No podemos leer nada. Guardamos paquetes cifrados hasta entregarlos, como mucho 30 días».

## 2. Directo entre móviles (WebRTC)

- **Android (WebView)**: es Chromium y tiene WebRTC.
- **iPhone (Safari)**: tiene canales de datos desde iOS 11. Pero iOS suspende WebRTC al bloquear la pantalla o al pasar a segundo plano, y no hay API web que lo evite. Lo cuentan un [hilo de los foros de Apple](https://developer.apple.com/forums/thread/774239) y [notas de desarrolladores](https://github.com/djosh34/t3-optimizations/issues/2), no documentación oficial de Apple.
- **La pega de fondo**: los dos móviles tienen que estar abiertos a la vez y a la vista. En una casa, eso pasa pocas veces.
- **Siempre hace falta un servidor**: uno de señalización para encontrarse y un TURN cuando las redes no se ven, algo frecuente en datos móviles. El [TURN de Cloudflare](https://developers.cloudflare.com/realtime/turn/) cuesta 0,05 $/GB.
- [y-webrtc](https://github.com/yjs/y-webrtc) (MIT) trae servidores públicos de señalización y cifra con contraseña. Su repositorio no se toca desde abril de 2024.
- **Conclusión**: sirve como extra («los dos en casa con la wifi: pasar lo grande directo»), no como base.

## 3. Bibliotecas «local-first» hechas

Estado de cada repositorio sacado de GitHub el 29/11/2026: licencia y último cambio.

- **[Evolu](https://www.evolu.dev/)** (MIT, al día): SQLite en el móvil y en el navegador, cifrado de extremo a extremo, «gana el último» por columna y un relé MIT que se puede alojar. Es la más parecida a Cuaderno. Pero exige su propio almacén (rehacer `src/store`, las migraciones y la fusión) y la página no habla de archivos. Tampoco menciona Capacitor ni un relé gratis.
- **Automerge / automerge-repo** (MIT, al día): adaptadores de WebSocket y entre pestañas; el repositorio no menciona cifrado. Su modelo son documentos, no filas con HLC.
- **Yjs** (MIT): el mismo modelo de documentos. Servidores como Hocuspocus leen los datos (sin comprobar).
- **[Jazz](https://jazz.tools/)** (MIT): Jazz 2 está en beta. Admite archivos grandes y lo alojas tú; el plan de pago empieza en 200 $/mes. La página no habla de cifrado de extremo a extremo.
- **ElectricSQL y [PowerSync](https://www.powersync.com/pricing)**: sincronizan desde una base central (Postgres y otras) que lee los datos. **Descartadas** por privacidad. PowerSync tiene capa gratis (50 clientes a la vez, se apaga tras una semana sin uso) y su plan de pago empieza en 49 $/mes.
- **cr-sqlite** (MIT): el último cambio es de agosto de 2026. En el navegador va con su propio SQLite en WebAssembly, no con sql.js. En Android habría que cargarlo dentro de SQLCipher (sin comprobar).
- **Iroh** (Apache-2.0): conexión directa con relé de respaldo. Está en Rust; no he podido confirmar cómo va en el navegador.
- **Nostr** (relés públicos, cifrado NIP-44): los relés no prometen guardar nada. Sin comprobar a fondo.
- **Syncthing** (MPL-2.0): no tiene app oficial de iOS ni versión web.

**Conclusión**: ninguna da un servidor gratis con cifrado y archivos que encaje mejor que el protocolo propio. Adoptar una es rehacer el almacén, con riesgo para los datos.

## 4. La nube de cada familia

- **Google Drive**:
  - `drive.file` es un permiso **no sensible** ([Google](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)). Con permisos no sensibles, la verificación no es obligatoria; solo la ligera «de marca», para enseñar el nombre y el logo ([Google](https://support.google.com/cloud/answer/13463073?hl=en)).
  - En modo prueba, el permiso caduca a los 7 días ([Google](https://developers.google.com/identity/protocols/oauth2)). En producción no caduca así, pero deja de valer a los seis meses sin usarse.
  - El modelo de token para webs sin servidor no da tokens de renovación: hay que pedir uno nuevo con un toque del usuario ([Google](https://developers.google.com/identity/oauth2/web/guides/use-token-model)). Para no llevar el secreto en la web, harían falta ese toque cada vez o un Worker mínimo que haga el canje del token.
  - `drive.file` solo ve lo que ha creado la app con esa cuenta. Por eso hoy el iPhone entra con la cuenta de quien mantiene la app.
- **[Dropbox](https://docs.dropboxapi.com/dropbox-api/docs/developer-resources/developer-guide)**:
  - En desarrollo admite hasta 500 usuarios. A los 50, hay dos semanas para pedir producción o se congelan las altas nuevas.
  - Tiene una carpeta propia para la app y [PKCE con tokens de renovación](https://docs.dropboxapi.com/dropbox-api/docs/oauth), sin secreto.
- **[OneDrive](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview)**: la verificación de editor es gratis. Pide una cuenta verificada del programa de socios de Microsoft, una cuenta de empresa de Entra y un dominio propio. Sin ella, en muchas organizaciones los usuarios no pueden dar permiso. Para cuentas personales, sin comprobar.
- **WebDAV / Nextcloud**: desde el navegador hace falta CORS, que Nextcloud no da de serie; hay que tocar el servidor o instalar WebAppPassword ([incidencias públicas](https://github.com/nextcloud/server/pull/40537)). En Android no hay ese problema.
- **iCloud**: la página de CloudKit JS de Apple no cargó. Sin comprobar. En cualquier caso, no sirve para el Android.

## 5. Autoalojado y «solo copia a mano»

- **Autoalojado**: si el buzón de la opción 1 se publica en código abierto (GPL), una familia o el estudio pueden montar el suyo. Basta con dejar elegir la dirección del buzón en Ajustes. Así lo hace Standard Notes: cifra en el cliente y deja montar tu propio servidor de sincronización. Baby Buddy (BSD) es directamente una web que aloja cada casa.
- **Solo copia a mano**: ya existe y fusiona al restaurar. Vale como último recurso, no como sincronización diaria.

## 6. Qué hacen otras apps (el patrón)

- **Signal o WhatsApp al vincular un dispositivo**: un QR con la clave y un servidor que solo entrega mensajes cifrados. Es el patrón de la opción 1. La página de ayuda de Signal no cargó (403).
- **[Magic Wormhole](https://magic-wormhole.readthedocs.io/en/latest/welcome.html)** (MIT): un código corto de un solo uso, un intercambio de claves con contraseña (SPAKE2), un buzón para el saludo y un relé que solo ve datos cifrados. Sirve para emparejar con un código que se teclea, si el QR no va.
- **Bitwarden Send**: la clave va tras `#` en el enlace y nunca llega al servidor.
- **Obsidian Sync**: servicio propio, cifrado de extremo a extremo y de pago (desde 4 $/mes); los planes varían según la fuente. **Standard Notes**: igual, y además autoalojable.
- **El patrón común**: un servidor tonto que guarda cifrado, la clave solo en los dispositivos, emparejar con un QR o un código, y pagar el servidor con suscripción o donaciones.

## La nube para las copias de seguridad

| Opción | Automática | Qué exige |
|---|---|---|
| **Drive con `drive.file`** (o `drive.appdata`, una carpeta oculta y también no sensible, [Google](https://developers.google.com/workspace/drive/api/guides/appdata)) | Sí, en Android y en la web | Proyecto de Google en producción y verificación de marca; en la web, volver a dar permiso o un canje de token |
| **Carpeta elegida en Android** (`ACTION_OPEN_DOCUMENT_TREE` con permiso permanente, [Android](https://developer.android.com/training/data-storage/shared/documents-files)) | Sí | Nada del estudio. Va con disco local, USB, SD y proveedores que ofrezcan carpetas. Según la prueba del proyecto (en el análisis de Drive, retirado del repo en el 021), Google Drive no las ofrece |
| **Dropbox (carpeta de la app)** | Sí | Producción a partir de 50 usuarios |
| **iCloud o Archivos desde la web del iPhone** | No | Safari no deja elegir una carpeta para escribir sola (MDN: función «no Baseline»; sin comprobar en la tabla). Solo queda compartir la copia a mano y elegir «Guardar en Archivos». Con un Android en casa, ese ya guarda todo |
| **R2 del estudio** | Sí | Unos 8 GB por familia y año con fotos y vídeos (~0,12 $/mes por familia y año acumulado). Solo como extra opcional, pagado con donaciones |

**Mi propuesta**: en Android, la carpeta elegida y, además, Drive o Dropbox. En el iPhone, la copia del Android, y Drive o Dropbox para la familia que solo use iPhone.

## Sin comprobar

- La duración real de los Durable Objects y cómo cobra Cloudflare cada mensaje de WebSocket: el coste de 5.000 familias lleva margen por eso.
- Si R2 exige tarjeta para la capa gratis. Lo dicen guías y el foro de Cloudflare; no lo he visto en una página oficial.
- Si el DPA de Cloudflare se aplica solo a cuentas gratuitas o de autoservicio.
- La sentencia C-413/23 P entera (solo la nota de prensa y análisis de despachos) y si el estudio sería encargado o responsable.
- Si la web instalada en el iPhone puede escanear un QR con la cámara. Un enlace abierto desde la cámara se abre en Safari, que guarda los datos aparte de la web instalada. Alternativa: un código que se teclea, al estilo Wormhole.
- Si Google exige el secreto a los clientes «Aplicación web» aunque se use PKCE. Su documentación lo marca como opcional, pero la app lo ha necesitado.
- OneDrive con cuentas personales, CloudKit JS, la tabla de MDN de `showDirectoryPicker` y la ayuda de Signal: las páginas no cargaron o no traían esos datos.
- Iroh en el navegador, Nostr y Hocuspocus: no he leído su documentación entera.
- Qué pasa si una familia solo usa iPhone: ningún móvil tendría todos los originales y la copia en la nube sería obligatoria.
