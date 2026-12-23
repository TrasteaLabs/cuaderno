# Licencias de terceros

Cuaderno es GPL-3.0 (ver [LICENSE](LICENSE)). Esto es lo que lleva dentro de otros y con qué licencia. Las versiones exactas están en `package-lock.json` y en `android/app/build.gradle`.

Cada licencia se ha comprobado en su fuente (022). Los textos que hay que acompañar van en el repo: los de las letras en `src/ui/fonts/` y los demás en `licencias/`.

## Librerías de la app (web y Capacitor)

| Nombre | Uso | Licencia | Compatible con GPL-3.0 |
|---|---|---|---|
| React y React DOM | interfaz | MIT | sí |
| Capacitor (core, android, app, filesystem, geolocation, haptics, keyboard, local-notifications, share) | puente entre la web y Android | MIT | sí |
| @capacitor-community/sqlite | base de datos en el móvil | MIT | sí |
| @capacitor-community/file-opener | abrir ficheros con otra app | MIT | sí |
| sql.js (con SQLite) | base de datos en el navegador | MIT (SQLite es de dominio público) | sí |
| exifr | leer la fecha y el lugar de las fotos | MIT | sí |

## Librerías de Android (Gradle)

| Nombre | Uso | Licencia | Compatible con GPL-3.0 |
|---|---|---|---|
| AndroidX (appcompat, coordinatorlayout, core-splashscreen, sqlite, webkit) | base de la app en Android | Apache-2.0 | sí |
| AndroidX Media3 (transformer, effect, common) | recortar y convertir vídeos | Apache-2.0 | sí |
| SQLCipher para Android (Zetetic, edición comunitaria) | base de datos cifrada | BSD-3-Clause, © Zetetic LLC ([texto de la 4.17.0](licencias/sqlcipher-android.LICENSE.txt), de [sqlcipher/sqlcipher-android](https://github.com/sqlcipher/sqlcipher-android)) | sí |
| Google Play Services Auth y Location (esta llega con @capacitor/geolocation) | conectar con la cuenta de Google para Drive y saber el lugar de un recuerdo | [Android Software Development Kit License](https://developer.android.com/studio/terms) (la que declaran sus fichas en el Maven de Google); no es de código abierto | sí, con el [permiso adicional](PERMISO-ADICIONAL.md) de la sección 7 de la GPL-3.0 que da Cuaderno para enlazarlas; la web no las lleva |
| Plugin de Gradle para Android y plugin de Google Services | solo al compilar, no van dentro de la app | Apache-2.0 | sí |
| JUnit | solo en los tests, no va dentro de la app | EPL-1.0 | sí, no se distribuye |

## Letras

| Nombre | Uso | Licencia | Compatible con GPL-3.0 |
|---|---|---|---|
| Google Sans Flex | letra de toda la interfaz | SIL OFL 1.1 (copia en `src/ui/fonts/google-sans-flex.LICENSE.txt`) | sí, como fuente aparte con su licencia |
| Material Symbols Rounded | iconos | Apache-2.0 (copia en `src/ui/fonts/material-symbols-rounded.LICENSE.txt`) | sí |
| DM Serif Display | el nombre y los títulos de las guías | SIL OFL 1.1 (copia en `src/ui/fonts/dm-serif-display.LICENSE.txt`) | sí, como fuente aparte con su licencia |
| Newsreader | cartas y frases | SIL OFL 1.1 (copia en `src/ui/fonts/newsreader.LICENSE.txt`) | sí, como fuente aparte con su licencia |
| Caveat | álbumes y notas pegadas | SIL OFL 1.1 (copia en `src/ui/fonts/caveat.LICENSE.txt`) | sí, como fuente aparte con su licencia |

Las fuentes con licencia OFL se distribuyen con su propia licencia y no se venden por separado. No se usan sus nombres reservados para una versión modificada. DM Serif Display, Newsreader y Caveat llegan de los paquetes de Fontsource (`@fontsource/…`, que copian las de Google Fonts sin cambiarlas); cada fichero de letra lleva dentro su aviso de derechos y su licencia.

## Contenido y dibujos

| Nombre | Uso | Licencia | Compatible con GPL-3.0 |
|---|---|---|---|
| Curvas de crecimiento de la OMS | percentiles de peso, talla y perímetro craneal | las tablas LMS de los Patrones de Crecimiento Infantil de la OMS (2006), que la propia OMS publica con licencia GPL-3 en su paquete [anthro](https://github.com/WorldHealthOrganization/anthro) (`data-raw/growthstandards`); se contrastaron con sus ficheros oficiales (`docs/investigacion/who-crecimiento.md`) | sí, GPL-3; se cita a la OMS como fuente |
| Calendarios de vacunas, guías y ayudas | contenido de `src/content/`, resumido con su fuente y fecha de revisión | texto propio que cita a AEP, Ministerio de Sanidad, OMS, AESAN, AASM y CDC | sí, el texto es del proyecto; las fuentes se citan, no se copian |
| Dibujos del cuaderno de prueba (`src/app/demo/art/`) | fotos de ejemplo de la demo | dibujados para el proyecto en su propio código (SVG escritos a mano, sin imágenes de nadie más), GPL-3.0 | sí |
| Icono de la app (`public/`) | icono | del proyecto; no entra en la licencia (ver [README](README.md)) | no aplica |

## Skills de desarrollo

Las skills copiadas de fuera para trabajar en el repo (`.claude/skills/`) llevan su licencia en su propia carpeta. No van dentro de la app.
