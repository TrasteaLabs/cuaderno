---
name: pruebas-en-movil
description: Cómo probar Cuaderno en el móvil de pruebas por depuración inalámbrica (D81). Úsala cuando haya que comprobar algo en Android que el emulador no ve (SQLite, archivos, cámara, widget, notificaciones, modo sin pantalla, PDF, rendimiento), con recarga en vivo desde Vite y control del WebView por CDP. Las pruebas en el móvil de un paquete van en la misma sesión del paquete, antes de la revisión.
---

# Probar en el móvil de pruebas

Lo que el emulador no ve se prueba en un móvil de verdad (el de quien mantiene la app, un OPPO con ColorOS; detalles en `CLAUDE.local.md`), por depuración inalámbrica. Una pasada corta, al final del encargo.

## Lo primero: en ese móvil está el cuaderno real de la familia

Hay dos apps y conviven, cada una con sus datos:

| App | Identificador | Nombre en el lanzador | Qué es |
|---|---|---|---|
| La de la familia | `com.trastealabs.cuaderno` | Cuaderno | APK firmada, con los datos reales y la sincronización por Drive |
| La de antes | `com.alvaro.cuaderno` | Cuaderno | La de la familia hasta la mudanza (022), con los datos reales: igual de intocable |
| La de desarrollo | `com.trastealabs.cuaderno.dev` | Cuaderno dev | APK de depuración, con datos de prueba y la nube falsa de `npm run dev` |

Reglas, sin excepción:
- **Nunca** `adb uninstall` de las dos de la familia, `pm clear` ni nada que borre sus datos. Si algo pide desinstalarlas, se para y se pregunta.
- Todo lo de desarrollo (CDP, `__seed`, `__services`, la nube falsa) va **solo** contra `com.trastealabs.cuaderno.dev`.
- **Nunca `am force-stop`, `am start` ni `monkey` con el identificador de la familia a secas**: el nombre del paquete lleva siempre `.dev`. En el 007 una sesión cerró por error la app de la familia (sin consecuencias; decidido por la coordinación, retro del 007).
- **Antes de empezar una prueba o una batería**, `adb shell dumpsys window | grep isKeyguardShowing`: si da `true` (el móvil se bloquea con PIN cuando acaba el bucle que lo mantiene despierto), se le pide a quien mantiene la app que lo desbloquee y no se teclea el PIN. En el 007 la batería H12 se quedó parada por eso.
- A la app de la familia no se le instala nada a mano: se actualiza desde Ajustes › Actualizaciones (ver «Publicar» abajo).
- Capturas: solo de Cuaderno dev, reducidas (unos 450 px de ancho) y mirándolas antes de guardarlas, por si se cuela una notificación con mensajes personales. Del cuaderno real no se guardan capturas en el repo.

## Conectar (depuración inalámbrica)

1. La primera vez, quien mantiene la app empareja el móvil: Ajustes › Opciones de desarrollador › Depuración inalámbrica › «Vincular con código», y `adb pair <ip>:<puerto> <código>`. Es una acción suya: pídesela.
2. Antes de la primera prueba de cada sesión, sin esperar a que se pida, en segundo plano:
   ```bash
   sh scripts/adb-keepalive.sh
   ```
   Le hace ping cada 30 s y lo reconecta por mDNS si ColorOS lo corta en reposo.
3. `adb devices` tiene que dar una línea `adb-…._adb-tls-connect._tcp` con `device`. Si hay otro aparato conectado (una tele), todos los comandos van con `adb -s <serie>`: `installDebug` instala en todo lo conectado.
4. En Git Bash, `adb shell … /sdcard/…` necesita `MSYS_NO_PATHCONV=1`.

Si la conexión se corta a mitad de una pasada larga, mejor cable USB para esa pasada.

## Recarga en vivo desde Vite (Cuaderno dev)

```bash
CAP_DEV_SERVER=1 npx cap sync android
(cd android && ./gradlew assembleDebug -q)
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:5174 tcp:5174
```

Con `npm run dev` en marcha, Cuaderno dev carga desde el ordenador. `CAP_DEV_SERVER` nunca se usa en la APK que se publica.

## Controlar el WebView por CDP

```bash
adb shell pidof com.trastealabs.cuaderno.dev
adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>
node scripts/cdp.mjs "location.hash"
node scripts/cdp.mjs "__nav.push('/sueno-hoy')"
node scripts/cdp.mjs "await __seed(90)"
```

`scripts/cdp.mjs` evalúa JS en el WebView y devuelve el resultado. Para medir rendimiento, `chrome://inspect` en Edge o Chrome del ordenador y el panel Performance; lo que se mide en el móvil es lo que cuenta.

Arranque en frío: ColorOS a menudo retiene la app tras `adb shell am force-stop com.trastealabs.cuaderno.dev`; repetir tras Inicio hasta que `pidof` no dé nada.

## Medir y capturar (encargo 001): la compilación `perf`, `__demo`, capturas y fotogramas

**La compilación `perf`** es «Cuaderno dev» (`com.trastealabs.cuaderno.dev`, sus recursos y su nombre) compilada como la de la familia: release, no depurable, firmada con la clave de depuración, con las herramientas de prueba (`VITE_DEV_TOOLS=1`) y su WebView abierto a CDP. Se instala **encima de Cuaderno dev**, nunca de la de la familia:

```bash
npm run build:perf
npx cap sync android
(cd android && ./gradlew assemblePerf -q)
adb install -r android/app/build/outputs/apk/perf/app-perf.apk
```

Sin `npm run dev` ni `adb reverse`: lleva la web dentro. Arranca en el cuaderno real de Cuaderno dev (vacío); los scripts lo pasan solos al de prueba, que se llena con 15 meses de datos inventados.

**`window.__demo`** (en desarrollo y en `perf`): `scene('atardecer')`, `theme('dark')`, `transparency(false)` (todo opaco), `motion(true)` (menos animaciones), `text(2)` (letra al 200 %), `state('cargando' | 'error' | 'sin-conexion' | null)`, `empty(true)` (cuaderno recién creado), `sleep('dormida')`, `screens()` y `await open('15')` (por su número en `docs/pantallas.md`; las hojas que están dentro de otra pantalla se abren a mano). Lo que escribe, solo en el cuaderno de prueba.

**Capturas y hoja de contactos**: las sueltas van a `entregas/capturas/` (fuera de git); al repo solo la hoja, mirándola antes.

```bash
node scripts/capturas.mjs --tema claro --salida entregas/capturas/p2 --solo 1,4,15,63
node scripts/capturas.mjs --tema oscuro --salida entregas/capturas/p2 --solo 1,4,15,63
python -I scripts/hoja.py entregas/capturas/p2 entregas/capturas/p2.png
```

`hoja.py` recorta la barra de estado (la altura la mide `capturas.mjs`; como poco, el 4 % de arriba).

**Fotogramas** (H8), con `perf` y el cuaderno de prueba: `node scripts/fotogramas.mjs Hoy` (también `Diario`, `Recuerdos`, un número de `pantallas.md` o una ruta). Desplaza cuatro veces abajo y cuatro arriba, tres pasadas, y escribe «Hoy · 1.240 fotogramas · 4,8 % lentos». Lento: más de 1,5 veces la mediana. La línea base de H8 es la del móvil de pruebas.

Con más de un aparato conectado, `--serie <serie>` o `ANDROID_SERIAL=<serie>`.

## Lo nativo

- **Widget y notificación del sueño**: el widget «Sueño (dev)» es el de Cuaderno dev. Tocar con la app delante, detrás y cerrada; ver que la cola llega al cuaderno (`__services.store.list({types:['sleep'], limit: 3})`).
- **Modo sin pantalla (D67)**: cerrar la app del todo, tocar el widget y mirar `adb logcat -s CuadernoSync` y la nube falsa (`.fakedrive/cambios/` con un paquete `<móvil>w-`). Con el móvil en reposo, ColorOS retrasa el trabajo: lo que dependa de horas en reposo se mide con el registro de la propia app, no desde el PC.
- **Avisos**: una medicación con la primera toma a dos minutos; el móvil en reposo; «Dada» desde la notificación con la app cerrada.
- **Cámara y fotos**: la foto del día y la del mes, con la cámara real; HEIC y vídeo 4K salen de la galería del móvil (solo fotos de prueba en Cuaderno dev).
- **Sincronización** con la nube falsa de `npm run dev` (`/__fakedrive`): el móvil y el navegador se ven en 5–10 s.
- **Bloqueo de pantalla**: los botones del widget y de la notificación desde el bloqueo se prueban aquí, en el móvil.

## Publicar: nada a mano

Las versiones publicadas llegan a la app de la familia por Ajustes › Actualizaciones (D107, skill `publicar`): aquí no se instala nada encima de ella. Para probar el actualizador, «Cuaderno dev» con el GitHub de mentira de `npm run dev` (`/__fakegithub`, `vite.config.ts`): cada `cuaderno-<versión>.apk` de `.fakegithub/` es una beta.

## Lo que no se puede probar aquí

La web en Safari del iPhone: lo prueba la familia y se anota en `ESTADO.md` (pendiente del usuario).
