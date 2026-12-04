---
paths:
  - "src/store/**"
  - "src/sync/**"
  - "src/headless/**"
  - "android/app/src/main/java/com/trastealabs/cuaderno/HeadlessBridge.java"
  - "android/app/src/main/java/com/trastealabs/cuaderno/SleepSyncJob.java"
---

# Datos de la familia: reglas al tocar el almacén, la sincronización o el modo sin pantalla

- **Borrado lógico siempre.** Un registro o archivo se marca con `deleted_at` y queda como lápida para sincronizar. Los bytes de un archivo quitado o sustituido sí se borran en el momento (D36). Nunca `DELETE FROM records` ni `DELETE FROM files` fuera del reinicio del cuaderno de prueba (`resetDemo` en `src/app/App.tsx`).
- **Migraciones solo añadiendo al final** de `MIGRATIONS` en `src/store/migrate.ts`. Nunca se edita una ya publicada. Los cambios de forma de los datos van en `data` (JSON) y se normalizan al leer, con tests que cargan registros antiguos tal cual se guardaron.
- **Restaurar y sincronizar es fusionar**, nunca reemplazar: por registro gana el HLC mayor; los borrados son lápidas. Antes de cambiar `merge.ts` o `engine.ts`, leer D39–D42, D65 y D67 y añadir un test con dos móviles.
- **Nada sale sin cifrar.** Todo paquete y archivo que vaya a Drive pasa por `store/backup/crypto.ts`. No se añaden transportes nuevos ni se guarda la frase de paso fuera de `meta`.
- **El modo sin pantalla (D67, D110)** sube lo escrito en este móvil y, cada 15 min, baja y fusiona registros del otro con su propio cursor (`sync_applied_bg`), que solo avanza tras fusionar. Nunca baja ni borra bytes de fotos o documentos, nunca migra: eso es de la app. Su serie de paquetes (`<móvil>w-<n.º>`) no choca con la de la app.
- **No se cambia de plugin SQLite ni de motor de sincronización** sin una medida en el móvil de pruebas que lo justifique.
- El hook `guard-sagrado` bloquea los borrados físicos nuevos, los cambios en migraciones publicadas y editar `migrate.ts` o `crypto.ts` desde la terminal. Si te frena, no lo rodees: explica qué querías hacer y pregunta.
