# Cuaderno

Cuaderno es el cuaderno de un bebé para Android, de Trastea Labs. Es de código abierto, no tiene cuentas ni anuncios y no recoge ningún dato.

Empezó porque ningún cuaderno de bebé me terminaba de encajar. Unos servían para guardar fotos, otros para apuntar tomas, y casi ninguno guardaba los papeles ni se acordaba de la vacuna que tocaba. Así que hice el mío, con el expediente, el seguimiento y los recuerdos en el mismo sitio. De momento está pensado para familias de España, con el calendario de vacunas y las ayudas de cada comunidad.

## Qué hace

- **Expediente:** los datos que se piden de pie en un mostrador (tarjeta sanitaria, DNI, seguro, pediatra, alergias) y los papeles y trámites, cada uno con su estado y su plazo.
- **Seguimiento:** sueño (con cronómetro y un widget), alimentos que ha probado y cómo los toleró, peso y talla sobre las curvas de la OMS, y vacunas con el calendario de cada comunidad autónoma.
- **Visitas y medicinas:** la revisión o la consulta con sus medidas, vacunas y notas, y las medicinas con su pauta y el aviso de cada toma.
- **Recuerdos:** la foto de cada mes, hitos, primeras palabras, cartas para cuando sea mayor y álbumes que se exportan a PDF.
- **Para el pediatra:** un resumen de lo apuntado desde la última revisión, para enseñarlo o compartirlo.
- **Asistente (opcional):** si pegas tu propia clave de un proveedor de inteligencia artificial, puedes preguntarle al cuaderno con tus palabras y apuntar contándoselo. Viene apagado.

## Qué no hace

- **No valora ni diagnostica.** Compara con referencias publicadas (AEP, Ministerio de Sanidad, OMS y otras) y dice de dónde sale cada cosa. Cada guía lleva su fuente y la fecha en que se revisó. Lo que no se ha podido verificar no entra.
- **No es una app médica.** Ante una duda de salud, el pediatra.
- **No tiene cuentas, anuncios, analítica ni servidores propios.** Nada sale del móvil sin que lo pidas, y lo que sale va cifrado.
- **No es para otro país.** De momento, solo España.

## Capturas

Capturas de la demo, con datos inventados.

<img width="270" src="docs/capturas/hoy.png" alt="Hoy">
<img width="270" src="docs/capturas/sueno.png" alt="Sueño">
<img width="270" src="docs/capturas/vacunas.png" alt="Vacunas">
<img width="270" src="docs/capturas/recuerdos.png" alt="Recuerdos">

## Instalarla

1. Entra en las [Releases](https://github.com/TrasteaLabs/cuaderno/releases) y baja el fichero `.apk` de la última versión estable.
2. Ábrelo en el móvil. La primera vez, Android te pedirá permitir instalar apps desde el navegador o el gestor de ficheros que uses.
3. Si Google Play Protect dice «Aplicación bloqueada para proteger tu dispositivo» porque no conoce a este desarrollador, toca **Más detalles › Instalar de todas formas**. Pasa con las apps que no vienen de Play Store y puede volver a salir en cada actualización. Si prefieres comprobar antes qué instalas, el código está aquí y cada versión trae su SHA-256 en Releases.
4. Necesitas Android 8 o superior.

Después no hace falta volver a GitHub. En Ajustes › Actualizaciones la app mira una vez al día si hay una versión nueva y la instala cuando tú se lo pides. Ahí mismo puedes pedir también las betas, que salen antes y pueden traer fallos, o apagar la búsqueda.

## Privacidad, en corto

Todo lo que apuntáis se guarda en el móvil. Lo único que sale es lo que vosotros decidís: la sincronización opcional por una carpeta vuestra de Google Drive, la copia de seguridad que guardéis y, si activáis el asistente, lo que cada pregunta necesita para responderse. Todo va cifrado, menos lo que mandáis a vuestro proveedor de inteligencia artificial y lo que compartáis como texto. La app mira en GitHub si hay versión nueva sin enviar nada del cuaderno. Los detalles están en [PRIVACY.md](PRIVACY.md).

## Compilarla

Necesitas Node 24, JDK 21 y el SDK de Android.

```
npm ci
npm run check
npm run dev
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

`npm run check` pasa el tipado, el lint y los tests. `npm run dev` arranca la web en el puerto 5174, con la base de datos en el navegador. `assembleDebug` compila «Cuaderno dev», que se instala al lado de la app normal sin tocar sus datos. La versión de release necesita una clave de firma propia, que se pasa a Gradle con las propiedades `CUADERNO_STORE_FILE`, `CUADERNO_STORE_PASSWORD`, `CUADERNO_KEY_ALIAS` y `CUADERNO_KEY_PASSWORD`.

Para colaborar, mira [CONTRIBUTING.md](CONTRIBUTING.md). Para avisar de un fallo de seguridad, [SECURITY.md](SECURITY.md). Las licencias de lo que lleva dentro, en [TERCEROS.md](TERCEROS.md).

## Contacto

Fallos e ideas, en los [issues](https://github.com/TrasteaLabs/cuaderno/issues). Para lo demás, hola@trastealabs.com.

## Cómo se hace

Cuaderno se hace con ayuda de inteligencia artificial. El código lo escriben modelos, sobre todo Claude Code, y el trabajo se organiza con Becario, un plugin de Claude Code. La investigación de cada guía, el diseño y qué enseña cada pantalla los decide una persona.

## Licencia

GPL-3.0 (ver [LICENSE](LICENSE)), con un [permiso adicional](PERMISO-ADICIONAL.md) para enlazar con los servicios de Google Play, que conectan la cuenta de Google en Android. © 2026 Trastea Labs.

El nombre «Cuaderno», el nombre «Trastea Labs» y el icono no entran en la licencia. Quien publique una copia modificada debe hacerlo con otro nombre y otro icono.
