import { ageAt } from '../../domain/age'
import { today } from '../../domain/dates'
import { AREA_LABEL, checkpointLabel, DEVELOPMENT_DISCLAIMER, DEVELOPMENT_MEANING, DEVELOPMENT_REVIEWED_AT, DEVELOPMENT_SOURCES, gendered, nextCheckpoint } from '../../domain/development'
import { bandLabel, bandSources, playBand, PLAY_MAX_MONTHS, PLAY_REVIEWED_AT, PLAY_SOURCES } from '../../domain/play'
import { lastDate, stageSuggestions } from '../../domain/suggestions'
import type { Origin } from '../ask'
import type { Tool } from '.'

/**
 * `suggest_activity` (H18, 010): qué se puede hacer con ella a su edad, cuando lo preguntan. Da las ideas de juego del
 * tramo de su edad de ahora (`play`, D97) y junta la lista de
 * desarrollo de los CDC de la edad que va a cumplir (`nextCheckpoint`: lo que la mayoría hace al llegar a ella, para
 * jugar y fijarse, no una prueba) y las ideas de su etapa de `stageSuggestions`. No valora (D56). Antes de nacer,
 * sin edades ni sugerencias (H21).
 *
 * Con `months` (015), las de esa edad: «¿a qué puedo jugar con un niño de dos años?» llegaba sin edad y la herramienta
 * solo daba las de la suya (4 meses); como el modelo no puede proponer nada que no salga de ella, no respondía. Las de
 * su etapa (`stageSuggestions`) son de ella y no van cuando se pregunta por otra edad.
 */

const sourceName = (id: string) => {
  const s = PLAY_SOURCES.find((x) => x.id === id)
  return s ? `${s.org}: ${s.title}` : ''
}

const STATUS = 'Buscando ideas por edad'

/** «4 meses», «2 años», «30 meses»: como lo dice la casa (años enteros desde los 2). */
const ageLabel = (m: number) => (m >= 24 && m % 12 === 0 ? `${m / 12} años` : m === 1 ? '1 mes' : `${m} meses`)

const CDC = DEVELOPMENT_SOURCES.find((s) => s.id === 'cdc-milestones')!

export const ACTIVITY_ORIGIN: Origin = {
  kind: 'guide',
  title: 'Su desarrollo: lo que suele hacer a cada edad',
  sourceTitle: `${CDC.org}: ${CDC.title}`,
  url: CDC.url,
  reviewedAt: DEVELOPMENT_REVIEWED_AT,
}

/** Con ideas de juego, la marca de origen es la de juego (la herramienta devuelve un solo origen); la de los CDC sigue en `content.source`. */
function playOrigin(sourceIds: string[], age?: string): Origin {
  const sources = PLAY_SOURCES.filter((s) => sourceIds.includes(s.id))
  return {
    kind: 'guide',
    title: age ? `Ideas para jugar ${age === '1 mes' ? 'al mes' : `a los ${age}`}` : 'Ideas para jugar a su edad',
    sourceTitle: [...new Set(sources.map((s) => s.org))].join(', '),
    url: sources[0]?.url ?? '',
    reviewedAt: PLAY_REVIEWED_AT,
  }
}

export const suggestActivityTool: Tool = {
  def: {
    name: 'suggest_activity',
    description:
      'Ideas de a qué jugar según la edad, sacadas de guías oficiales (con su fuente), y lo que suele empezar a hacer la mayoría al llegar a la edad siguiente (lista de los CDC). Úsala cuando pregunten qué podéis hacer o a qué jugar. Sin months, las de su edad de ahora; si preguntan por otra edad («con dos años», «un niño de 18 meses»), pásala en months. Propón solo las ideas que devuelve. No es una prueba ni una valoración.',
    parameters: {
      type: 'object',
      properties: {
        months: { type: 'integer', minimum: 0, maximum: 120, description: 'La edad por la que preguntan, en meses, si no es la suya de ahora (dos años = 24).' },
      },
    },
  },
  async run(raw, { store, child, now }) {
    const { born, birthDate, sex } = child.data
    if (born === false) return { content: { notBorn: true, ideas: [], note: 'Aún no ha nacido: todavía no hay ideas por edad.' }, origin: { kind: 'notebook' }, status: STATUS }
    const day = today(now)
    const own = ageAt(birthDate, day).months
    const req = (raw ?? {}) as { months?: number }
    const asked = typeof req.months === 'number' ? Math.floor(req.months) : null
    // Por otra edad, las ideas y la lista de esa edad; si es la suya, como si no la dijeran.
    const other = asked != null && asked !== own
    const months = other ? asked : own
    // Por otra edad puede ser otro niño («un niño de dos años»): el texto, sin pasarlo a su sexo («contento/a»).
    const who = other ? null : sex
    const checkpoint = nextCheckpoint(months)
    const [measurements, tries] = await Promise.all([
      store.list<'measurement'>({ types: ['measurement'], childId: child.id, order: 'asc' }),
      store.list<'food_try'>({ types: ['food_try'], childId: child.id, order: 'asc' }),
    ])
    const band = playBand(months)
    const hasPlay = !!band?.ideas.length
    const ideas = (other ? [] : stageSuggestions({
      months,
      day,
      birthDate,
      lastMeasurement: lastDate(measurements),
      triedFoodIds: new Set(tries.map((t) => t.data.foodId).filter((x): x is string => !!x)),
    }).map((s) => ({ title: s.title, detail: s.detail })))
    return {
      content: {
        checkpoint: {
          label: checkpointLabel(checkpoint.months),
          items: checkpoint.items.map((i) => ({ area: AREA_LABEL[i.area], text: gendered(i.text, who) })),
          meaning: DEVELOPMENT_MEANING,
        },
        // Sin ideas de su etapa (a los 15 meses no hay: contenido pendiente, ESTADO.md), no se manda la lista vacía, que
        // el modelo leía como «la app no tiene ideas de juego» (H31, pregunta 9).
        // Por otra edad: cuál, y la suya, para que la respuesta no las mezcle.
        ...(other ? { askedAbout: ageLabel(months), herAge: ageLabel(own) } : {}),
        ...(ideas.length ? { ideas } : {}),
        ...(hasPlay
          ? {
              play: {
                label: bandLabel(band),
                ideas: band.ideas.map((i) => ({ text: gendered(i.text, who), strength: i.strength, source: sourceName(i.sources[0]) })),
              },
            }
          : { playNote: months >= PLAY_MAX_MONTHS ? 'Las ideas de juego de la app llegan hasta los 3 años.' : `Para ${other ? ageLabel(months) : 'su edad'} aún no hay ideas de juego con fuente en la app.` }),
        note: `${other ? `Son ideas para ${ageLabel(months)}, no para su edad: dilo así. ` : ''}No es una prueba ni una valoración. ${DEVELOPMENT_DISCLAIMER} ${hasPlay ? 'Para proponer juegos, usa solo las ideas de «play»: puedes elegirlas y contarlas con tus palabras, pero no añadas otras, y di de dónde salen. ' : ''}La lista de los CDC es de la edad siguiente: sirve para fijarse, no para pedirle nada.`,
        source: { title: `${CDC.org}: ${CDC.title}`, url: CDC.url },
      },
      origin: hasPlay ? playOrigin(bandSources(band).map((s) => s.id), other ? ageLabel(months) : undefined) : ACTIVITY_ORIGIN,
      status: STATUS,
    }
  },
}
