import { useMemo, useState } from 'react'
import { redactFicha } from '../../assistant/ficha'
import { useSecretValues } from '../assistant/useSecretValues'
import { formatAge } from '../../domain/age'
import { addDays, formatCompactDate, formatDuration, formatShortDate, today as todayOf, weekday } from '../../domain/dates'
import { formatPercentile, INDICATORS, whoSource } from '../../domain/growth'
import { formatMeasure, visitKindLabel } from '../../domain/kinds'
import { to } from '../../domain/paths'
import { buildSummary, clampPeriodStart, defaultPeriodStart, MIN_SLEEP_DAYS, summaryText, type PediatricianSummary, type SummaryGrowthRow } from '../../domain/pediatrician'
import type { IsoDate } from '../../domain/types'
import { Stat } from '../../ui/Figure'
import { Icon } from '../../ui/icons/Icon'
import { Screen } from '../../ui/Screen'
import { useAssistant } from '../assistant/AssistantContext'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { useChild } from '../child'
import { useNav, useParams } from '../router'
import { useLive } from '../services'
import { DraftBlock } from './DraftBlock'
import { PeriodSheet, type PeriodChoice } from './PeriodSheet'
import { ShareButton } from './ShareDialog'
import { ShowCover } from './ShowCover'
import { SummaryList, SummaryRow, SummarySection } from './SummarySection'
import './pediatrician.css'
import { READ_FAILED } from '../../ui/text'

/**
 * «Para el pediatra» (`/pediatra`, 006 P6, H16–H18, H21; diseno.md › A · Cuadro): una pantalla de consulta con el
 * periodo (por defecto desde la última revisión o consulta; si no, desde que nació) y los cinco apartados que calcula
 * la app con `src/domain/pediatrician.ts`, con las mismas funciones que sus pantallas. No valora nada (C6), no se guarda
 * como registro y no necesita la red: funciona igual con el asistente apagado y sin conexión. Con `?cita=<id>` (desde la
 * hoja de una visita futura), la cita bajo el título; si no, su edad. Con el asistente activado, el primer bloque es
 * «Redactar con la tortuga» (P7, `DraftBlock`) y la tortuga se apoya en él, sin burbuja; apagado, no hay bloque ni
 * tortuga. Abajo, fijos, «Enseñar» (`ShowCover`) y «Compartir» (`ShareButton`), con el mismo texto (`summaryText`, sin
 * números de la Ficha por si una duda lleva uno escrito). El párrafo de la IA vive aquí, en memoria: no se guarda.
 */

const MEASURE_LABEL: Record<SummaryGrowthRow['indicator'], string> = { weight: 'Peso', length: 'Longitud', head: 'Perímetro craneal' }

const num = (v: number, decimals: number) => v.toLocaleString('es-ES', { maximumFractionDigits: decimals })
/** «jue 3 dic»: el día de la semana corto y la fecha, sin año si es el de hoy. */
const dayLabel = (d: IsoDate, now: Date) => `${weekday(d).slice(0, 3)} ${formatCompactDate(d, now)}`

export function PediatricianScreen() {
  const child = useChild()
  const nav = useNav()
  const visitId = useParams().cita
  const now = useMemo(() => new Date(), [])
  const today = todayOf(now)
  const birth = child.data.birthDate
  const born = child.data.born !== false
  const date = (d: IsoDate) => formatCompactDate(d, now)

  const visits = useLive(({ store }) => store.list<'health'>({ types: ['health'], childId: child.id, order: 'asc' }), [child.id], ['health'])
  const [choice, setChoice] = useState<PeriodChoice | null>(null)
  const [other, setOther] = useState<IsoDate>(() => addDays(today, -30))
  const [sheet, setSheet] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [showing, setShowing] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const assistantOn = !!useAssistant().settings?.enabled

  const def = visits.data ? defaultPeriodStart(visits.data, birth, today) : null
  const chosen: PeriodChoice = choice ?? (def?.visit ? 'visit' : 'birth')
  const from: IsoDate | null = !def ? null : chosen === 'visit' && def.visit ? def.from : chosen === 'other' ? clampPeriodStart(other, birth, today) : birth

  const data = useLive(
    async ({ store }) => {
      if (!from) return null
      const q = { childId: child.id, order: 'asc' as const }
      const [measurements, vaccines, sleeps, foodTries, questions] = await Promise.all([
        store.list<'measurement'>({ types: ['measurement'], ...q }),
        store.list<'vaccine'>({ types: ['vaccine'], ...q }),
        // Del día anterior: la noche que acaba el primer día empezó la víspera (un día va de despertar a despertar, D52).
        store.list<'sleep'>({ types: ['sleep'], ...q, from: addDays(from, -1) }),
        store.list<'food_try'>({ types: ['food_try'], ...q }),
        store.list<'question'>({ types: ['question'], childId: child.id, order: 'desc' }),
      ])
      return buildSummary({ child, from, to: today, measurements, vaccines, sleeps, foodTries, questions, now })
    },
    [child, from, today],
    ['measurement', 'vaccine', 'sleep', 'food_try', 'question'],
  )

  const failed = (!!visits.error && !visits.data) || (!!data.error && !data.data)
  const secret = useSecretValues()
  const summary = secret ? (data.data ?? null) : null
  const visit = visitId ? (visits.data?.find((v) => v.id === visitId && v.date) ?? null) : null
  const sub = visit ? `${visit.data.title || visitKindLabel(visit)} · ${dayLabel(visit.date!, now)}${visit.time ? `, ${visit.time}` : ''}` : born ? formatAge(birth, today) : null

  const visitTitle = visit?.data.title
  const baseText = summary ? redactFicha(summaryText(summary, child, { visitTitle }), secret!) : null
  const shareText = () => (summary ? redactFicha(summaryText(summary, child, { visitTitle, draft: draft ?? undefined }), secret!) : '')
  // Si cambian las cifras (otro periodo, o algo apuntado mientras tanto), el párrafo de antes ya no vale.
  const [draftBase, setDraftBase] = useState(baseText)
  if (baseText !== null && draftBase !== baseText) {
    setDraftBase(baseText)
    if (draft !== null) setDraft(null)
  }

  const periodText = !from ? null : chosen === 'visit' && def?.visit ? `Desde el ${date(from)} · ${def.visit.data.title || visitKindLabel(def.visit)}` : chosen === 'birth' ? `Desde que nació, el ${date(from)}` : `Desde el ${date(from)} · una fecha elegida`

  return (
    <Screen title="Para el pediatra">
      <h1 className="page-title">Para el pediatra</h1>
      {sub && <p className="ped-sub muted">{sub}</p>}

      {failed ? (
        <div className="ped-error glass" role="alert">
          <Icon name="error" size="lg" />
          <p>
            <strong>No se ha podido leer el cuaderno</strong>
            <span className="muted">{READ_FAILED}</span>
          </p>
        </div>
      ) : !born ? (
        <p className="ped-empty glass">Aún no ha nacido: el resumen saldrá con lo apuntado.</p>
      ) : (
        <>
          {from && periodText && (
            <>
              <button type="button" className="ped-period" aria-haspopup="dialog" aria-label={`Periodo: ${periodText}. Cambiar`} onClick={() => setSheet(true)}>
                <Icon name="calendar_today" size="sm" />
                <span className="ped-period__text">{periodText}</span>
                <Icon name="expand_more" size="sm" />
              </button>
              <p className="ped-line muted">
                Cifras de lo apuntado hasta hoy, sin valoraciones.
              </p>
            </>
          )}
          {!summary ? (
            <Skeleton draft={assistantOn} />
          ) : (
            <>
              {!summary.empty && baseText && (
                <TurtlePerch screen="pediatra" state={drafting ? 'thinking' : undefined}>
                  <DraftBlock key={from} text={baseText} draft={draft} onDraft={setDraft} onBusy={setDrafting} />
                </TurtlePerch>
              )}
              <Sections s={summary} from={from!} date={date} onOpen={(p) => nav.push(p)} />
              {!summary.empty && (
                <div className="ped-actions">
                  <button type="button" className="btn btn--secondary" onClick={() => setShowing(true)}>
                    <Icon name="open_in_full" size="sm" />
                    Enseñar
                  </button>
                  <ShareButton getText={shareText} />
                </div>
              )}
              {showing && <ShowCover text={shareText()} onClose={() => setShowing(false)} />}
            </>
          )}
          {def && (
            <PeriodSheet
              open={sheet}
              onClose={() => setSheet(false)}
              choice={chosen}
              visit={def.visit}
              birth={birth}
              today={today}
              other={clampPeriodStart(other, birth, today)}
              onChoose={(c) => {
                setChoice(c)
                if (c !== 'other') setSheet(false)
              }}
              onOther={(d) => setOther(clampPeriodStart(d, birth, today))}
            />
          )}
        </>
      )}
    </Screen>
  )
}

/** Una referencia como frase: con su punto final, sin repetirlo. */
const withStop = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)

/** Mientras se lee: el periodo llega primero; el bloque de redactar y los apartados, en esqueletos de su tamaño. */
function Skeleton({ draft }: { draft: boolean }) {
  return (
    <div className="ped-skeleton" role="status" aria-busy="true" aria-label="Preparando el resumen">
      {/* Con el asistente activado, también el bloque de redactar, de su tamaño (diseño › «Estados»). */}
      {draft && <span className="skeleton ped-skeleton__draft" aria-hidden="true" />}
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="ped-skeleton__part" aria-hidden="true">
          <span className="skeleton ped-skeleton__title" />
          <span className={`skeleton ped-skeleton__block ped-skeleton__block--${i}`} />
        </div>
      ))}
    </div>
  )
}

function Sections({ s, from, date, onOpen }: { s: PediatricianSummary; from: IsoDate; date: (d: IsoDate) => string; onOpen: (p: ReturnType<typeof to.entry>) => void }) {
  const sex = useChild().data.sex
  const since = `desde el ${date(from)}`
  const sleep = s.sleep
  const growth = (
    <SummarySection title="Medidas" empty={s.growth.length ? null : `No hay medidas apuntadas ${since}.`} source={sex ? `Percentiles: ${whoSource(sex).title} (consultado el ${formatShortDate(whoSource(sex).retrievedAt as IsoDate)}). Las mismas cifras que en Crecimiento.` : 'Sin percentiles: en su Ficha no pone si es niña o niño.'}>
      <SummaryList label="Medidas">
        {s.growth.map((g) => {
          const { unit } = INDICATORS[g.indicator]
          const lines = [[date(g.date), g.percentile != null ? formatPercentile(g.percentile) : null].filter(Boolean).join(' · ')]
          if (g.diff != null && g.diffFrom) lines.push(`${g.diff >= 0 ? '+' : '−'}${formatMeasure(g.indicator, Math.abs(g.diff))} ${unit} desde el ${date(g.diffFrom)}`)
          return <SummaryRow key={g.indicator} cat="growth" icon={<Icon name="straighten" size="lg" />} title={`${MEASURE_LABEL[g.indicator]} · ${formatMeasure(g.indicator, g.value)} ${unit}`} lines={lines} onClick={() => onOpen(to.growth)} />
        })}
      </SummaryList>
    </SummarySection>
  )
  return (
    <>
      {s.empty && <p className="ped-empty ped-empty--all glass">Aún no hay nada apuntado {since}.</p>}
      {growth}

      <SummarySection title="Vacunas" empty={s.vaccines.given.length ? null : `Ninguna puesta ${since}.`}>
        <SummaryList label="Vacunas puestas">
          {s.vaccines.given.map((v) => (
            <SummaryRow key={v.date} cat="health" icon={<Icon name="syringe" size="lg" />} title={v.names.join(', ')} lines={[`${v.names.length > 1 ? 'Puestas' : 'Puesta'} el ${date(v.date)}`]} onClick={() => onOpen(to.vaccines)} />
          ))}
        </SummaryList>
      </SummarySection>
      {s.vaccines.next.length > 0 && (
        <section className="ped-section ped-section--sub">
          <h3 className="ped-section__subtitle">Las siguientes</h3>
          <SummaryList label="Las siguientes vacunas">
            {s.vaccines.next.map((v) => (
              <SummaryRow
                key={v.date}
                cat="health"
                icon={<Icon name="syringe" size="lg" />}
                title={v.names.join(', ')}
                lines={[v.date <= s.to ? `Sin apuntar · desde el ${date(v.date)}` : `A partir del ${date(v.date)}`]}
                onClick={() => onOpen(to.vaccines)}
              />
            ))}
          </SummaryList>
          <p className="ped-source">{withStop(s.vaccines.source)}</p>
        </section>
      )}

      <SummarySection
        title="Sueño"
        aside="de media"
        empty={
          'few' in sleep
            ? sleep.days === 0
              ? `No hay sueño apuntado ${since}.`
              : `Pocos datos: solo ${sleep.days} ${sleep.days === 1 ? 'día' : 'días'} con el sueño apuntado ${since} (hacen falta ${MIN_SLEEP_DAYS}).`
            : null
        }
        source={'few' in sleep ? null : `${sleep.days} días con el sueño apuntado, del ${date(s.from)} al ${date(s.to)}.`}
      >
        {!('few' in sleep) && (
          <ul className="stats glass" aria-label="Sueño de media">
            <li>
              <Stat value={formatDuration(sleep.hoursPerDay * 60)} label="de sueño al día" />
            </li>
            <li>
              <Stat value={num(sleep.napsPerDay, 1)} label={num(sleep.napsPerDay, 1) === '1' ? 'siesta al día' : 'siestas al día'} />
            </li>
            {sleep.wakesPerNight != null && (
              <li>
                <Stat value={num(sleep.wakesPerNight, 1)} label={num(sleep.wakesPerNight, 1) === '1' ? 'despertar por noche' : 'despertares por noche'} />
              </li>
            )}
          </ul>
        )}
      </SummarySection>

      <SummarySection title="Alimentos nuevos" empty={s.foods.length ? null : `Ningún alimento nuevo apuntado ${since}.`}>
        <SummaryList label="Alimentos nuevos">
          {s.foods.map((f) => (
            <SummaryRow
              key={`${f.date}-${f.name}`}
              cat="food"
              icon={<Icon name="restaurant" size="lg" />}
              title={f.name}
              lines={[[date(f.date), f.allergen ? `alérgeno: ${f.allergen.toLowerCase()}` : null].filter(Boolean).join(' · '), ...(f.reaction ? [f.reaction] : [])]}
            />
          ))}
        </SummaryList>
      </SummarySection>

      <SummarySection title="Dudas para el pediatra" empty={s.doubts.length ? null : 'No habéis marcado ninguna duda «para preguntar al pediatra».'}>
        <SummaryList label="Dudas para el pediatra">
          {s.doubts.map((d) => (
            <SummaryRow key={d.id} cat="health" icon={<Icon name="help" size="lg" />} title={d.question} lines={[]} onClick={() => onOpen(to.entry(d.id))} />
          ))}
        </SummaryList>
      </SummarySection>
    </>
  )
}
