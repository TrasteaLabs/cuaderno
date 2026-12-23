---
paths:
  - "android/**"
  - "capacitor.config.ts"
  - "src/native/**"
---

# Android nativo: reglas al tocar el proyecto de Capacitor, los plugins Java o los puentes

- Los plugins propios viven en `android/app/src/main/java/com/trastealabs/cuaderno/` (Print, Archive, Media, Place, GoogleAuth, AppFiles, SleepWidget con su Provider y su Receiver, SleepSyncJob, HeadlessBridge, Voice con su VoiceErrors, Screen, Updater con su ApkCheck y su UpdateInstallReceiver; el PDF usa además `android/print/PdfExporter.java`) y sus puentes en `src/native/`. Un plugin nuevo necesita su puente, su alternativa en la web (o un «no disponible» explícito) y una prueba en el móvil de pruebas con Cuaderno dev.
- **La firma**: `~/.cuaderno/cuaderno-release.jks` y `~/.gradle/gradle.properties` (`CUADERNO_*`). Nunca se leen, se copian al repositorio ni se escriben en un archivo del proyecto (el hook `guard-sagrado` lo bloquea). Si se pierde la clave, no se pueden instalar actualizaciones encima.
- **Permisos**: solo los que usa la app (hoy: cámara, micrófono, ubicación, alarmas exactas y arranque para los avisos, vibración, internet para Drive y el actualizador, e instalar paquetes para el actualizador, D107). Añadir uno es una decisión que va a DECISIONES.
- `allowBackup=false` se queda: la información médica no va a la nube de Google sin que la familia lo decida.
- **Capacitor 8 y Android 16** (`targetSdkVersion 36`): `SystemBars` con `insetsHandling: 'css'`; el botón atrás pasa por el evento `backButton` de `@capacitor/app`, nunca por `onBackPressed` (con `targetSdk 36` no se llama). Edge-to-edge no tiene opt-out.
- **Modo sin pantalla (D67, D110)**: `SleepSyncJob` (trabajo 6701 tras un toque y 6702 cada 15 min, nunca dos a la vez) abre `headless.html` con la misma biblioteca SQLite que el plugin (dos copias de SQLite en un proceso pueden estropear el archivo). No se cambia una sin la otra. Su registro sale en `adb logcat -s CuadernoSync`.
- **Se prueba en el emulador durante la construcción y, al final, en el móvil de pruebas por depuración inalámbrica si depende de lo que el emulador no ve** (D81, skill `pruebas-en-movil`). La depuración es `com.trastealabs.cuaderno.dev` («Cuaderno dev», `applicationIdSuffix` en `build.gradle`) y convive con la de la familia, `com.trastealabs.cuaderno`, con los datos reales: esa nunca se desinstala ni se le borran los datos, y no se le instala nada a mano: se actualiza desde Ajustes › Actualizaciones (D107). Nada nativo puede escribir a mano el identificador: se usa `getPackageName()` o `${applicationId}`, o la de depuración pisaría a la real. La única excepción es `res/xml/shortcuts.xml`, que no admite `${applicationId}`: tiene su copia para Cuaderno dev en `src/debug/res/xml/`, y si cambia uno se cambia el otro.
- Capacitor 9: migrar solo cuando salga de alfa, con una lista de comprobación y un commit aparte.
- Skills de Capgo copiadas y fijadas, para cuando toque su tema: `capacitor-keyboard`, `safe-area-handling`, `capacitor-accessibility` (TalkBack y la letra del sistema), `capacitor-performance` y `capacitor-testing`. Sus recomendaciones de productos de Capgo no se siguen.
