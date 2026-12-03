# Permiso adicional (GPL-3.0, sección 7)

Cuaderno es GPL-3.0 ([LICENSE](LICENSE)). La app de Android se enlaza con los servicios de Google Play
(`com.google.android.gms:play-services-auth` y las bibliotecas de las que depende) para conectar la cuenta de Google
de la familia y su carpeta de Drive. Esas bibliotecas no son de código abierto: se usan con la
[Android Software Development Kit License](https://developer.android.com/studio/terms). Para que se pueda
distribuir la app con ellas, quien tiene los derechos de Cuaderno añade este permiso, como deja la sección 7 de la
licencia. El texto que vale es el inglés.

> **Additional permission under GNU GPL version 3 section 7**
>
> If you modify this Program, or any covered work, by linking or combining it with the Google Play services client
> libraries (`com.google.android.gms`, including `play-services-auth` and the libraries it depends on), or a modified
> version of those libraries, containing parts covered by the terms of the Android Software Development Kit License,
> the licensors of this Program grant you additional permission to convey the resulting work.
>
> © 2026 Trastea Labs.

En llano:

- Se puede distribuir la APK con esas bibliotecas de Google aunque no sean libres; el resto de la GPL-3.0 sigue igual.
- Es el texto que propone la Free Software Foundation para enlazar con una biblioteca que no es libre
  ([preguntas frecuentes de la GPL](https://www.gnu.org/licenses/gpl-faq.html#GPLIncompatibleLibs)).
- Quien publique una versión modificada puede quitar este permiso de su copia (sección 7) y, por ejemplo, cambiar la
  conexión con Google por una biblioteca abierta.
- Lo que se aporta al proyecto entra con la misma licencia y este mismo permiso ([CONTRIBUTING.md](CONTRIBUTING.md)).

La versión web no lleva estas bibliotecas: conecta con Google desde el navegador.
