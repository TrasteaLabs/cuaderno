import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { addDays, addMonths, formatCompactDate, formatMonthYear, MONTHS, today } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { readSleeps } from '../../domain/sleepKinds'
import { useNav } from '../router'
import { buildTimeline } from '../timeline/buildTimeline'
import { TimelineMonths } from '../timeline/TimelineMonths'
import { CATEGORY_LABEL, TIMELINE_TYPES, type Category } from '../../domain/kinds'
import { EmptyState } from '../../ui/Screen'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { TabHeader } from '../../ui/TabHeader'
import { JumpSheet } from '../../ui/JumpSheet'
import { Row } from '../../ui/rows'
import { keep, READ_FAILED } from '../../ui/text'
import { useCapture } from '../capture/context'
import { useFeedback } from '../../ui/feedback'
import { useToday } from '../../ui/clock'
import { to } from '../../domain/paths'
import { readDiarioPrefs, writeDiarioPrefs, type DiarioPrefs } from './diarioPrefs'
import { useChildSlot } from '../childStorage'

const FILTERS: Category[] = ['memory', 'health', 'growth', 'food', 'sleep', 'papers']
const PAGE = 150
/** Lo que se pagina: todo menos el sueño, que se carga aparte y se resume en una línea por día. */
const PAST_TYPES = TIMELINE_TYPES.filter((t) => t !== 'sleep')

/** Los meses del nacimiento a hoy (`YYYY-MM`), para «Ir a un mes». */
function monthsSince(birth: IsoDate, day: IsoDate): string[] {
  const keys: string[] = []
  for (let d = `${birth.slice(0, 7)}-01`; d.slice(0, 7) <= day.slice(0, 7); d = addMonths(d, 1)) keys.push(d.slice(0, 7))
  return keys
}
const monthValue = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1
const monthKey = (value: number) => `${Math.floor(value / 12)}-${String((value % 12) + 1).padStart(2, '0')}`

/** El mes pintado dentro del Diario; si no hay (nada apuntado ese mes, o el filtro lo deja fuera), el más cercano por debajo. */
function findMonth(root: HTMLElement | null, key: string): HTMLElement | null {
  const all = [...(root?.querySelectorAll<HTMLElement>('[data-month]') ?? [])]
  return all.find((el) => el.dataset.month! <= key) ?? all[all.length - 1] ?? null
}

/** Baja hasta el mes y le da el foco: con lector de pantalla o teclado, se sigue desde ahí. */
function showMonth(el: HTMLElement | null | undefined) {
  if (!el) return
  el.scrollIntoView({ block: 'start' })
  // En el siguiente fotograma: al cerrarse, la hoja devuelve el foco al botón que la abrió.
  requestAnimationFrame(() => el.querySelector<HTMLElement>('.tl-month__head')?.focus({ preventScroll: true }))
}

export function DiarioScreen() {
  const child = useChild()
  const nav = useNav()
  const capture = useCapture()
  const { store } = useServices()
  const { toast } = useFeedback()
  const slot = useChildSlot()
  const [prefs, setPrefs] = useState(() => readDiarioPrefs(slot))
  const { filter, hideSleep } = prefs
  const setPref = (patch: Partial<DiarioPrefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch }
      writeDiarioPrefs(slot, next)
      return next
    })
  const [limit, setLimit] = useState(PAGE)
  const [jumpOpen, setJumpOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  // El mes al que se va mientras se carga lo que falta hasta él.
  const target = useRef<{ key: string; limit: number } | null>(null)

  const { data, loading, error } = useLive(
    async ({ store }) => {
      // El diario es lo que ya ha pasado; las citas futuras van aparte, arriba, en una línea.
      const day = today()
      const top = await store.list({ types: PAST_TYPES, childId: child.id, topLevel: true, to: day, limit: limit + 1 })
      const future = await store.list<'health'>({ types: ['health'], childId: child.id, topLevel: true, from: addDays(day, 1), order: 'asc' })
      const kids = await store.list({ parentIn: top.slice(0, limit).map((e) => e.id) })
      const entries = [...top.slice(0, limit), ...kids]
      const more = top.length > limit
      // Sin el sueño, ni se consulta.
      // Con la víspera del día más antiguo, para que su madrugada se lea con su noche (D111); después, solo los de la página.
      const from = more ? (top[limit - 1].date ?? undefined) : undefined
      const sleep = hideSleep ? [] : readSleeps(await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: from && addDays(from, -1) })).filter((s) => !from || (s.date ?? '') >= from)
      return { entries, more, sleep, future, limit }
    },
    [child.id, limit, hideSleep],
    hideSleep ? [...PAST_TYPES, 'file'] : [...TIMELINE_TYPES, 'file'],
  )

  const months = data ? buildTimeline(data.entries, data.sleep, data.more ? null : child, filter) : []

  // Carga más al acercarse al final. Con cada página se vuelve a mirar: si con el filtro no trae nada, el final sigue a la
  // vista y no avisaría otra vez.
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !data?.more) return
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setLimit((l) => l + PAGE), { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [data?.more, data?.limit])

  // Al volver con un filtro recordado, su chip a la vista (sin animación): la barra se desplaza en horizontal.
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = bar.current
    const on = el?.querySelector<HTMLElement>('.chip[aria-pressed="true"]')
    if (!el || !on) return
    const left = on.getBoundingClientRect().left - el.getBoundingClientRect().left
    if (left + on.offsetWidth > el.clientWidth) el.scrollLeft = left - parseFloat(getComputedStyle(el).paddingLeft)
  }, [])

  /** Baja al mes elegido o, si no tiene nada que enseñar (o el filtro lo deja fuera), al anterior, y lo dice. */
  const arrive = (key: string) => {
    const el = findMonth(root.current, key)
    const shown = el?.dataset.month
    if (shown && shown !== key) toast(`En ${formatMonthYear(`${key}-01`)} no hay nada que enseñar: este es ${formatMonthYear(`${shown}-01`)}`)
    showMonth(el)
  }

  // Ya está cargado el mes al que se iba: se baja hasta él.
  useEffect(() => {
    const t = target.current
    if (!t || !data || data.limit < t.limit) return
    target.current = null
    arrive(t.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando llega la página que lo trae; arrive lee lo pintado
  }, [data])

  const day = useToday()
  const jumpMonths = child.data.born !== false ? monthsSince(child.data.birthDate, day) : []
  const goToMonth = async (key: string) => {
    const here = root.current?.querySelector<HTMLElement>(`[data-month="${key}"]`)
    if (here) return showMonth(here)
    if (data?.more) {
      // Cuántos hay de ese mes a hoy, contados en SQL: la página crece hasta él y una más por debajo.
      const needed = (await store.count({ types: PAST_TYPES, childId: child.id, topLevel: true, from: `${key}-01`, to: day })) + PAGE
      if (needed > limit) {
        target.current = { key, limit: needed }
        setLimit(needed)
        return
      }
    }
    arrive(key)
  }

  const future = data && (filter === null || filter === 'health') ? data.future : []
  const empty = data && months.length === 0 && !data.more
  // Con el filtro «Sueño» y sin el sueño, lo explica el vacío; si no, una línea arriba (el chip puede quedar fuera de la vista).
  const sleepExplained = empty && hideSleep && filter === 'sleep'

  return (
    <div ref={root}>
      <TabHeader
        title="Diario"
        actions={
          <>
            {jumpMonths.length > 1 && (
              <button className="icon-btn" aria-label="Ir a un mes" aria-haspopup="dialog" onClick={() => setJumpOpen(true)}>
                <Icon name="history" size="lg" />
              </button>
            )}
            <button className="icon-btn" aria-label="Calendario" onClick={() => nav.push(to.calendar())}>
              <Icon name="calendar_today" size="lg" />
            </button>
            <button className="icon-btn" aria-label="Buscar" onClick={() => nav.push(to.search)}>
              <Icon name="search" size="lg" />
            </button>
          </>
        }
      />
      <div className="screen__body" aria-busy={!data || loading || undefined}>
        <div ref={bar} className="chips chips--scroll diario__filters" role="group" aria-label="Filtrar">
          <button className="chip" aria-pressed={filter === null} onClick={() => setPref({ filter: null })}>
            Todo
          </button>
          {FILTERS.map((f) => (
            <button key={f} className={`chip cat-${f}`} aria-pressed={filter === f} onClick={() => setPref({ filter: filter === f ? null : f })}>
              {CATEGORY_LABEL[f]}
            </button>
          ))}
          <span className="diario__filters-sep" aria-hidden />
          <button className="chip" aria-pressed={hideSleep} onClick={() => setPref({ hideSleep: !hideSleep })}>
            Sin el sueño
          </button>
        </div>

        {hideSleep && !sleepExplained && (
          <p className="diario__without">
            <span>Sin el sueño</span>
            <button className="link-btn" onClick={() => setPref({ hideSleep: false })}>
              Verlo con el sueño
            </button>
          </p>
        )}

        {/* La tortuga (005) se apoya en el primer grupo: «Próximas citas» o, si no hay, el primer día (debajo de su mes). */}
        {future.length > 0 && (
          <TurtlePerch screen="diario">
          <ul className="list diario-future" aria-label="Próximas citas">
            <Row
              title={`${future.length} ${future.length === 1 ? 'cita prevista' : 'citas previstas'}`}
              sub={`${future.length === 1 ? 'El' : 'La primera, el'} ${keep(formatCompactDate(future[0].date!))} · ${keep(future[0].data.title || 'Cita')}`}
              onClick={() => nav.push(to.calendar({ dia: future[0].date! }))}
            />
          </ul>
          </TurtlePerch>
        )}

        {/* El error, en cristal como el de Hoy; mientras carga, la forma de lo que viene (encargo 003). */}
        {!!error && !data && (
          <div className="diario__error glass" role="alert">
            <Icon name="error" size="lg" />
            <p>No se ha podido leer el diario. {READ_FAILED}</p>
          </div>
        )}
        {!error && (!data || (data.more && months.length === 0)) && <DiarioSkeletons />}

        {sleepExplained ? (
          <EmptyState
            icon={<Icon name="nights_stay" size="xl" />}
            title="Estáis viendo el Diario sin el sueño"
            action={
              <button className="btn btn--secondary" onClick={() => setPref({ hideSleep: false })}>
                Verlo con el sueño
              </button>
            }
          />
        ) : (
          empty && (
            <EmptyState
              icon={<Icon name="menu_book" size="xl" />}
              title={filter ? `Nada en ${CATEGORY_LABEL[filter].toLowerCase()} todavía` : 'El diario empieza aquí'}
              text={filter ? (future.length > 0 ? 'Aparecerá aquí cuando pase.' : 'Aún no hay nada de este tipo.') : 'Lo que apuntéis queda aquí.'}
              action={
                <button className="btn btn--primary" onClick={capture.open}>
                  Apuntar algo
                </button>
              }
            />
          )
        )}

        {future.length > 0 || months.length === 0 ? (
          <TimelineMonths months={months} birth={child.data.birthDate} />
        ) : (
          <TurtlePerch screen="diario">
            <TimelineMonths months={months} birth={child.data.birthDate} />
          </TurtlePerch>
        )}
        <div ref={sentinel} className="diario__sentinel" />
      </div>

      <JumpSheet
        open={jumpOpen}
        onClose={() => setJumpOpen(false)}
        title="Ir a un mes"
        items={jumpMonths.map((k) => ({ value: monthValue(k), label: MONTHS[Number(k.slice(5, 7)) - 1].slice(0, 3), name: formatMonthYear(`${k}-01`) }))}
        groups={[...new Set(jumpMonths.map((k) => k.slice(0, 4)))].reverse().map((y) => ({ label: y, values: jumpMonths.filter((k) => k.startsWith(y)).map(monthValue) }))}
        current={monthValue(day.slice(0, 7))}
        onPick={(v) => void goToMonth(monthKey(v))}
      />
    </div>
  )
}

/** Mientras carga: un mes con sus días (la forma de lo que viene), quieto y sin texto de espera, como Hoy. */
function DiarioSkeletons() {
  return (
    <div className="diario__skeletons" aria-hidden="true">
      <span className="skeleton diario__skeleton-month" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="diario__skeleton glass">
          <span className="skeleton diario__skeleton-rail" />
          <span className="diario__skeleton-lines">
            <span className="skeleton" />
            <span className="skeleton" />
          </span>
        </div>
      ))}
    </div>
  )
}
