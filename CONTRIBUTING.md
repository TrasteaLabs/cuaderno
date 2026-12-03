# Colaborar

Gracias por querer ayudar.

## Antes de empezar

Para un cambio grande, abre antes un [issue](https://github.com/TrasteaLabs/cuaderno/issues) y lo hablamos: así no se pierde tu trabajo. Los arreglos pequeños puedes mandarlos directamente.

Cuaderno es el cuaderno de un bebé para familias de España. Lo que se sale de eso (otro tipo de app, otro país) se discute antes, porque lo normal es que no entre.

## Compilar y comprobar

Necesitas Node 24, JDK 21 y el SDK de Android. Antes de dar un cambio por bueno, tiene que pasar:

```
npm ci
npm run check
```

Tarda alrededor de un minuto y medio y no conviene tener `npm run dev` abierto mientras corre. `npm run dev` arranca la web en el puerto 5174, con datos de prueba en el navegador (`window.__seed()` en la consola). Para Android, `npm run build && npx cap sync android` y después `cd android && ./gradlew assembleDebug` compila «Cuaderno dev».

## Reglas

- La interfaz, los textos de la app, la documentación y los mensajes de commit, en español. El código y sus nombres, en inglés.
- El contenido médico (guías, calendarios de vacunas, referencias de sueño o alimentación) necesita fuente, solidez y fecha de revisión. Lo que no se pueda verificar no entra. La app compara con referencias publicadas y cita; no valora ni diagnostica.
- Los datos de las familias son lo más importante. Borrado lógico en los registros, migraciones solo añadiendo al final, y restaurar una copia fusiona, nunca reemplaza.
- En los tests, datos inventados: nunca datos reales de nadie ni llamadas a GitHub o a un proveedor de inteligencia artificial.
- No pegues claves de proveedores, frases de paso, claves de firma ni fotos o datos de tu bebé en issues, commits o capturas.
- Todo lo visual sale de los tokens de `src/ui/tokens.css` y sigue la guía de diseño de `docs/DISENO.md`.
- Una dependencia nueva se pregunta antes en un issue.

## Licencia

Lo que aportes se publica con la misma licencia del proyecto, GPL-3.0 (ver [LICENSE](LICENSE)), con su [permiso adicional](PERMISO-ADICIONAL.md) para enlazar con los servicios de Google Play. El nombre «Cuaderno», «Trastea Labs» y el icono no entran en la licencia.
