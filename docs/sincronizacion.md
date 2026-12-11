# Sincronización con Google Drive

Esta guía es para quien compile Cuaderno por su cuenta y quiera que dos móviles compartan el mismo cuaderno. Si solo usáis la app ya instalada, no hace falta nada de esto.

Cuaderno no tiene servidor propio. Cada versión que compiláis necesita un proyecto de Google vuestro, y aquí se cuenta cómo crearlo, dónde poner su identificador y qué hacer cuando algo falla.

## Cómo funciona, en corto

- Los móviles se ponen al día a través de una carpeta **Cuaderno** en el Google Drive de la familia. Todos usan la misma cuenta de Google.
- Todo lo que entra en la carpeta va cifrado con la frase de paso de la familia, así que Google solo ve archivos ilegibles.
- La carpeta tiene tres partes, `Cuaderno/` (con `cuaderno.json`), `Cuaderno/cambios/` y `Cuaderno/archivos/`.
- Con la APK de Android, el móvil guarda todo, también las fotos. Con la versión web, guarda las miniaturas y trae cada foto al abrirla.
- Se sincroniza al abrir la app, al volver a ella y unos segundos después de apuntar algo. Si algo falla por la red, se reintenta solo, cada vez con más espera, y en cuanto vuelve la conexión (D112). Primero sube lo apuntado y después los originales de fotos y vídeos, así que el otro móvil puede ver antes la miniatura. En Android, con la sincronización conectada, además se mira la carpeta cada 15 minutos aunque la app esté cerrada (D110): baja los registros nuevos y repinta el widget; las fotos las trae la app al abrirse.
- La app pide a Google un único permiso, `drive.file`, que solo le deja ver los archivos que ella misma ha creado. No ve el resto de vuestro Drive.

## Sin identificador, la app funciona igual

Si compiláis la web sin identificador de Google, todo funciona menos la sincronización, que dice «Esta versión no tiene configurado Google Drive». Se puede usar un solo móvil sin más. Lo mismo pasa en Android si la clave de firma de la APK no está registrada en un cliente de Google (ver el paso 5).

## 1. Crear el proyecto de Google

Se hace una vez, con la cuenta de Google que vaya a ser la dueña del proyecto, en [console.cloud.google.com](https://console.cloud.google.com).

1. **Crear el proyecto.** En el selector de proyectos, «Proyecto nuevo», con el nombre `Cuaderno`.
2. **Activar la API de Drive.** «APIs y servicios», «Biblioteca», buscad «Google Drive API» y «Habilitar».
3. **Pantalla de consentimiento** («Google Auth Platform»).
   - Tipo de usuarios, **Externos**.
   - Nombre de la app, `Cuaderno`, y un correo de asistencia y de contacto.
   - En «Acceso a datos», añadid solo `https://www.googleapis.com/auth/drive.file`. No es un permiso sensible ni restringido, así que Google no pide verificación del permiso ni auditoría.
   - En «Información de la marca», la página principal, la de privacidad y un dominio autorizado, que Google exige para publicar. El texto de privacidad que lleva la app está en [public/privacidad.html](../public/privacidad.html).
   - En «Público», **«Publicar la app»**, para que pase a «En producción». Si se queda «En prueba», el permiso caduca a los 7 días y habrá que volver a conectar cada semana.
   - Al conectar, Google puede avisar de que la app no está verificada. Es normal en una app propia, y se sigue con «Configuración avanzada» y «Ir a Cuaderno».

## 2. El cliente web

En Google Cloud, «Clientes», «Crear cliente», tipo **Aplicación web**.

- **Orígenes de JavaScript autorizados.** La dirección donde se sirve la web, sin barra final, por ejemplo `https://tu-dominio.example`.
- **URI de redireccionamiento autorizados.** La misma dirección con su ruta exacta y la barra final, por ejemplo `https://tu-dominio.example/`. La app vuelve a `origin + pathname`, así que si la servís desde una subcarpeta, la subcarpeta entra en la dirección.
- Para probar en el ordenador con `npm run build:web` y su vista previa, añadid también `http://localhost:4174/` en las dos listas.

Al crearlo, Google da un **ID de cliente** con esta forma.

```
TU-ID.apps.googleusercontent.com
```

Es público, no protege nada por sí solo, y la web no necesita ningún otro dato.

## 3. Dónde poner el identificador

En la raíz del repositorio hay un ejemplo vacío, `google.env.ejemplo`. Se copia como `.env.web.local`, que está fuera de git, y se rellena.

```
VITE_GOOGLE_WEB_CLIENT_ID=TU-ID.apps.googleusercontent.com
```

`npm run build:web` compila con `--mode web`, así que Vite lee ese archivo y mete el identificador en la web compilada. Hay que recompilar cada vez que cambie.

Opcionalmente, `VITE_DRIVE_FOLDER=Cuaderno-pruebas` en ese mismo archivo hace que la app use otra carpeta, para probar con una cuenta real sin tocar la de siempre.

## 4. Cómo funciona el permiso en la web

La web no guarda ninguna clave de la cuenta ni ningún token de renovación. Usa el flujo implícito de OAuth de Google, por redirección, con `response_type=token` y el permiso `drive.file`.

- Al conectar, la app lleva a Google, que pide permiso y devuelve a la app con un permiso corto, de una hora, en el fragmento de la dirección. La app lo recoge y limpia la dirección.
- Al abrir la app o al volver a ella, si al permiso le quedan menos de 10 minutos o ha caducado, la app pide otro sin preguntar (`prompt=none`), cuando la página está quieta y no en medio de un formulario. Como mucho lo intenta una vez cada 10 minutos (D112).
- Si Google no lo da, porque la sesión de Google está cerrada o el permiso se ha retirado, la app dice «Hay que volver a conectar con Google» y enseña el botón «Volver a conectar». Mientras tanto se sigue apuntando con normalidad y lo pendiente sube al reconectar.
- Un token de renovación que dejara una versión anterior se olvida solo.

## 5. El cliente Android

La APK no lleva ningún identificador. Usa el servicio de autorización del sistema (el plugin `GoogleAuth`, en `src/sync/auth.ts`), y Google reconoce la app por el nombre del paquete y la huella SHA-1 de la clave con la que está firmada.

En Google Cloud, «Clientes», «Crear cliente», tipo **Android**.

- **Nombre del paquete.** El `applicationId` de vuestra compilación.
- **Huella SHA-1.** La del certificado con el que firmáis la APK. Se saca con

```bash
keytool -list -v -keystore <ruta a vuestra clave de firma>
```

  y se copia la línea «SHA1». Si firmáis con claves distintas para pruebas y para entrega, cada una necesita su propio cliente.

No hay nada que copiar de este cliente a la app. Si el paquete y la huella no están registrados, la app dice «Esta versión no tiene configurado Google Drive».

Cambiar la clave de firma cambia la huella, y con ella deja de valer el cliente registrado. Guardad la clave con copia de seguridad, porque sin ella tampoco se pueden instalar actualizaciones encima de la APK anterior.

## 6. Publicar la web

Cuaderno no impone dónde servir la web, vale cualquier alojamiento de archivos estáticos con HTTPS. Compilad con `npm run build:web` y subid `dist-web/`. Lo único que importa es que la dirección final coincida exactamente con la del cliente web del paso 2.

Lo que se publica es solo el código de la app, el mismo de la APK, sin ningún dato. Si vuestro alojamiento permite política de seguridad, la web solo necesita hablar con Google (para la autorización y para Drive).

## 7. Añadir el segundo móvil

Con el primer móvil ya conectado, en el otro.

1. Abrid Cuaderno y tocad «¿Ya tenéis su cuaderno en otro móvil? Traerlo de Drive».
2. Poned la frase de paso de la familia. La tenéis en el primer móvil, en Ajustes › Copia de seguridad.
3. Entrad con la misma cuenta de Google que en el primero.

La primera vez sube o baja todo lo que haya. Con muchas fotos tarda un rato, mejor con wifi y con la app abierta. Si el otro móvil usa la versión web desde Safari, además, hay que añadirla a la pantalla de inicio desde Safari y abrirla desde el icono, porque Safari y el icono guardan los datos por separado.

## Si algo va mal

Los fallos salen en Ajustes › Sincronización, cada uno con su salida. En ninguno se borra nada del móvil por un fallo de la nube, y un móvil que ya sincronizaba no crea una carpeta nueva por su cuenta.

| Qué dice | Qué ha pasado | Qué hacer |
|---|---|---|
| Hay que volver a conectar con Google | El permiso corto ha caducado y Google no ha dado otro, o se ha retirado desde la cuenta de Google, o han pasado meses sin usar la app | «Volver a conectar». No se pierde nada |
| La cuenta no ve la carpeta | Se ha entrado con otra cuenta, o la carpeta se ha borrado | «Conectar con otra cuenta» o «Crear la carpeta de nuevo» (en un solo móvil: el otro ve la carpeta nueva y vuelve a subir lo suyo solo). Un móvil recién instalado nunca crea la carpeta: dice que no la ve y deja volver atrás |
| La carpeta está en la papelera de Drive | Alguien la ha mandado a la papelera | Sacarla de la papelera en Drive y «Intentar de nuevo» |
| Drive está lleno | No cabe más | Liberar sitio en Drive y «Intentar de nuevo». No se reintenta sola (D112) |
| Sin conexión | No hay red | Nada, se sincroniza cuando vuelva |
| La frase de paso no es la de la carpeta | Los móviles tienen frases distintas | Poner la misma en los dos, en Ajustes › Copia de seguridad |

- Un móvil nuevo o borrado se conecta y trae todo de la carpeta.
- La carpeta Cuaderno de Drive no se toca a mano. Sus archivos están cifrados y su orden importa. Si se borra por error, está 30 días en la papelera de Drive.
- La cuenta gratuita de Google tiene 15 GB, compartidos con Gmail y Google Fotos. Con fotos y vídeos, el cuaderno puede ocupar varios GB al año (ver [analisis-drive.md](analisis-drive.md)).

## Probar sin Google (desarrollo)

Con `npm run dev` la app usa un Google y un Drive falsos, así que no hace falta ningún proyecto ni cuenta. La carpeta falsa es `.fakedrive/`.

Se maneja con direcciones del servidor de desarrollo, abiertas en el navegador.

- `/__fakegoogle/config?ttl=60` cambia la duración del permiso, en segundos.
- `/__fakegoogle/config?caducar=1` lo caduca ahora mismo.
- `/__fakegoogle/config?session=cerrada` hace que falle la renovación sin preguntar, como si la sesión de Google estuviera cerrada.
- `/__fakegoogle/config?mode=lleno`, `red`, `papelera`, `otra-cuenta` o `revocado` simula cada fallo de la tabla de arriba. `mode=` sin valor lo quita.

Con una cuenta real, lo último que se prueba es `npm run build:web` con `VITE_DRIVE_FOLDER=Cuaderno-pruebas`, sirviendo la web en `http://localhost:4174/`.
