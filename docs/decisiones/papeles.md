# Decisiones · Papeles

Una parte de las decisiones de Cuaderno; el índice de todas, con cómo se añade una nueva, está en [DECISIONES.md](../DECISIONES.md).

---

## D48. Ayudas aparte en Papeles y el VRS solo en Vacunas · Tomada (17/10/2026)

- **Actualizada por D105 (30/11/2026)**: las ayudas y los trámites ya no son los de Córdoba, Andalucía y España para todos, sino los del Estado y los del territorio donde vive cada familia. El nivel «Córdoba» desaparece.
- **Contexto**: la familia pide investigar a fondo las ayudas de Córdoba, Andalucía y España compatibles con la maternidad (ayudas, subvenciones, deducciones, cheques) y, en cada una, el enlace para tramitarla y una guía de qué es, cómo se pide y qué requisitos tiene, para valorar si la pueden pedir. Quiere también quitar el anticuerpo del VRS de los trámites: estaba como recordatorio porque, al nacer en la privada, se lo ponen en la pública; su sitio es Vacunas.
- **Investigación**: [docs/investigacion/ayudas.md](../investigacion/ayudas.md), solo con fuentes oficiales (Ayuntamiento, AEAT, Seguridad Social, Ministerio de Inclusión, BOE, BOJA y Junta). Lo que solo cuentan prensa o asesorías no entra (por ejemplo, la prestación universal por crianza, que no tiene norma).
- **Hallazgo urgente**: el **Cheque Bebé de Córdoba** (500 €, nacidos del 1/11/2025 al 31/10/2026) se puede pedir **hasta el 16/11/2026**, por orden de llegada y mientras haya crédito.
- **Papeles tiene tres pestañas**: Trámites · Ayudas · Documentos.
  - **Ayudas**: 22 guías (`src/content/aids.ts`) en grupos: al nacer, cada mes hasta los 3 años, en la renta, permisos y trabajo, salud y escuela infantil, si sois autónomos, y solo en algunos casos. Cada fila dice la cifra, para quién (madre, padre, los dos o la familia) y quién la da. Arriba, destacada, la que tiene el plazo más cerca.
  - **Cada guía** (`/ayudas/:id`): qué es; lo esencial (cuánto, el plazo con los días que quedan, si nació dentro del periodo de la convocatoria, «Solicitar» con el enlace directo y la página oficial); quién puede pedirla (los requisitos publicados), cómo se pide paso a paso, qué hace falta, cuándo y lo que conviene saber (compatibilidades e IRPF), con las fuentes.
  - **La app no dice si os toca**: muestra los requisitos y compara solo la fecha de nacimiento con el periodo publicado.
- **Seguir una ayuda**: «La vamos a pedir» o «No nos toca» crean un trámite con la ayuda como plantilla (`templateId` = id de la ayuda, categoría `prestaciones`). Así tiene estado (Por pedir · Pedida · Ya está · No nos toca), notas, archivos, plazo, avisos de plazo y sincronización, sin un tipo de registro nuevo.
  - Las prestaciones que ya eran trámites (nacimiento de cada progenitor, deducción por maternidad, deducción andaluza) y la escuela infantil pasan a ser ayudas con el mismo id: los trámites ya creados aparecen ahora en Ayudas, con su estado.
  - Los trámites que siguen una ayuda no salen en la pestaña Trámites (ni cuentan en «X de Y hechos»), pero sí en Hoy, en el calendario y en los avisos si tienen plazo. Sus archivos siguen en Documentos.
- **El VRS sale de los trámites**: la plantilla se retira (`RETIRED_TEMPLATE_IDS`). Los trámites ya creados con ella **no se borran**, pero no se muestran ni avisan. En Vacunas, la nota del anticuerpo añade: si no se la pusieron al nacer (por ejemplo, en un hospital privado), cita en el centro de salud.

---

## D57. Los trámites alimentan la Ficha · Tomada (19/10/2026)

- **Qué**: el resultado de un trámite que da un número (tarjeta sanitaria → NUHSA, alta en la Seguridad Social → NUSS, DNI, pasaporte, Registro Civil) sale en la Ficha, en Identificación, con «Del trámite» para abrirlo.
- **Sin copiar**: la Ficha lo lee del trámite; si se corrige el resultado, la Ficha lo enseña corregido. Lo escrito a mano en la Ficha manda: si ya tiene ese número (mismo nombre o mismo valor), el del trámite no se repite. Un trámite «no aplica» no cuenta.
- **Cómo está hecho**: `fichaIds` en `src/domain/procedures.ts`, con tests.

---

## D58. Papeles enlazados: documentos con trámites y consultas, y cada médico con su centro · Tomada (19/10/2026)

- **Documentos de un trámite o de una consulta**: en su detalle, «Documentos» con los enlazados (el libro de familia para el Registro Civil, el informe de una consulta) y «Enlazar uno», que abre una hoja con los documentos de Papeles para marcar varios en el sitio. El documento no se copia ni se mueve: el trámite guarda su id (`documentIds`, que ya existía) y la consulta también (campo nuevo y opcional, sin migración).
- **En el documento**, «Dónde se usa»: los trámites y las consultas que lo tienen enlazado.
- **Dónde atiende un médico**: se elige uno de los centros guardados (o «Otro sitio», escrito a mano, como antes). En la ficha del médico, el centro lleva al centro; en la del centro, «Quién atiende aquí». Los médicos guardados antes se enlazan solos con el centro guardado que se llama igual que lo escrito, sin tocar sus datos (`centerOf`, con tests).

---

## D76. La escuela infantil: un contacto que no es sanitario, la ayuda al día y las incidencias como notas · Tomada (26/10/2026)

- **Contexto**: la tarea 12 de la 2.2.0 (bloque F, punto 4 de 01 §7). La revisión R2 del plan vio que la escuela ya era la ayuda `escuela-infantil` (D48), con su trámite cuando la familia toca «Seguir».
- **Sin plantilla nueva**: no se añade `plaza-escuela-infantil` a `PROCEDURE_TEMPLATES`. La ayuda ya tiene sus pasos en «Cómo se pide» (solicitud, matrícula, inicio del curso, periodo de adaptación, reserva de los cursos siguientes) y su trámite al seguirla; otra plantilla repetiría lo mismo en otra lista. Dos tests lo vigilan: ningún id de plantilla coincide con uno de ayuda, y con la ayuda seguida Papeles no propone otro trámite de escuela.
- **La ayuda, al día con la norma** (`docs/investigacion/tramites.md`): solicitud del 1 al 30 de abril y matrícula del 1 al 10 de junio «de cada año» (Orden de 11/03/2025), sin fechas de 2027 (la convocatoria no ha salido: «comprobad las fechas en la convocatoria de 2027»); el periodo de adaptación sí entra, porque lo regula el Decreto 76/2025 (art. 30): horario flexible si lo prevé el Consejo Escolar y le cuesta adaptarse, acordado con su tutor o tutora, y el general a las dos semanas. Fuera: las bonificaciones del comedor y en qué grupo irá la niña. El título deja de decir «gratis» para todo el ciclo («Escuela infantil (0 a 3 años)»; la cifra sigue diciendo «Gratis desde el grupo de 1 año»). Los trámites ya creados con el título antiguo no cambian.
- **La escuela como contacto**: `kind: 'escuela'` en `ContactData` (opcional, sin migración) con el rol fijo «Escuela infantil». En el formulario, «Es: Una escuela infantil» deja solo el nombre, el teléfono y las notas (su tutor o tutora, el horario…), sin sanidad ni tipos; la dirección y el email, en «Más datos». Vive en Médicos y centros, en su grupo y al final, con su icono (una mochila) y la dirección debajo. **No es sanitaria**: no sale en la Ficha, ni en la fila de Su salud, ni como médico de una visita, ni como centro donde atiende alguien; su hoja no ofrece «Apuntar una cita» (`healthContacts`).
- **Desde la ayuda, su escuela** (coordinación, 26/10/2026): en la hoja de la ayuda de la escuela, junto a «Vuestra ayuda» (lo de la familia, aparte de la guía), «La escuela de la niña»: sin ninguna guardada, «Guardar su escuela» con aspecto de acción, que abre el formulario ya como escuela; con una o varias, una fila por escuela como en Médicos y centros, que abre su hoja, con su botón de llamar. Solo en esta ayuda. Así no hace falta pasar por Su salud para llegar a ella.
- **Las incidencias, notas con lugar**: sin tipo nuevo. «Dónde» de una nota (y de cualquier recuerdo) propone primero el nombre de la escuela guardada, aunque nunca se haya usado (`knownPlaces` con `schoolNames`), y la adaptación, si la familia quiere apuntarla, es otra nota con ese lugar.
- **Cómo está hecho**: `src/domain/contacts.ts` (`SCHOOL_ROLE`, `healthContacts`, `schoolNames`, `groupContacts`), `src/app/types/contact/`, `ContactsScreen`, `ContactPicker`, `HealthSection`, `FichaScreen`, `memoryFields.tsx`; tests en `src/app/papers/escuela.test.tsx` y en los de dominio.

---

## D105. Ayudas y trámites: los del Estado y los de la comunidad donde vivís · Tomada (30/11/2026)

- **Qué ve cada familia**: las ayudas del Estado y las de su territorio, según lo que dijo en «Dónde vivís» (D104). Sin decirlo, solo las del Estado y una línea que lleva a la Ficha. El nivel «Córdoba» desaparece: la app no tiene ayudas municipales.
- **País Vasco**: además, el territorio histórico (Álava, Bizkaia, Gipuzkoa) en `foralTerritory` del `child`, de la casa como la comunidad, sin migración. Sin decirlo se ven las del Gobierno Vasco y una línea que lo pide. En el País Vasco y en Navarra no salen las fichas fiscales del Estado que allí no se aplican (`notForal`).
- **Un fichero por territorio**: en `src/content/ayudas/`, transcrito de `docs/investigacion/ayudas-comunidades/`, con fuente y fecha. Lo NO VERIFICADO no entra y lo que falta se dice (Murcia, solo lo fiscal).
- **Trámites de salud**: la tarjeta sanitaria, los cribados y la visita puerperal son generales, y cada territorio pone su versión o enlaza su servicio de salud. El plazo de un trámite apuntado sigue al territorio de ahora (no se guarda al apuntarlo): tras mudarse, un cribado o una visita sin plazo propio en la comunidad nueva deja de avisar, pero sigue a la vista.
- **`foralTerritory`** solo vale con la comunidad `pais-vasco`; `saveHome` lo quita al salir de allí.
- **Los ids no cambian nunca**: lo apuntado que ya no se propone (el Cheque Bebé de Córdoba, retirado; una ayuda de otra comunidad tras mudarse) sigue en Ayudas, en «Otras que apuntasteis», con todo lo suyo.
- **Cuantías**: con tramos, y las cifras según la fecha de nacimiento (el permiso por nacimiento, 19 o 20 semanas). La app no calcula si os toca.
- **Revisión**: cada enero, una fila de ayudas y otra de trámites por territorio (`src/content/REVISION.md`).
- **No entra**: las ayudas municipales, lo solo anunciado y guardar el municipio.
