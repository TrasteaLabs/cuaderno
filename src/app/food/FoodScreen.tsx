import { Icon } from '../../ui/icons/Icon'
import { useMemo, useState } from 'react'
import { useChild } from '../child'
import { useLiveOrFail } from '../services'
import { useNav, useParams } from '../router'
import { Screen, Section, EmptyState } from '../../ui/Screen'
import { FoodPicto } from '../../ui/FoodPicto'
import { Photo, useFiles } from '../../ui/photos'
import { isImage } from '../../store/media'
import { GuideSource } from '../guides/Guide'
import feeding from '../../content/feeding.json'
import { AVOID_LINKS } from '../../content/foodRules'
import { ageLimitLabel, ALLERGENS, CATALOG, foodAvailability, foodHistories, historyLine, isIronRich, likedLine } from '../../domain/food'
import { discrepanciesFor, foodGuide, PREP_REVIEWED_AT, PREP_SOURCES, storageGuide, type FormId, type Line } from '../../domain/foodPrep'
import { ageAt } from '../../domain/age'
import { formatCompactDate, formatShortDate, today } from '../../domain/dates'
import { REACTION_LABEL } from '../../domain/kinds'
import { to } from '../../domain/paths'
import { readChildItem, useChildSlot, writeChildItem, type ChildSlot } from '../childStorage'

/** Fuentes de las dos investigaciones (qué y cuándo; cómo): la de A1 manda porque trae la fecha. */
const SOURCES = new Map<string, { title: string; org?: string; url?: string; date?: string | null }>([
  ...feeding.sources.map((s) => [s.id, s] as const),
  ...PREP_SOURCES.map((s) => [s.id, s] as const),
])
const sourcesOf = (ids: string[]) => [...new Set(ids)].map((id) => SOURCES.get(id)).filter((s): s is NonNullable<typeof s> => !!s)

/** La forma elegida por última vez, de cada niño (017): los hermanos no comen igual. */
const FORM_KEY = 'cuaderno.alimento.forma'
function readForm(child: ChildSlot): FormId | null {
  try {
    return (readChildItem(FORM_KEY, child) as FormId | null) ?? null
  } catch {
    return null
  }
}
function saveForm(child: ChildSlot, f: FormId) {
  try {
    writeChildItem(FORM_KEY, child, f)
  } catch {
    /* sin almacenamiento: se elige cada vez */
  }
}

interface AvoidItem {
  food: string
  untilMonths: number | null
  reason: string
  note?: string
  sources: string[]
}

/**
 * Ficha de un alimento (D24): lo primero, cómo ofrecérselo según cómo come; después cómo prepararlo
 * y conservarlo; el resto, plegado; al final, sus veces. `edad` (meses) llega desde el mapa cuando se
 * mira otra etapa; si no, se usa su edad.
 */
export function FoodScreen() {
  const { id } = useParams()
  const child = useChild()
  const nav = useNav()
  const food = CATALOG.find((f) => f.id === id)
  const realMonths = child.data.born === false ? -1 : ageAt(child.data.birthDate, today()).months
  // Siempre con su edad real (D26): ya no hay etapas en el listado.
  const months = realMonths
  const { data } = useLiveOrFail(({ store }) => store.list<'food_try'>({ types: ['food_try'], childId: child.id }), [child.id], ['food_try'])
  const history = useMemo(() => (food ? foodHistories((data ?? []).filter((t) => t.data.foodId === food.id)).get(food.id) : undefined), [data, food])
  const guide = useMemo(() => (food ? foodGuide(food) : null), [food])
  const lastForm = history ? [...history.tries].reverse().find((t) => t.data.form)?.data.form : undefined
  // Su foto (A7): la del último intento que tenga alguna, como cabecera de la ficha.
  const photoTry = history ? [...history.tries].reverse().find((t) => t.data.files?.length) : undefined
  const { data: photoMetas } = useFiles(photoTry?.data.files ?? [])
  const photo = (photoMetas ?? []).find(isImage) ?? null
  // Forma: la que se elija aquí; si no, la última con que lo tomó, la última elegida en otra ficha o, al
  // principio, «con la mano» (desde el año, trocitos). Es una preferencia de pantalla, no una pauta.
  const [chosen, setFormId] = useState<FormId | null>(null)
  const slot = useChildSlot()
  const formId: FormId = chosen ?? guide?.forms.find((f) => f.label === lastForm)?.id ?? readForm(slot) ?? (months >= 12 ? 'trocitos' : 'mano')

  if (!food || !guide) {
    return (
      <Screen title="Alimento">
        <EmptyState icon={<Icon name="water_drop" size="xl" />} title="No está en el catálogo" text="Apuntadlo con el + de Alimentación." />
      </Screen>
    )
  }

  const av = foodAvailability(food, months)
  const form = guide.forms.find((f) => f.id === formId) ?? guide.forms[0]
  const allergenNames = food.allergens.map((a) => ALLERGENS.find((x) => x.id === a)?.name.split(' (')[0] ?? a)
  const links = (AVOID_LINKS[food.id] ?? []).map((n) => (feeding.avoid as AvoidItem[]).find((a) => a.food === n)).filter((a): a is AvoidItem => !!a)
  const storage = storageGuide(guide.storage)
  const discrepancies = discrepanciesFor(food.id, guide.type)
  const liked = history ? likedLine(history) : null
  const allSourceIds = [
    ...(form?.sources ?? []),
    ...guide.safety.flatMap((l) => l.sources),
    ...guide.prepare.flatMap((l) => l.sources),
    ...guide.more.flatMap((g) => g.lines.flatMap((l) => l.sources)),
    ...links.flatMap((a) => a.sources),
    ...(storage?.raw?.sources ?? []),
    ...(storage?.cooked ?? []).flatMap((l) => l.sources),
    ...discrepancies.flatMap((d) => d.sources),
  ]
  const apuntar = () => nav.push(to.create('food_try', { food: food.id, foodName: food.name }))
  // A tener en cuenta (D26): lo práctico de «Más sobre este alimento». Sin «bajo en mercurio» (tranquiliza,
  // pero no cambia lo que hacéis) ni la edad cuando ya sale arriba en «Todavía no».
  const notes = [
    ...(av.status !== 'todavia' ? links.map((a) => ({ label: 'Edad', text: avoidLine(a).text })) : []),
    ...guide.more
      .filter((g) => !(av.status === 'todavia' && g.motive === 'edad'))
      .flatMap((g) => g.lines.filter((l) => !(g.motive === 'contaminante' && /^bajo/i.test(l.text))).map((l) => ({ label: g.label, text: l.text }))),
    ...discrepancies.map((d) => ({ label: 'Las fuentes no coinciden', text: d.text })),
  ]

  return (
    <Screen
      title=""
      actions={
        <button className="icon-btn" aria-label="Apuntar que lo ha probado" onClick={apuntar}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      {photo && photoTry && (
        <button className="food-photo" onClick={() => nav.push(to.entry(photoTry.id))} aria-label={`Así se lo disteis el ${formatShortDate(photoTry.date!)}: ver ese día`}>
          <Photo file={photo} full alt="" />
          <span className="food-photo__when">Así se lo disteis · {formatShortDate(photoTry.date!)}</span>
        </button>
      )}
      <header className="food-head">
        <h1 className="page-title">{food.name}</h1>
        {(isIronRich(food) || allergenNames.length > 0) && (
          <p className="food-tags">
            {isIronRich(food) && (
              <span className="food-tag food-tag--iron">
                <Icon name="water_drop" size="sm" /> Rico en hierro
              </span>
            )}
            {allergenNames.map((a) => (
              <span key={a} className="food-tag">
                Alérgeno: {a.toLowerCase()}
              </span>
            ))}
          </p>
        )}
        <p className="food-head__her">{history ? historyLine(history, (d) => formatCompactDate(d)) : 'Sin probar'}</p>
      </header>

      {av.status === 'todavia' && (
        <div className="food-wait">
          <p className="food-wait__title">Todavía no: desde los {ageLimitLabel(av.from)}</p>
          {[...guide.more.filter((g) => g.motive === 'edad').flatMap((g) => g.lines), ...links.map(avoidLine)].map((l) => (
            <p key={l.text} className="food-wait__text">
              {l.text}
            </p>
          ))}
        </div>
      )}

      {(form || guide.safety.length > 0) && (
        <section className="offer" aria-labelledby="offer-title">
          <h2 id="offer-title" className="section__kicker">
            Cómo ofrecérselo
          </h2>
          {guide.forms.length > 1 && (
            <div className="segmented offer__forms" role="tablist" aria-label="Cómo come">
              {guide.forms.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={f.id === form?.id}
                  onClick={() => {
                    setFormId(f.id)
                    saveForm(slot, f.id)
                  }}
                >
                  {f.id === 'mano' ? 'Con la mano' : f.label}
                </button>
              ))}
            </div>
          )}
          {form ? (
            <div className="offer__card">
              {form.picto && <FoodPicto picto={form.picto} size={88} />}
              <div className="offer__body">
                {guide.forms.length === 1 && <p className="offer__form">{form.label}</p>}
                <p className="offer__text">{form.text}</p>
              </div>
            </div>
          ) : (
            guide.prepare.length > 0 && <p className="muted offer__none">Abajo está cómo prepararlo.</p>
          )}
          {guide.safety.map((l) => (
            <p key={l.text} className="offer__safety">
              <Icon name="warning" size="md" />
              <span>{l.text}</span>
            </p>
          ))}
        </section>
      )}

      {notes.length > 0 && (
        <Section kicker="A tener en cuenta">
          <ul className="food-notes">
            {notes.map((n) => (
              <li key={n.text}>
                <span className="food-notes__label">{n.label}</span>
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {guide.prepare.length > 0 && (
        <Section kicker="Cómo prepararlo">
          {guide.prepare.length === 1 ? (
            <p className="food-prepare">{guide.prepare[0].text}</p>
          ) : (
            <ul className="food-lines">
              {guide.prepare.map((l) => (
                <li key={l.text}>{l.text}</li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {storage && (storage.raw || storage.cooked.length > 0 || storage.rice.length > 0) && <StorageBlock storage={storage} />}

      <Section kicker="Registro">
        {history ? (
          <>
            {liked && <p className="food-liked">{liked}</p>}
            <ul className="list">
              {[...history.tries].reverse().map((t) => (
                <li key={t.id}>
                  <button className="row" onClick={() => nav.push(to.entry(t.id))}>
                    <span className="row__main">
                      <span className="row__title">{formatShortDate(t.date!)}</span>
                      <span className="row__sub">{[t.data.reaction ? REACTION_LABEL[t.data.reaction] : 'Falta apuntar cómo fue', t.data.form].filter(Boolean).join(' · ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">Aquí quedará cada vez que lo pruebe.</p>
        )}
        <button className={`btn ${av.status === 'todavia' ? 'btn--secondary' : 'btn--primary'} btn--block`} style={{ marginTop: 16 }} onClick={apuntar}>
          <Icon name="add" size="md" /> Apuntar que lo ha probado
        </button>
      </Section>

      <div className="food-sources">
        <GuideSource sources={sourcesOf(allSourceIds)} reviewedAt={PREP_REVIEWED_AT} />
      </div>
    </Screen>
  )
}

function avoidLine(a: AvoidItem): Line {
  return { text: `${a.food}: ${a.untilMonths != null ? `hasta los ${ageLimitLabel(a.untilMonths)}` : 'con cuidado'} (${a.reason.toLowerCase()}).${a.note ? ` ${a.note}` : ''}`, sources: a.sources }
}

/** Conservación: crudo (tabla verificada) y lo que se cocina para ella; los detalles, al tocar. */
function StorageBlock({ storage }: { storage: NonNullable<ReturnType<typeof storageGuide>> }) {
  const [open, setOpen] = useState(false)
  const cooked = storage.cooked
  const fridgeCooked = cooked.find((l) => /nevera, tomarlo en 2 días/.test(l.text))
  return (
    <Section kicker="Conservación">
      <ul className="keep">
        {storage.raw && (
          <>
            <li className="keep__row">
              <Icon name="thermometer" size="lg" />
              <span>
                <span className="keep__what">Crudo, en la nevera</span>
                <span className="keep__time">{storage.raw.fridge}</span>
              </span>
            </li>
            <li className="keep__row">
              <Icon name="ac_unit" size="lg" />
              <span>
                <span className="keep__what">Crudo, congelado</span>
                <span className="keep__time">{storage.raw.freezer}</span>
              </span>
            </li>
          </>
        )}
        {storage.rice.length > 0 ? (
          <li className="keep__row">
            <Icon name="soup_kitchen" size="lg" />
            <span>
              <span className="keep__what">Cocido, para servir</span>
              <span className="keep__time">{storage.rice[0].text}</span>
            </span>
          </li>
        ) : (
          fridgeCooked && (
            <li className="keep__row">
              <Icon name="soup_kitchen" size="lg" />
              <span>
                <span className="keep__what">Cocinado, para servir</span>
                <span className="keep__time">2 días en la nevera; lo del plato, a la basura</span>
              </span>
            </li>
          )
        )}
      </ul>
      {cooked.length > 0 && (
        <>
          <button className="link-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Ocultar' : 'Enfriar, congelar y recalentar'}
          </button>
          {open && (
            <ul className="food-lines food-lines--small">
              {cooked.map((l) => (
                <li key={l.text}>{l.text}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  )
}
