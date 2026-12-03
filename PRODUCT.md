# PRODUCT.md · Cuaderno

Resumen de [docs/PRODUCTO.md](docs/PRODUCTO.md) para las skills de auditoría. Si hay conflicto, manda `docs/PRODUCTO.md`.

**Qué es**: el cuaderno de vida de un bebé. Una app privada para su familia (en Android con la APK, en iPhone por la web) donde queda lo que le pasa, con fecha, para encontrarlo mañana y volver a verlo dentro de veinte años. Abierta y para cualquier familia de España; no es un producto comercial: sin cuentas, anuncios ni servidores.

**Tres usos, por frecuencia**: apuntar en segundos (una foto, una siesta, una toma, un alimento, un hito); encontrar algo concreto (la tarjeta sanitaria, la última vacuna, el informe de marzo); mirar atrás (cómo ha crecido, qué hacía con seis meses, el álbum de su primer año).

**Columna vertebral**: todo lo que tiene fecha es un registro en una línea temporal común, el Diario. Salud, Crecimiento, Alimentación, Sueño, Papeles y Recuerdos son vistas sobre esos registros, no silos.

**Lo que la hace distinta**: los datos viven en el móvil y solo salen cifrados; la información general (vacunas, sueño, alimentación, desarrollo, trámites, ayudas) cita su fuente oficial y la fecha en que se revisó, y nunca valora; los álbumes son libros que se imprimen de verdad, con papel, cinta y letra a mano.

**El asistente (2.5.0)**: apagado de fábrica y de cada móvil; si se activa, una tortuga apoyada en las pantallas abre una conversación para preguntarle al cuaderno. La app calcula las cifras y el modelo (Claude o Gemini, con la clave de la familia) las redacta; cada respuesta dice si sale del cuaderno, de una guía con fuente o es IA sin revisar. Ni diagnóstico ni dosis; las señales de alarma son reglas fijas con fuente. Nunca salen fotos ni los números de la Ficha.

**Lo que no es**: un panel de métricas, una app de tomas y pañales, un asistente que aconseja por su cuenta, una red social ni un servicio con cuentas.

**Quién decide**: la familia, en `docs/decisiones/` (una por tema; el índice, `docs/DECISIONES.md`). Las propuestas se enseñan con opciones (a menudo en un lienzo) y la familia elige.

**Cómo se mide el éxito**: que se use a diario sin pensar; que lo apuntado se encuentre en dos toques; que lo guardado vuelva solo («Tal día como hoy», en la 2.0); que una copia restaurada funcione; y que con cinco años de datos siga abriendo en menos de un segundo.
