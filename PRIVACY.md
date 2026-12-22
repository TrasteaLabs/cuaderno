# Privacidad de Cuaderno

Última actualización: 22 de diciembre de 2026.

Cuaderno es una app para guardar el día a día, la salud y los recuerdos de vuestro bebé. La hace Trastea Labs, sin anuncios ni nada que pagar.

**Trastea Labs no recoge nada.** Cuaderno no tiene cuentas, ni analíticas, ni anuncios, ni rastreo. El estudio no tiene ningún servidor al que la app envíe datos vuestros.

## Qué se guarda y dónde

Todo lo que apuntáis (registros, medidas, fotos, documentos, recuerdos y ajustes) se guarda en vuestro móvil, en una base de datos del propio móvil (en la versión web, en el almacenamiento de ese navegador). Android no hace copia de la app en la nube por su cuenta. La copia la decidís vosotros.

## Qué sale del móvil, cuándo y a dónde

- **Sincronización con Google Drive (opcional):** si la conectáis, la app usa una carpeta propia, «Cuaderno», en vuestro Google Drive para que los móviles de la familia estén al día. Los dos móviles usan la misma cuenta de Google. En la carpeta hay tres cosas, siempre cifradas: lo que apuntáis, las fotos y los documentos, y una ficha pequeña que sirve para comprobar la frase de paso. El cifrado (AES-256-GCM) se hace en el móvil con una frase de paso que solo sabéis vosotros: ni Google ni nadie más puede leerlo. Los nombres de los archivos no dicen nada de su contenido. Google ve que existe esa carpeta y su tamaño, como con cualquier otro archivo cifrado.
- **Copia de seguridad (cuando la hacéis):** un archivo cifrado que guardáis donde queráis. Restaurarla fusiona, nunca reemplaza lo que ya hay.
- **Asistente de inteligencia artificial (apagado hasta que lo activáis):** la app no lo usa ni se conecta a ningún proveedor mientras no lo encendáis en Ajustes › Asistente con vuestra propia clave de Claude (Anthropic), ChatGPT (OpenAI) o Gemini (Google). La app os avisa de qué sale y a quién antes de encenderlo, y se puede apagar cuando queráis. Cada consulta envía a ese proveedor solo lo que esa pregunta necesita para responderse, y la pregunta tal como la escribís. Nunca salen las fotos ni los números de la ficha (tarjeta sanitaria, DNI, Seguridad Social, póliza). El trato que el proveedor da a esos datos depende de sus condiciones, que son cosa vuestra con él. La conversación no se guarda.
- **Versiones nuevas (encendido por defecto, solo en Android):** una vez al día, al abrir la app, pide a la API pública de GitHub la lista de versiones. No envía nada del cuaderno. GitHub ve la dirección IP de la conexión, como cualquier web, y que se pide ese listado. Se apaga en Ajustes › Actualizaciones. También hay conexión con GitHub cuando vosotros pedís instalar una versión y se baja el fichero. La versión web se actualiza sola desde su propia dirección.
- **Compartir el resumen para el pediatra:** solo si pulsáis «Compartir». Sale como texto, sin cifrar, a la aplicación que elijáis. La app os avisa antes.

El dictado por voz y la lectura en voz alta usan el reconocimiento y el motor de voz del propio móvil, sin que la app se conecte a ningún servidor. El nombre de un lugar, si guardáis dónde ocurre un recuerdo, lo resuelve el servicio de direcciones de Android. La app no abre ninguna conexión por su cuenta para eso, pero según el móvil el sistema puede consultar a su proveedor.

Fuera de lo anterior, la app no se conecta a nada.

## El permiso de Google

- Con el permiso `drive.file`, la app solo puede ver y cambiar los archivos que crea ella. Nunca ve el resto del Drive.
- En Android, el permiso lo gestiona el sistema, con los servicios de Google del móvil.
- En la versión web, el permiso dura una hora y se guarda solo en ese navegador. La app no guarda ninguna clave de larga duración ni usa ningún secreto. Al abrir la web, si el permiso ha caducado, la app pide otro a Google sin preguntaros, siempre que la sesión de Google del navegador siga abierta. Si no, os pide volver a conectar.
- La app no comparte estos datos con nadie y no los usa para ningún otro fin. El uso que hace Cuaderno de la información recibida de las API de Google cumple la [Política de datos de usuario de los servicios de API de Google](https://developers.google.com/terms/api-services-user-data-policy), incluidos los requisitos de uso limitado.
- Se puede retirar en cualquier momento desde la cuenta de Google: myaccount.google.com/permissions. Desde ese momento la app deja de sincronizar y os pide volver a conectar, pero no borra nada de vuestro móvil. Si borráis la carpeta «Cuaderno» de Google Drive, lo que hay en el móvil sigue igual.

## Permisos de Android

- **Internet:** la sincronización con Drive, el asistente si lo activáis y la búsqueda de versiones nuevas.
- **Cámara:** la foto del mes y las fotos de los recuerdos.
- **Micrófono:** grabar su voz en los recuerdos y dictar al asistente.
- **Ubicación aproximada y precisa:** guardar dónde se hizo un recuerdo. «Guardar dónde se hacen los recuerdos» viene encendido y se apaga en Ajustes › Este móvil. Con él, un recuerdo se guarda con la ubicación de sus fotos o, si es de hoy o de ayer, con la del móvil. El botón «Usar dónde estoy ahora» la toma aunque esté apagado. Android pide el permiso la primera vez. En la copia y en la sincronización va siempre cifrada. Para ponerle nombre al lugar se usa el servicio de direcciones de Android, como se cuenta arriba.
- **Alarmas exactas (`USE_EXACT_ALARM`):** que el aviso de cada toma de una medicina llegue a su hora.
- **Recibir el aviso de arranque del móvil:** volver a dibujar el widget y la notificación del sueño tras reiniciar.
- **Vibración:** un toque corto al apuntar desde el widget o la notificación.
- **Instalar paquetes:** instalar la versión nueva de Cuaderno cuando vosotros lo pedís. Android pide además permitir «instalar apps desconocidas» para Cuaderno.

## Cómo borrarlo

Ajustes de Android › Aplicaciones › Cuaderno › Almacenamiento › Borrar datos, o desinstalar la app. En la versión web, borrar los datos de esa dirección en el navegador. Si habéis conectado Drive, borrad también la carpeta «Cuaderno» de vuestro Google Drive y quitad el acceso en myaccount.google.com/permissions. De lo que hayáis mandado a un proveedor de inteligencia artificial, solo puede borrar ese proveedor.

## Contacto

Preguntas o dudas sobre privacidad: escribid a [hola@trastealabs.com](mailto:hola@trastealabs.com) o contadlo [en GitHub](https://github.com/TrasteaLabs/cuaderno/issues). Para un fallo de seguridad, mirad [SECURITY.md](https://github.com/TrasteaLabs/cuaderno/blob/main/SECURITY.md).
