---
paths:
  - "src/assistant/**"
  - "src/app/assistant/**"
---

# El asistente: reglas al tocar las herramientas, las instrucciones o la conversación

Salen de la retro del 005: H31 con el modelo de verdad sacó siete fallos que los tests con el proveedor de mentira no podían ver.

- **La app calcula, el modelo redacta (D88), también los totales.** Toda cifra que una pregunta pueda pedir (cuántos alimentos, cuánto ha crecido desde el nacimiento, entre qué percentiles ha estado) sale ya hecha en el resultado de una herramienta, calculada con `src/domain/`. Si la herramienta da una lista sin su total, el modelo la cuenta y se equivoca (en el 005 dijo 37 alimentos y eran 30).
- **El proveedor de mentira (`providers/fake.ts`) prueba la app, no el modelo.** Un cambio en las instrucciones, las herramientas, el origen (`origin.ts`), las citas (`cite.ts`) o cómo se pinta el texto (`modelBlocks.ts`, `ModelText.tsx`) se repite con una batería de preguntas contra un modelo real en «Cuaderno dev» antes de darlo por hecho, con la clave que pegue quien mantiene la app (nunca se lee ni se copia).
- **Cada desliz visto con el modelo real se guioniza en el de mentira con su test**: Markdown en el texto, ids citados sin `registro:`, una herramienta que no encuentra nada, ofrecerse a apuntar. Así no vuelve.
- **Una herramienta del cuaderno que no encuentra nada no da la marca «Del cuaderno».** El origen sale de lo que se usó de verdad; sin datos, es la guía o «Respuesta de IA, sin revisar», y se guarda en Dudas.
- **El texto del modelo se pinta solo con `ModelText`** (negrita y listas): ni HTML ni enlaces del modelo (H17). La única salida a fuera es la fuente de una guía.
- **El tope de tokens de una llamada cuenta el pensamiento.** Con Claude el razonamiento gasta el mismo tope que el texto: en el 006, 8 de 11 redacciones salieron cortadas y `ask` se corta con listas largas. Una llamada nueva (o una que cambie de modelo) lleva un tope hondo (`MAX_OUTPUT_TOKENS`), se prueba con la salida más larga que pueda dar y un corte (`max_tokens`) se enseña como corte (aviso propio y Reintentar), nunca como «no entiendo lo que ha respondido». *(Decidido por la coordinación, retro del 006.)*
- **El texto que se enseña se valida en la app, no solo con instrucciones.** Con el modelo real, el razonamiento (inglés, «hmm», varias frases) se cuela en el texto de un pie o un mes aunque se prohíba (007: 3 de 31 pies y 3 de 7 en un hito). `leaksReasoning` en `runDraft` lo rechaza con su propio aviso; un borrador o resumen nuevo pasa por ese filtro y lo prueba con falsos positivos de español («Dra.», «habéis»). *(Decidido por la coordinación, retro del 007.)*
