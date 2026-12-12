# 026 · Entrega

11/12/2026 · en `main` (c32647a) · vuelta atrás: etiqueta `antes-026` · estable: 2.21.0 (12/12/2026)

## Qué hace ahora
Lo apuntado llega solo al otro móvil. Si se corta la red, la app lo vuelve a intentar sola (a los 5 s, 15 s, 1 min y luego cada 5 min) y en cuanto vuelve la conexión. En la web, el permiso de Google se renueva antes de caducar sin que nadie toque nada, y «Volver a conectar» solo sale si Google dice que no. Lo apuntado sube antes que las fotos y vídeos grandes: el otro móvil lo ve con su miniatura y el original llega después. En Hoy, la sincronización es un icono pequeño junto a la fecha que no mueve la pantalla; solo hay texto para «Sin conexión · lo apuntado se guarda aquí», «Volver a conectar» y «Revisar sincronización». Decisión nueva D112.

## Cómo verlo
1. Abrir Hoy: junto a la fecha, una nube (al día, enviando o poniéndose al día). Al tocarla, Ajustes › Sincronización.
2. En el cuaderno de prueba, `__demo.sync('sin-conexion')` (y `al-dia`, `poniendose`, `enviando`, `reconectar`, `revisar`) pinta cada estado.
3. Con la beta en los dos móviles: apuntar algo con el móvil sin red, devolverle la red y ver que llega solo.

Capturas: `hoy-al-dia.png`, `hoy-sin-conexion.png`, `hoy-reconectar-oscuro.png` (en esta carpeta).

## Comprobado
- `check`: `Decisiones: 112 en 11 archivos, todas en el índice.` (en verde en cada bloque y tras cada arreglo).
- Tests nuevos: orden de subida, original que falla sin frenar la nota, paquetes con el mismo nombre (también con la app cerrada y con el tope por vuelta), reintentos y su espaciado, la vuelta de la red, la renovación del permiso, la miniatura mientras no llega el original, y un Drive falso que sigue el protocolo de subida por partes (corte a mitad de parte, respuesta perdida, `Range` que el navegador no deja leer, límites de Google).
- En el navegador, dos orígenes como dos móviles con la nube falsa:
  - la subida real fue miniaturas → paquete → originales;
  - con 4 min de permiso, al volver a la app se renovó solo (59 min), sin aviso y sin moverse de Hoy;
  - con Drive cortado, Hoy dijo «Sin conexión · lo apuntado se guarda aquí»; a los 4 s de volver se envió solo y el otro móvil lo tuvo 1 s después;
  - la cabecera de Hoy mide lo mismo en los seis estados: 164 px a 375 y 430 px, 276 px con la letra al 200 %, en claro y en oscuro; zonas de toque de 48 px o más.
- Revisión: `becario:revisor` (dos vueltas), `revisor-de-datos` y `revisor-de-diseno`. Ninguna pierde ni duplica datos. Arreglado:
  - si el navegador no deja leer la cabecera `Range` de Drive, los vídeos grandes suben como antes (era el bloqueante);
  - un original que falla siempre se reintenta seis veces seguidas como mucho, y al salir de la app no se vuelve a subir;
  - con el permiso caducado y la app a la vista sin apuntar nada, también se renueva;
  - un límite de Google no se toma por un corte ni pide «Volver a conectar»;
  - en `cambios`, un paquete solo se da por subido si coincide también su contenido;
  - con la red cortada en los originales, la vuelta no se da por fallida;
  - aviso al abrir una grabación o un vídeo que aún no ha llegado, y otro distinto sin red;
  - zonas de toque que no pisan la foto del perfil, y la línea de aviso se anuncia al lector de pantalla.

## Pendiente
- Del usuario: usar la beta unos días en los dos móviles y decir si aparece algún aviso de sincronización (en `ESTADO.md`).
- En el móvil real (el emulador no lo ve): la subida por partes contra el Drive de verdad. En «Cuaderno dev» con la nube falsa los archivos suben enteros (`devRemote`), y el Drive de verdad necesita la cuenta de la familia. Lo cubren los tests con un Drive falso que contesta como el de verdad; la primera prueba real es el primer vídeo de más de 8 MB de la familia.
- Para más adelante:
  - `find` de Drive devuelve el primer archivo con un nombre: si dos pestañas suben el mismo número y una pierde la respuesta, puede quedar un paquete propio repetido (no se pierde nada, la fusión no duplica).
  - Con la letra al 200 %, «Sin conexión · lo apuntado se guarda aquí» se corta con puntos suspensivos (el plan pide que no empuje la pantalla; «Sin conexión» se lee siempre).

## Decisiones tomadas por el camino
- Una línea fija bajo la edad, reservada siempre que hay sincronización, para que la cabecera mida igual en todos los estados; el icono va junto a la fecha. Un trabajo de menos de 0,8 s estando al día no cambia el icono.
- Un documento sin miniatura (PDF, vídeo sin póster) sube después del paquete; si se abre antes de llegar, dice «Este documento aún no ha llegado del otro móvil».
- Textos de ayuda nuevos en Ajustes › Sincronización para «sin conexión» y «permiso caducado», que ya no eran ciertos.
- La prueba del vídeo por partes en el emulador no se pudo hacer como pedía el plan (ver Pendiente); se sustituyó por tests contra un Drive falso con el mismo protocolo.

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| 1 · Pruebas que fallan hoy | construcción | Opus |
| 2 · Orden de subida y miniaturas | construcción | Opus |
| 3 · Paquetes repetidos y subida por partes | construcción | Opus |
| 4 · Reintentos | construcción | Opus |
| 5 · Permiso de la web | construcción | Opus |
| 6 · Hoy discreto | construcción | Opus |
| 7 · Documentación | rutinario (los dos textos de ayuda, construcción) | Sonnet |
| Revisión | revisor (Opus), revisor-de-datos y revisor-de-diseno (Sonnet) | |

Reparto por modelo (de `consumo.py`, últimos 2 días del proyecto): Opus 59 %, Fable 29 %, subagentes Opus 8 %, Sonnet 3 %, Haiku 1 % · Uso semanal: 53 % → 60 %
