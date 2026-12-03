import { formatAge } from '../../domain/age'
import { today } from '../../domain/dates'
import { doseStates, dueSoon, outsidePlan, planForChild, type DoseState } from '../../domain/vaccines'
import { CAMPAIGN_ASK } from '../../content/vaccines'
import type { Tool } from '.'
import { EMPTY } from './args'

/**
 * `vaccines`: las dosis puestas y las siguientes del calendario de su comunidad (D104; el común si no lo han dicho),
 * con las fechas de `doseStates` y las que tocan ya de `dueSoon`. Lleva qué calendario es, quién lo publica y su
 * fuente, la campaña de la temporada y lo puesto que ese calendario no tiene. Antes de nacer salen solo las fechas,
 * sin edades (H21).
 */

const NOTEBOOK = { kind: 'notebook' } as const
const STATUS = 'Mirando sus vacunas'
const NEXT = 5

const STATUS_LABEL: Record<DoseState['status'], string> = { puesta: 'Puesta', pendiente: 'Tocaba ya y no está apuntada', proxima: 'Toca en menos de tres semanas', futura: 'Más adelante' }

export const vaccinesTool: Tool = {
  def: {
    name: 'vaccines',
    description: 'Sus vacunas: las puestas (con el día), las que tocan ya y las siguientes del calendario de su comunidad, con sus fechas ya calculadas; qué calendario es, quién lo publica y su fuente; la campaña de VRS y gripe de esta temporada, y lo puesto que no está en ese calendario.',
    parameters: { type: 'object', properties: {} },
  },
  async run(_args, { store, child, now }) {
    const at = today(now)
    const born = child.data.born !== false
    const birth = child.data.birthDate
    const plan = planForChild(child)
    const given = await store.list<'vaccine'>({ types: ['vaccine'], childId: child.id, order: 'asc' })
    const states = doseStates(plan, birth, at, given)
    const dose = (s: DoseState) => ({
      id: s.dose.id,
      name: s.dose.name,
      doseNumber: s.dose.doseNumber,
      covers: s.dose.covers,
      dueDate: s.dueDate,
      status: s.status,
      statusLabel: STATUS_LABEL[s.status],
      ...(s.dose.when ? { when: s.dose.when } : {}),
      ...(born && s.dose.note ? { note: s.dose.note } : {}),
    })
    // Las puestas, cortas: con los años la lista crece y tiene que caber en el tope de un resultado.
    const put = (s: DoseState) => ({
      id: s.dose.id,
      name: s.dose.name,
      doseNumber: s.dose.doseNumber,
      givenOn: s.given!.date,
      recordId: s.given!.id,
      ...(born && s.given!.date ? { ageWhenGiven: formatAge(birth, s.given!.date) } : {}),
    })
    const calendar = states.filter((s) => !s.dose.seasonal && !s.dose.optional)
    const content = {
      given: states.filter((s) => s.status === 'puesta').map(put),
      dueSoon: dueSoon(states, at).map(dose),
      next: calendar.filter((s) => s.status !== 'puesta').slice(0, NEXT).map(dose),
      calendar: {
        title: plan.title,
        authority: plan.authority,
        sourceTitle: plan.source.title,
        url: plan.source.url,
        reviewedAt: plan.reviewedAt,
        ...(plan.since ? { inForceSince: plan.since } : {}),
        ...(plan.documentYear ? { documentYear: plan.documentYear } : {}),
        ...(plan.warning ? { warning: plan.warning.text } : {}),
        // Antes de nacer, sin edades (H21): ni estas notas ni la campaña, que hablan de meses y años.
        ...(born && plan.groupNotes?.length ? { onlyForSomeGroups: plan.groupNotes } : {}),
      },
      ...(born && plan.campaign
        ? {
            campaign: {
              season: plan.campaign.season,
              vrs: plan.campaign.vrs ? { text: plan.campaign.vrs.text, source: plan.campaign.vrs.source.title, url: plan.campaign.vrs.source.url } : { text: CAMPAIGN_ASK, verified: false },
              flu: plan.campaign.flu ? { text: plan.campaign.flu.text, source: plan.campaign.flu.source.title, url: plan.campaign.flu.source.url } : { text: CAMPAIGN_ASK, verified: false },
            },
          }
        : {}),
      // Lo apuntado con una dosis que este calendario no tiene (de otra comunidad o de otra cohorte): sigue puesto.
      outsideThisCalendar: outsidePlan(plan, birth, given).map((o) => ({ name: o.name, givenOn: o.given.date, recordId: o.given.id })),
    }
    return { content: given.length ? content : { ...EMPTY, ...content }, origin: NOTEBOOK, status: STATUS }
  },
}
