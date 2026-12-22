import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { useTabSwipe } from '../tabSwipe'
import { Screen, Section, EmptyState } from '../../ui/Screen'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { GrowthChart, type GrowthPoint } from './GrowthChart'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { assess, bmi, formatPercentile, INDICATORS, whoSource, type Indicator } from '../../domain/growth'
import { ageInMonthsExact, formatAgeShort } from '../../domain/age'
import { formatShortDate } from '../../domain/dates'
import { formatMeasure } from '../../domain/kinds'
import { OTHER_CURVES, PERCENTILE_TEXT } from '../../content/growth'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'
import { Fold, Folds } from '../../ui/fields'
import { READ_FAILED } from '../../ui/text'

const TABS: Indicator[] = ['weight', 'length', 'head', 'bmi']
const TAB_LABEL: Record<Indicator, string> = { weight: 'Peso', length: 'Longitud', head: 'P. craneal', bmi: 'IMC' }
/** Lo que falta para que una pestaña tenga algo que enseñar. */
const NONE_YET: Record<Indicator, string> = { weight: 'Todavía no hay ningún peso.', length: 'Todavía no hay ninguna longitud.', head: 'Todavía no hay ningún perímetro craneal.', bmi: 'El IMC sale cuando se apuntan el peso y la longitud a la vez.' }

function valueOf(m: Entry<'measurement'>, ind: Indicator): number | null {
  const d = m.data
  if (ind === 'weight') return d.weightKg ?? null
  if (ind === 'length') return d.lengthCm ?? null
  if (ind === 'head') return d.headCm ?? null
  return d.weightKg && d.lengthCm ? bmi(d.weightKg, d.lengthCm) : null
}

/** Crecimiento: sus medidas sobre las curvas de la OMS, con la tabla debajo. */
export function GrowthScreen() {
  const child = useChild()
  const nav = useNav()
  const [ind, setInd] = useState<Indicator>('weight')
  // Peso, longitud, perímetro e IMC, deslizando a los lados (AN-06).
  const pane = useTabSwipe(TABS, ind, setInd)
  const { data, error } = useLive(({ store }) => store.list<'measurement'>({ types: ['measurement'], childId: child.id, order: 'asc' }), [child.id], ['measurement'])
  // Sin poder leer, el aviso de la pantalla: nunca «Aún no hay medidas», que invitaría a apuntarlas otra vez (encargo 003).
  const failed = !!error && !data
  const birth = child.data.birthDate
  // Sin sexo (016): sus medidas, sin percentiles ni bandas; la OMS tiene una curva para niñas y otra para niños.
  const sex = child.data.sex
  const withCurves = sex === 'f' || sex === 'm'
  const source = whoSource(sex)
  const ms = (data ?? []).filter((m) => m.date && m.date >= birth)

  const points: GrowthPoint[] = ms.flatMap((m) => {
    const v = valueOf(m, ind)
    if (v == null) return []
    return [{ id: m.parentId ?? m.id, months: ageInMonthsExact(birth, m.date!), value: v, date: m.date!, percentile: assess(ind, birth, m.date!, v, sex)?.percentile ?? null }]
  })
  const unit = INDICATORS[ind].unit

  return (
    <Screen
      title="Crecimiento"
      actions={
        <button className="icon-btn" aria-label="Apuntar medida" onClick={() => nav.push(to.create('measurement'))}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">Crecimiento</h1>
      {/* La tortuga (005) se apoya en el primer bloque: el aviso, el vacío o, por debajo del selector, la gráfica. */}
      {failed ? (
        <TurtlePerch screen="crecimiento">
        <div className="notice notice--warn" role="alert">
          <Icon name="error" size="lg" />
          <p>No se han podido leer sus medidas. {READ_FAILED}</p>
        </div>
        </TurtlePerch>
      ) : !data ? null : child.data.born === false || ms.length === 0 ? (
        <TurtlePerch screen="crecimiento">
        <EmptyState
          icon={<Icon name="straighten" size="xl" />}
          title={child.data.born === false ? 'Las medidas empiezan cuando nazca' : 'Aún no hay medidas'}
          text="El peso, la longitud y el perímetro craneal de cada revisión."
          action={
            child.data.born !== false && (
              <button className="btn btn--primary" onClick={() => nav.push(to.create('measurement'))}>
                Apuntar medida
              </button>
            )
          }
        />
        </TurtlePerch>
      ) : (
        <>
          <div className="segmented" role="tablist" style={{ marginBottom: 16 }}>
            {TABS.map((t) => (
              <button key={t} role="tab" aria-selected={ind === t} onClick={() => pane.select(t)}>
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>

          {/* Fuera de la clave de la pestaña: al cambiar de pestaña se queda, sin animarse. */}
          <TurtlePerch screen="crecimiento">
            <div className="group chart-card">
              <div key={ind} className={pane.cls}>
                {points.length === 0 ? (
                  <p className="muted">{NONE_YET[ind]}</p>
                ) : (
                  <GrowthChart indicator={ind} sex={sex} points={points} onSelect={(id) => nav.push(to.entry(id))} />
                )}
              </div>
              {points.length > 0 && (
                <div className="gc-legend">
                  <span className="gc-legend__item">
                    <span className="gc-legend__dot" /> {child.data.name}
                  </span>
                  {withCurves && (
                    <span className="gc-legend__item">
                      <span className="gc-legend__band" /> Percentiles 3 a 97 de la OMS
                    </span>
                  )}
                </div>
              )}
            </div>
          </TurtlePerch>
          {!withCurves && (
            <>
              <p className="muted">Faltan los percentiles, que van por sexo.</p>
              <button className="link-btn" onClick={() => nav.push(to.ficha)}>
                Indicarlo en la Ficha
              </button>
            </>
          )}

          {points.length > 0 && (
            <Section kicker="Medidas">
              <div className="group table-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th className="data-table__age">Edad</th>
                    <th className="num">{unit}</th>
                    {withCurves && <th className="num">Percentil</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...points].reverse().map((p) => (
                    <tr key={`${p.id}-${p.date}`} onClick={() => nav.push(to.entry(p.id))}>
                      <td>
                        {/* La fila entera se toca con el dedo; el teclado y el lector entran por la fecha. */}
                        <button className="data-table__open" onClick={(e) => (e.stopPropagation(), nav.push(to.entry(p.id)))}>
                          {formatShortDate(p.date)}
                        </button>
                        <span className="data-table__sub">{formatAgeShort(birth, p.date)}</span>
                      </td>
                      <td className="data-table__age">{formatAgeShort(birth, p.date)}</td>
                      <td className="num">{formatMeasure(ind, p.value)}</td>
                      {withCurves && <td className="num">{p.percentile != null ? formatPercentile(p.percentile) : '—'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </Section>
          )}

          {withCurves && (
          <Folds>
            <Fold title="Cómo leer las curvas" summary="Guía general">
              <GuideBlock footer={<GuideSource sources={[{ title: source.title, url: source.url }, ...OTHER_CURVES.sources]} reviewedAt={[source.retrievedAt, OTHER_CURVES.reviewedAt].sort()[0]} />}>
                <p className="guide__p">{PERCENTILE_TEXT}</p>
                <p className="guide__subtitle">{OTHER_CURVES.title}</p>
                <p className="guide__p">{OTHER_CURVES.text}</p>
              </GuideBlock>
            </Fold>
          </Folds>
          )}
        </>
      )}
    </Screen>
  )
}
