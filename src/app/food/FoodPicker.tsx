import { Icon } from '../../ui/icons/Icon'
import { useMemo, useState } from 'react'
import { useLive, useServices } from '../services'
import { CATALOG, customFoods, foodHistories, FOOD_STATUS_LABEL, searchFoods, type CatalogFood } from '../../domain/food'
import { Sheet } from '../../ui/Sheet'
import { normalizeText } from '../../store/text'

/** Elegir alimento: buscador sobre el catálogo + los personalizados, con su estado. */
export function FoodPicker({ childId, value, onChange }: { childId: string; value: { foodId: string; foodName: string }; onChange: (v: { foodId: string; foodName: string }) => void }) {
  const [open, setOpen] = useState(!value.foodName)
  const selected = CATALOG.find((f) => f.id === value.foodId)
  return (
    <div className="field">
      <span className="field__label">Alimento</span>
      <button type="button" className="input picker-btn" onClick={() => setOpen(true)}>
        {value.foodName ? <span style={{ fontSize: 'var(--fs-title-l)' }}>{value.foodName}</span> : <span className="faint">Elegir alimento…</span>}
      </button>
      {selected?.caution && (
        <p className="food-caution">
          <Icon name="warning" size="sm" /> <span>{selected.caution}</span>
        </p>
      )}
      <FoodSearchSheet open={open} onClose={() => setOpen(false)} childId={childId} onPick={(f) => (onChange({ foodId: f.id, foodName: f.name }), setOpen(false))} />
    </div>
  )
}

function FoodSearchSheet({ open, onClose, childId, onPick }: { open: boolean; onClose: () => void; childId: string; onPick: (f: CatalogFood) => void }) {
  const { store } = useServices()
  const [q, setQ] = useState('')
  const { data } = useLive(
    async ({ store }) => ({
      // De la casa (017): los alimentos propios valen para todos los hermanos.
      custom: await store.list<'food'>({ types: ['food'], order: 'asc' }),
      tries: await store.list<'food_try'>({ types: ['food_try'], childId }),
    }),
    [childId],
    ['food', 'food_try'],
  )
  const all = useMemo(() => [...CATALOG, ...customFoods(data?.custom ?? [])], [data?.custom])
  const histories = useMemo(() => foodHistories(data?.tries ?? []), [data?.tries])
  const results = searchFoods(all, q).slice(0, q ? 40 : 60)
  const exact = all.some((f) => normalizeText(f.name) === normalizeText(q))

  async function createCustom() {
    const name = q.trim()
    if (!name) return
    const e = await store.create({ type: 'food', data: { name: name[0].toUpperCase() + name.slice(1), group: 'otros', allergen: null } })
    onPick({ id: e.id, name: e.data.name, group: 'otros', allergens: [], custom: true })
  }

  return (
    <Sheet open={open} onClose={onClose} title="Alimento" full>
      <div className="search-field">
        <Icon name="search" size="md" className="faint" />
        <input className="search-field__input" placeholder="Buscar: calabacín, huevo, merluza…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      <ul className="list">
        {q.trim() && !exact && (
          <li>
            <button className="row" onClick={() => void createCustom()}>
              <span className="row__icon">
                <Icon name="add" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Añadir «{q.trim()}»</span>
                <span className="row__sub">Alimento que no está en la lista</span>
              </span>
            </button>
          </li>
        )}
        {results.map((f) => {
          const h = histories.get(f.id)
          return (
            <li key={f.id}>
              <button className="row" onClick={() => onPick(f)}>
                <span className="row__main">
                  <span className="row__title">{f.name}</span>
                  {(f.allergens.length > 0 || h) && (
                    <span className="row__sub">
                      {h ? FOOD_STATUS_LABEL[h.status] : ''}
                      {h && f.allergens.length ? ' · ' : ''}
                      {f.allergens.length > 0 ? 'Alérgeno' : ''}
                    </span>
                  )}
                </span>
                {h?.status === 'tolerado' && <Icon name="check" size="md" className="faint" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
