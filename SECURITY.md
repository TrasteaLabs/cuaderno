# Seguridad

## Cómo avisar de un fallo

Si encuentras un fallo de seguridad, no lo publiques en un issue. Avísanos en privado con los avisos de seguridad de GitHub: en el repositorio, pestaña **Security** › **Report a vulnerability**. Si no tienes cuenta de GitHub, escribe a hola@trastealabs.com.

Cuenta qué has visto, cómo repetirlo y en qué versión (Ajustes › Acerca de). No incluyas claves de proveedores de inteligencia artificial, frases de paso, copias de seguridad ni datos de ningún bebé.

## Qué versión se cuida

Solo la última versión publicada en las [Releases](https://github.com/TrasteaLabs/cuaderno/releases).

## Qué comprueba el actualizador

Antes de instalar una versión nueva, la app comprueba:

- que el SHA-256 del fichero bajado coincide con el que da GitHub;
- que el paquete es el de Cuaderno y la versión es mayor que la instalada;
- que está firmado con el mismo certificado que la app instalada y con el de `firma.sha256`.

Si algo no cuadra, borra el fichero y no instala nada.

## Qué datos se cifran

Lo que va a Google Drive y las copias de seguridad se cifran en el móvil con una frase de paso que solo conocen quienes usan el cuaderno. Si se pierde la frase, no hay forma de recuperar esos datos.
