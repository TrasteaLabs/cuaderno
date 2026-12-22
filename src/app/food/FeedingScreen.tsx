import { Icon } from '../../ui/icons/Icon'
import { useMemo, useState } from 'react'
import { useChild } from '../child'
import { useLiveOrFail } from '../services'
import { useNav } from '../router'
import { useTabSwipe } from '../tabSwipe'
import { Screen, Section } from '../../ui/Screen'
import {
  ageLimitLabel,
  ALLERGENS,
  AVAILABILITY_LABEL,
  CATALOG,
  COMPLEMENTARY_START,
  FOOD_GROUPS,
  FOOD_STATUS_LABEL,
  foodAvailability,
  foodHistories,
  historyLine,
  isIronRich,
  searchFoods,
  type CatalogFood,
  type FoodHistory,
  type FoodStatus,
} from '../../domain/food'
import { ALLERGEN_LIST, matchesAllergen } from '../../domain/foodPrep'
import { ageAt } from '../../domain/age'
import { formatCompactDate, today } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { to } from '../../domain/paths'
import { TurtlePerch } from '../assistant/TurtlePerch'

const STATUS_ORDER: FoodStatus[] = ['diagnosticada', 'reaccion', 'en_observacion', 'tolerado']
/** Fechas en listas: «3 mar», con el año solo si no es el actual. */
const fmtDay = (d: string) => formatCompactDate(d as IsoDate)
type Tab = 'pendientes' | 'probados'

/**
 * Alimentación (D26): el registro de lo que ha probado, no una guía. Arriba, el buscador; después,
 * «Sin probar» (por defecto) y «Probados», con filtro por grupo. La edad solo aparece como excepción
 * («todavía no · desde…»), calculada con su edad real: el conjunto de alimentos no cambia por etapa.
 * La guía por edad (con «qué evitar») está en un apartado aparte, al final.
 */
export function FeedingScreen() {
  const child = useChild()
  const nav = useNav()
  const months = child.data.born === false ? -1 : ageAt(child.data.birthDate, today()).months
  const { data } = useLiveOrFail(({ store }) => store.list<'food_try'>({ types: ['food_try'], childId: child.id }), [child.id], ['food_try'])
  const histories = useMemo(() => foodHistories(data ?? []), [data])
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('pendientes')
  const [group, setGroup] = useState<string | null>(null)
  const searching = q.trim() !== ''
  // Sin probar y probados, deslizando a los lados (AN-06); mientras se busca, no.
  const pane = useTabSwipe(['pendientes', 'probados'] as const, tab, setTab, !searching)
  const openFood = (f: CatalogFood) => nav.push(to.food(f.id))
  const openHistory = (h: FoodHistory) => {
    const f = CATALOG.find((x) => x.id === h.foodId)
    // Los alimentos propios (fuera del catálogo) no tienen ficha: se abre su último registro.
    if (f) openFood(f)
    else nav.push(to.entry(h.tries[h.tries.length - 1].id))
  }
  const untried = CATALOG.filter((f) => !histories.has(f.id))
  const tried = [...histories.values()]

  return (
    <Screen
      title="Alimentación"
      actions={
        <button className="icon-btn" aria-label="Apuntar alimento" onClick={() => nav.push(to.create('food_try'))}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">Alimentación</h1>

      <label className="search-field search-field--bar food-search">
        <Icon name="search" size="md" />
        <input className="search-field__input" type="search" placeholder="Buscar un alimento" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar un alimento" />
      </label>

      {/* La tortuga (005) se apoya por debajo del buscador y del selector: en el resumen de alérgenos si sale; si no, en
          la lista (los de la pestaña o los resultados de la búsqueda). */}
      {searching ? (
        <TurtlePerch screen="alimentacion">
          <FoodSearchResults q={q} months={months} histories={histories} onOpen={openFood} onOpenHistory={openHistory} />
        </TurtlePerch>
      ) : (
        <>
          <div className="segmented" role="tablist" aria-label="Alimentos">
            <button role="tab" aria-selected={tab === 'pendientes'} onClick={() => pane.select('pendientes')}>
              Sin probar · {untried.length}
            </button>
            <button role="tab" aria-selected={tab === 'probados'} onClick={() => pane.select('probados')}>
              Probados · {tried.length}
            </button>
          </div>

          <div key={tab} className={pane.cls}>
          {tab === 'pendientes' ? (
            <>
              {months >= 4 && (
                <TurtlePerch screen="alimentacion">
                  <AllergenSummary histories={histories} months={months} onOpen={openFood} />
                </TurtlePerch>
              )}
              <div className="chips chips--scroll" role="toolbar" aria-label="Grupo">
                <button className="chip" aria-pressed={group === null} onClick={() => setGroup(null)}>
                  Todos
                </button>
                {FOOD_GROUPS.map((g) => (
                  <button key={g.id} className="chip" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
                    {g.label}
                  </button>
                ))}
              </div>
              {months >= 4 ? (
                <UntriedList foods={untried.filter((f) => !group || f.group === group)} months={months} onOpen={openFood} />
              ) : (
                <TurtlePerch screen="alimentacion">
                  <UntriedList foods={untried.filter((f) => !group || f.group === group)} months={months} onOpen={openFood} />
                </TurtlePerch>
              )}
            </>
          ) : (
            <TurtlePerch screen="alimentacion">
              <Tried histories={histories} onOpen={openHistory} />
            </TurtlePerch>
          )}
          </div>

          <Section>
            <ul className="list group">
              <li>
                <button className="row" onClick={() => nav.push(to.feedingGuide)}>
                  <span className="row__icon">
                    <Icon name="auto_stories" size="md" />
                  </span>
                  <span className="row__main">
                    <span className="row__title">Guía de alimentación</span>
                    <span className="row__sub">Qué evitar y cuándo</span>
                  </span>
                  <Icon name="chevron_right" size="md" className="faint" />
                </button>
              </li>
            </ul>
          </Section>
        </>
      )}
    </Screen>
  )
}

/** Lo que le falta por probar en una frase: solo lo que importa (todavía no, con cuidado, hierro, alérgeno). */
function untriedNote(f: CatalogFood, months: number, inList = false): string {
  const av = foodAvailability(f, Math.max(months, 0))
  const allergen = f.allergens.map((a) => ALLERGENS.find((x) => x.id === a)?.name.split(' (')[0]).filter(Boolean)[0]
  return [
    // En la lista, antes de los 6 meses, la edad común se dice una vez arriba.
    av.status === 'todavia' ? (inList && months < COMPLEMENTARY_START && av.from === COMPLEMENTARY_START ? null : `Todavía no · desde los ${ageLimitLabel(av.from)}`) : av.status !== 'puede' ? AVAILABILITY_LABEL[av.status] : null,
    av.status !== 'todavia' && isIronRich(f) ? 'rico en hierro' : null,
    allergen ? `alérgeno: ${allergen.toLowerCase()}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
    .replace(/^./, (c) => c.toUpperCase())
}

/**
 * Sin probar, en orden alfabético. Lo que todavía no puede tomar va al final, con su edad. Antes de
 * los 6 meses todo está en «todavía no», así que no se separa.
 */
function UntriedList({ foods, months, onOpen }: { foods: CatalogFood[]; months: number; onOpen: (f: CatalogFood) => void }) {
  const status = (f: CatalogFood) => foodAvailability(f, Math.max(months, 0))
  const now = foods.filter((f) => months < 6 || status(f).status !== 'todavia').sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const later = months < 6 ? [] : foods.filter((f) => status(f).status === 'todavia').sort((a, b) => status(a).from - status(b).from || a.name.localeCompare(b.name, 'es'))
  if (!foods.length) return <p className="muted">Los ha probado todos.</p>
  const row = (f: CatalogFood) => {
    const st = status(f).status
    return (
      <li key={f.id}>
        <button className="row" onClick={() => onOpen(f)}>
          <span className={`food-map__badge is-${st}`} aria-hidden />
          <span className="row__main">
            <span className="row__title">{f.name}</span>
            {untriedNote(f, months, true) && <span className="row__sub">{untriedNote(f, months, true)}</span>}
          </span>
        </button>
      </li>
    )
  }
  return (
    <>
      {months < COMPLEMENTARY_START && <p className="ficha-group__title">Todavía no · desde los {ageLimitLabel(COMPLEMENTARY_START)}</p>}
      <ul className="list group food-list">{now.map(row)}</ul>
      {later.length > 0 && (
        <>
          <p className="ficha-group__title food-list__later">Todavía no</p>
          <ul className="list group food-list">{later.map(row)}</ul>
        </>
      )}
    </>
  )
}

/**
 * Resultados de la búsqueda en una sola lista, de más a menos parecido («pan» antes que «panga»), con
 * lo que ha probado o, si no, lo que importa de ese alimento a su edad.
 */
function FoodSearchResults({ q, months, histories, onOpen, onOpenHistory }: { q: string; months: number; histories: Map<string, FoodHistory>; onOpen: (f: CatalogFood) => void; onOpenHistory: (h: FoodHistory) => void }) {
  // Y los propios que ya ha probado, como en «Probados»: no están en el catálogo.
  const own = [...histories.values()].filter((h) => !CATALOG.some((f) => f.id === h.foodId)).map((h): CatalogFood => ({ id: h.foodId, name: h.foodName, group: 'otros', allergens: [], custom: true }))
  const foods = searchFoods([...CATALOG, ...own], q)
  if (!foods.length) return <p className="muted food-search__empty">Ningún alimento con «{q.trim()}».</p>
  return (
    <ul className="list group food-search__list">
      {foods.map((f) => {
        const h = histories.get(f.id)
        const note = h ? historyLine(h, fmtDay) : untriedNote(f, months) || 'Sin probar'
        return (
          <li key={f.id}>
            <button className="row" onClick={() => (h ? onOpenHistory(h) : onOpen(f))}>
              {h ? <span className={`food-dot is-${h.status}`} aria-hidden /> : <span className={`food-map__badge is-${foodAvailability(f, Math.max(months, 0)).status}`} aria-hidden />}
              <span className="row__main">
                <span className="row__title">{f.name}</span>
                <span className="row__sub">{note}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Lo que ya ha probado, agrupado por lo anotado (D23: hechos, no diagnósticos). */
function Tried({ histories, onOpen }: { histories: Map<string, FoodHistory>; onOpen: (h: FoodHistory) => void }) {
  const list = [...histories.values()]
  if (!list.length) return <p className="muted">Sin alimentos apuntados.</p>
  return (
    <>
      <p className="muted food-tried__note">Es lo que habéis apuntado, no indica si tiene alergia.</p>
      {STATUS_ORDER.map((st) => {
        const items = list.filter((h) => h.status === st).sort((a, b) => (b.last ?? '').localeCompare(a.last ?? ''))
        if (!items.length) return null
        return (
          <div key={st} className="tried-group">
            <p className="ficha-group__title">{FOOD_STATUS_LABEL[st]}</p>
            <ul className="list group">
              {items.map((h) => (
                <li key={h.foodId}>
                  <button className="row" onClick={() => onOpen(h)}>
                    <span className={`food-dot is-${h.status}`} aria-hidden />
                    <span className="row__main">
                      <span className="row__title">{h.foodName}</span>
                      <span className="row__sub">{historyLine(h, fmtDay)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </>
  )
}

/**
 * Alérgenos que se introducen (D23): una fila plegada («6 de 12») que se abre en la lista del NHS,
 * con cuáles ha probado, desde cuándo y la última vez. Sin calendario por etapas.
 */
function AllergenSummary({ histories, months, onOpen }: { histories: Map<string, FoodHistory>; months: number; onOpen: (f: CatalogFood) => void }) {
  const [open, setOpen] = useState(false)
  const rows = ALLERGEN_LIST.map((item) => {
    const hs = [...histories.values()].filter((h) => {
      const f = CATALOG.find((x) => x.id === h.foodId)
      return !!f && matchesAllergen(item, f)
    })
    const first = hs.reduce<FoodHistory | null>((a, h) => (!a || (h.first ?? '') < (a.first ?? '') ? h : a), null)
    const last = hs.reduce<string | null>((a, h) => (!a || (h.last ?? '') > a ? h.last : a), null)
    const noticed = hs.find((h) => h.status === 'reaccion' || h.status === 'diagnosticada')
    const preferred = (item.prefer ?? []).map((id) => CATALOG.find((f) => f.id === id)).find((f) => !!f)
    const example = preferred ?? CATALOG.find((f) => matchesAllergen(item, f) && foodAvailability(f, Math.max(months, 6)).status !== 'todavia')
    return { item, first, last, noticed, example }
  })
  const done = rows.filter((r) => r.first).length
  return (
    <section className="allergen-summary">
      <button className="disclosure" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>
          Alérgenos que se introducen <span className="faint">· {done} de {rows.length}</span>
        </span>
        <Icon name="expand_more" size="md" className={open ? 'icon--turned' : undefined} />
      </button>
      {open && (
        <>
          <p className="muted allergen-summary__intro">Desde los 6 meses, aproximadamente.</p>
          <ul className="list group allergen-list">
            {rows.map(({ item, first, last, noticed, example }) => {
              const target = first ? CATALOG.find((f) => f.id === first.foodId) : example
              const sub = first
                ? noticed
                  ? historyLine(noticed, fmtDay)
                  : `Desde el ${fmtDay(first.first!)} (${first.foodName.toLowerCase()})${last && last !== first.first ? ` · la última, el ${fmtDay(last)}` : ''}`
                : [item.priority ? 'Sin probar · mejor no retrasarlo' : 'Sin probar', item.note].filter(Boolean).join(' · ')
              return (
                <li key={item.id}>
                  <button className="row" onClick={() => target && onOpen(target)} disabled={!target}>
                    <span className={`allergen-mark ${first ? (noticed ? 'is-noticed' : 'is-done') : ''}`} aria-hidden>
                      {first ? <Icon name="check" size="sm" /> : null}
                    </span>
                    <span className="row__main">
                      <span className="row__title">{item.label}</span>
                      <span className="row__sub">{sub}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
