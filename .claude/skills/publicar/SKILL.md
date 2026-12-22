---
name: publicar
description: Publicar una versión de Cuaderno. Las betas salen solas de GitHub en cada cambio de la app que llega a main; esta skill publica la estable cuando quien mantiene la app dice «publica la estable». Se invoca a mano con /publicar.
disable-model-invocation: true
---

# Publicar una versión

Cuaderno se publica en las releases de GitHub (`TrasteaLabs/cuaderno`, D107) y la app se actualiza sola desde allí (Ajustes › Actualizaciones). Nada se compila ni se firma en el PC.

## Cómo sale cada versión

- **Beta, sola.** Cada push a `main` que toca la app (las rutas de `.github/workflows/beta.yml`) pasa el `check`, compila la web y la APK firmada con los secretos del repo, comprueba la huella contra `firma.sha256` y publica la «prerelease» `vX.Y.Z-beta.N` (N, el número de commits). La reciben quienes tienen «Recibir versiones beta» encendido.
- **Estable, a mano.** Cuando quien mantiene la app ha probado la beta y dice «publica la estable», se sube la etiqueta `vX.Y.Z` y `.github/workflows/estable.yml` publica ese mismo fichero como release normal. No se compila otra vez.

## Antes de una versión nueva

1. **Contenido al día**: `node scripts/check-revision.mjs`. Si avisa de un bloque que ha pasado su mes de revisión (`src/content/REVISION.md`), se revisa antes (skill `contenido-con-fuentes` §4) o se decide con quien mantiene la app publicar igualmente y se anota en `ESTADO.md`.
2. **Versión**: subir `version` en `package.json` (y `npm install --package-lock-only`) al empezar un encargo, no al publicar: un encargo, el segundo número (2.19.0); un arreglo suelto, el tercero (2.18.1). La versión nueva siempre es mayor que la última estable. Con la estable de una versión ya publicada, `beta.yml` se niega hasta que se sube.
3. Los arreglos sueltos se acumulan y salen con la siguiente versión, salvo un fallo crítico.

## «Publica la estable»

1. `git pull` en `main` y mirar en GitHub (pestaña Actions) que la última `beta` terminó en verde.
2. `sh tools/publicar.sh estable`. Se niega, y dice por qué, si la versión ya tiene estable, si no hay beta de esa versión o si en `main` hay cambios de la app que aún no han salido como beta (hay que esperarla).
3. Comprobar que `estable` terminó en verde y que la release `vX.Y.Z` lleva el APK con el mismo SHA-256 que su beta (lo dice el registro del flujo). Lleva además el mismo fichero como `cuaderno.apk`, el nombre fijo que baja «Descargar» en trastealabs.com. Si falta, lo pone solo `.github/workflows/descarga.yml` al acabar `estable` (o a mano, `gh workflow run descarga.yml`).
4. **Documentar**: en `ESTADO.md`, la versión publicada y lo que queda por probar; en la `entrega.md` del encargo, la versión con que salió; `docs/DECISIONES.md`, si hubo decisiones. Commit en español (`<versión>: estable publicada`) y push.
5. **Contar a la familia** qué hay nuevo y qué probar.

## La web

La versión web vive en `https://cuaderno.trastealabs.com`, en Cloudflare como la web del estudio (022): `wrangler.jsonc` (Worker `cuaderno`, solo ficheros estáticos de `dist-web/`) y las cabeceras de seguridad en `web/_headers`. Sale sola con cada estable: tras publicar el APK, el trabajo `web` de `estable.yml` compila esa misma etiqueta con `npm run build:web` y la sube con `wrangler deploy`. Sale aunque no cambie nada visible, para que Ajustes diga la misma versión en los dos; el service worker avisa a los navegadores.

- Lo que necesita en el repo (lo pone quien mantiene la app, el día de abrir): la variable `GOOGLE_WEB_CLIENT_ID` (el cliente web de Google, público), la variable `CLOUDFLARE_ACCOUNT_ID` y el secreto `CLOUDFLARE_API_TOKEN` (un token de la cuenta del estudio con permiso solo para editar Workers).
- Si el trabajo `web` falla y el APK ya salió: se vuelve a lanzar ese trabajo desde la pestaña Actions («Re-run failed jobs»). A mano, con la cuenta del estudio y `.env.web.local` con el cliente web: `npm run deploy:cloudflare`.
- Volver atrás: en el panel de Cloudflare, el Worker `cuaderno` › Deployments › desplegar la versión anterior.

## Si algo falla

- `beta.yml` en rojo por la firma: el APK no lleva la clave de siempre. No se toca `firma.sha256` para que pase: si la clave cambió, ninguna app instalada aceptará la actualización.
- Los secretos de firma solo los sube quien mantiene la app, en su PC: `powershell -ExecutionPolicy Bypass -File tools\subir-secretos.ps1`. Claude no lo ejecuta ni lee la clave ni sus contraseñas.
- Un móvil que tenía una versión instalada a mano con `adb`: se actualiza igual desde Ajustes, si la firma es la misma.
