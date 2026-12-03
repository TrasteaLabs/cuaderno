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
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'

const TABS: Indicator[] = ['weight', 'length', 'head', 'bmi']
const TAB_LABEL: Record<Indicator, string> = { weight: 'Peso', length: 'Longitud', head: 'P. craneal', bmi: 'IMC' }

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
  const fmt = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: INDICATORS[ind].decimals })

  return (
    <Screen
      title="Crecimiento"
      actions={
        <button className="icon-btn" aria-label="Nueva medida" onClick={() => nav.push(to.create('measurement'))}>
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
          <p>No se han podido leer sus medidas. Vuestros datos no se han tocado: cerrad la app y volved a abrirla.</p>
        </div>
        </TurtlePerch>
      ) : !data ? null : child.data.born === false || ms.length === 0 ? (
        <TurtlePerch screen="crecimiento">
        <EmptyState
          icon={<Icon name="straighten" size="xl" />}
          title={child.data.born === false ? 'Empezará el día que nazca' : 'Aún no hay medidas'}
          text="Salen de cada revisión."
          action={
            child.data.born !== false && (
              <button className="btn btn--primary" onClick={() => nav.push(to.create('measurement'))}>
                Añadir medida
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
            <div key={ind} className={pane.cls}>
              {points.length === 0 ? (
                <p className="muted">Todavía no hay medidas de {INDICATORS[ind].label.toLowerCase()}.</p>
              ) : (
                <GrowthChart indicator={ind} sex={sex} points={points} onSelect={(id) => nav.push(to.entry(id))} />
              )}
            </div>
          </TurtlePerch>
          <div className="gc-legend">
            <span className="gc-legend__item">
              <span className="gc-legend__dot" /> {child.data.name}
            </span>
            {withCurves && (
              <span className="gc-legend__item">
                <span className="gc-legend__band" /> Referencia OMS: percentiles 3–97, 15–85 y mediana
              </span>
            )}
          </div>
          {!withCurves && (
            <>
              <p className="muted">Sin percentiles todavía.</p>
              <button className="link-btn" onClick={() => nav.push(to.ficha)}>
                Decid en la Ficha si es niña o niño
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
                    <th>Edad</th>
                    <th className="num">{unit}</th>
                    {withCurves && <th className="num">Percentil</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...points].reverse().map((p) => (
                    <tr key={`${p.id}-${p.date}`} onClick={() => nav.push(to.entry(p.id))}>
                      <td>{formatShortDate(p.date)}</td>
                      <td>{formatAgeShort(birth, p.date)}</td>
                      <td className="num">{fmt(p.value)}</td>
                      {withCurves && <td className="num">{p.percentile != null ? formatPercentile(p.percentile) : '—'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </Section>
          )}

          {withCurves && (
          <div style={{ marginTop: 24 }}>
            <GuideBlock title="Cómo leer las curvas" footer={<GuideSource sources={[{ title: source.title, url: source.url }]} reviewedAt={source.retrievedAt} />}>
              <p style={{ margin: 0 }}>
                El percentil dice qué parte de los bebés sanos de su edad y sexo queda por debajo. No es una nota: importa su curva, que interpreta vuestro pediatra.
              </p>
            </GuideBlock>
          </div>
          )}
        </>
      )}
    </Screen>
  )
}
