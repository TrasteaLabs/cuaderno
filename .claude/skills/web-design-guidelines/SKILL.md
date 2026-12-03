---
name: web-design-guidelines
description: Revisa código de interfaz contra las Web Interface Guidelines de Vercel (accesibilidad, foco, formularios, animación, tipografía, contenido, imágenes, rendimiento, gestos, áreas seguras, tema oscuro y textos) y devuelve los hallazgos como archivo:línea. Úsala al revisar una pantalla o un componente de Cuaderno, junto con revisar-pantalla.
argument-hint: <archivo-o-patrón>
---

# Web Interface Guidelines

Las reglas están en [guidelines.md](guidelines.md): una copia fija de `vercel-labs/web-interface-guidelines` (MIT). Esta skill sustituye a la de `vercel-labs/agent-skills`, que no tiene licencia y descargaba las reglas de GitHub en cada uso, sin versión fija. Aquí no se descarga nada.

## Cómo

1. Lee [guidelines.md](guidelines.md): las reglas y el formato de salida.
2. Lee los archivos indicados (si no se indica ninguno, pregunta cuáles).
3. Aplica las reglas con las excepciones de abajo.
4. Devuelve los hallazgos como pide `guidelines.md`: agrupados por archivo, `archivo:línea` y una frase.

## En Cuaderno no aplican o cambian

- **Textos en español**: frase normal, nunca Title Case; comillas latinas «», no las inglesas; los puntos suspensivos «…» sí.
- **Sin servidor**: lo de hidratación no aplica.
- **App de móvil**: no se piden estados `hover` (si los hay, van dentro de `@media (hover: hover)`); manda la respuesta al tocar (`:active`).
- **La URL refleja el estado** solo en lo que la app ya enruta (`src/app/routes.tsx`); las hojas y las pestañas siguen D59 a D62.
- **Movimiento**: curvas y duraciones de los tokens (D61, D63, D64); con «menos animaciones», todas las duraciones a 0.
- **Diseño**: `DESIGN.md`, `docs/DISENO.md` y `.claude/rules/diseno.md` mandan sobre cualquier regla de aquí.
