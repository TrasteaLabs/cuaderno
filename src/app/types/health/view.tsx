import { Icon } from '../../../ui/icons/Icon'
import { MeasurementPercentiles } from '../../growth/MeasurementPercentiles'
import { VisitMedications } from '../../health/MedicationEntry'
import { LinkedDocuments } from '../../papers/LinkedDocuments'
import { useNav } from '../../router'
import type { TypeView, ViewProps } from '../registry'
import { Block, Facts, Text } from '../view'
import { formatLongDate, toIsoTime, today } from '../../../domain/dates'
import { measurementSummary, visitKindLabel } from '../../../domain/kinds'
import { to } from '../../../domain/paths'
import type { Entry } from '../../../domain/types'
import { visitFollowUps } from '../../../domain/upcoming'

/** La cita ya pasó y nadie ha apuntado nada (P-01): lo primero, completarla. */
function FollowUp({ entry: e }: ViewProps<'health'>) {
  const nav = useNav()
  if (visitFollowUps([e], new Date()).length === 0) return null
  return (
    <button className="btn btn--primary btn--block entry__followup" onClick={() => nav.push(to.edit(e.id))}>
      <Icon name="edit" size="md" /> Apuntar lo que os dijeron
    </button>
  )
}

/** Una visita que aún no ha llegado (hoy, si su hora no ha pasado). */
function isFuture(e: Entry<'health'>, now: Date): boolean {
  if (!e.date) return false
  const day = today(now)
  return e.date > day || (e.date === day && (!e.time || e.time >= toIsoTime(now)))
}

/** En una visita futura (006 P6, H16): «Preparar lo del pediatra» abre el resumen con esta cita. */
function PreparePediatrician({ entry: e }: ViewProps<'health'>) {
  const nav = useNav()
  if (!isFuture(e, new Date())) return null
  return (
    <button type="button" className="btn btn--secondary btn--block entry__followup" onClick={() => nav.push(to.pediatrician(e.id))}>
      <Icon name="stethoscope" size="md" /> Preparar lo del pediatra
    </button>
  )
}

/** Lo primero de la hoja: completar la que pasó o preparar la que viene. */
function VisitLead(props: ViewProps<'health'>) {
  return (
    <>
      <FollowUp {...props} />
      <PreparePediatrician {...props} />
    </>
  )
}

/** Dónde, hasta cuándo, qué os dijeron y, debajo, lo que se apuntó con ella: medidas, vacunas y medicinas. */
function VisitBody({ entry: e, children, contact }: ViewProps<'health'>) {
  return (
    <>
      <Facts
        items={[
          ['Dónde', contact ? `${contact.data.name}${contact.data.center ? ` · ${contact.data.center}` : ''}` : e.data.place],
          ['Hasta', e.data.endDate ? formatLongDate(e.data.endDate) : null],
          ['Diagnóstico', e.data.diagnosis],
          [e.data.kind === 'medicacion' ? 'Dosis y pauta' : 'Tratamiento', e.data.treatment],
        ]}
      />
      <Text>{e.data.text}</Text>
      <LinkedDocuments entry={e} />

      {children
        .filter((c): c is Entry<'measurement'> => c.type === 'measurement')
        .map((c) => (
          <Block key={c.id} label="Medidas">
            <p className="entry__big">{measurementSummary(c.data)}</p>
            <MeasurementPercentiles m={c} />
          </Block>
        ))}
      {children.some((c) => c.type === 'vaccine') && (
        <Block label="Vacunas puestas">
          <ul className="list">
            {children
              .filter((c): c is Entry<'vaccine'> => c.type === 'vaccine')
              .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
              .map((v) => (
                <li key={v.id} className="row" style={{ minHeight: 48 }}>
                  <span className="row__main">
                    <span className="row__title">{v.data.name}</span>
                    {v.data.lot && <span className="row__sub">Lote {v.data.lot}</span>}
                  </span>
                </li>
              ))}
          </ul>
        </Block>
      )}

      <VisitMedications meds={children.filter((c): c is Entry<'medication'> => c.type === 'medication')} />
    </>
  )
}

export const healthView: TypeView<'health'> = { kicker: visitKindLabel, Lead: VisitLead, Body: VisitBody }
