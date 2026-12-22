import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav, useParams, useScreenSwipe, type SwipeDir } from '../router'
import { Screen } from '../../ui/Screen'
import { Photo } from '../../ui/photos'
import { ageAt } from '../../domain/age'
import { rangeLabel } from '../../domain/album'
import { formatLongDate, today } from '../../domain/dates'
import { measurementSummary } from '../../domain/kinds'
import { altText, monthCover, monthLabel, monthOfEntry, monthRange, type MemoryEntry } from '../../domain/memories'
import type { Entry, FileMeta } from '../../domain/types'
import { Mosaic, useFileMap, useMemories } from './parts'
import { to } from '../../domain/paths'
import { photoTitle } from './photoTitle'

/** La página de un mes (D32): su foto, cómo estaba, todo lo de ese mes y cómo ha cambiado. */
export function MonthScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const n = Number(params.n)
  const birth = child.data.birthDate
  const day = today()
  const current = ageAt(birth, day).months
  const range = monthRange(birth, n)
  // Un mes que aún no ha llegado dice cuándo empieza y no ofrece hacer la foto.
  const unborn = child.data.born === false
  const future = unborn || range.from > day
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const { data: measures } = useLive(({ store }) => store.list<'measurement'>({ types: ['measurement'], childId: child.id, from: range.from, to: range.to }), [child.id, range.from], ['measurement'])
  const all = entries ?? []
  const inMonth = all.filter((e) => monthOfEntry(birth, e) === n)
  const ofMonth = all.filter((e): e is Entry<'monthly'> => e.type === 'monthly' && e.data.month === n)
  const monthly = ofMonth.find((e) => e.data.files.length > 0) ?? ofMonth[0] ?? null
  const cover = monthCover(n, inMonth)
  const coverFile = cover ? files.get(cover.fileId) : null
  const rest = inMonth.filter((e) => e.id !== monthly?.id)
  const measure = measures?.[0] ?? null
  const go = (m: number, enter?: SwipeDir) => nav.replace(to.month(m), enter)
  // Deslizar a los lados cambia de mes (SU-09).
  useScreenSwipe({ prev: n > 0 ? () => go(n - 1, 'prev') : undefined, next: n < current ? () => go(n + 1, 'next') : undefined })

  return (
    <Screen
      title=""
      actions={
        <>
          <button className="icon-btn" aria-label="Mes anterior" disabled={n <= 0} onClick={() => go(n - 1, 'prev')}>
            <Icon name="chevron_left" size="lg" />
          </button>
          <button className="icon-btn" aria-label="Mes siguiente" disabled={n >= current} onClick={() => go(n + 1, 'next')}>
            <Icon name="chevron_right" size="lg" />
          </button>
        </>
      }
    >
      <section className="month-top">
        {future ? (
          <div className="month-top__missing">
            <p className="month-top__ask">{unborn ? 'Empieza cuando nazca.' : `Empieza el ${formatLongDate(range.from)}.`}</p>
          </div>
        ) : coverFile && cover?.isMonthly ? (
          <button className="month-top__photo" onClick={() => nav.push(to.entry(monthly!.id))}>
            <Photo file={coverFile} full alt={altText(monthly!, coverFile.id, birth)} />
          </button>
        ) : (
          <div className="month-top__missing">
            {coverFile && <Photo file={coverFile} className="month-top__fallback" alt={altText(all.find((e) => e.id === cover!.entryId)!, coverFile.id, birth)} />}
            <p className="month-top__ask">{`Sin la ${photoTitle(n, null).replace('Foto', 'foto')}`}</p>
            <div className="btn-row">
              {n > 0 && (
                <button className="btn btn--primary" onClick={() => nav.push(to.camera({ mes: n }))}>
                  <Icon name="photo_camera" size="md" /> Hacerla
                </button>
              )}
              <button className="btn btn--secondary" onClick={() => nav.push(to.create('monthly', { month: n, date: range.from <= day ? range.from : day }))}>
                <Icon name="image" size="md" /> Elegir una
              </button>
            </div>
          </div>
        )}
        <div className="month-top__titles">
          <h1 className="month-top__title">{monthLabel(n)}</h1>
          <p className="month-top__range">{rangeLabel(range.from, range.to)}</p>
        </div>
      </section>

      {(monthly?.data.text || measure) && (
        <section className="section" aria-labelledby="mes-como">
          <h2 id="mes-como" className="section__kicker">
            Cómo estaba
          </h2>
          {monthly?.data.text && (
            <>
              <p className="read-text">{monthly.data.text}</p>
              {monthly.data.author && <p className="faint month-sign">{monthly.data.author}</p>}
            </>
          )}
          {measure && (
            <button className="measure-line" onClick={() => nav.push(to.entry(measure.parentId ?? measure.id))}>
              <span className="cat-icon cat-growth">
                <Icon name="straighten" size="md" />
              </span>
              <span>
                <span className="measure-line__value">{measurementSummary(measure.data)}</span>
                <span className="measure-line__date">{formatLongDate(measure.date!)}</span>
              </span>
            </button>
          )}
        </section>
      )}

      {!future && <section className="section" aria-labelledby="mes-este">
        <div className="section__head section__head--kicker">
          <h2 id="mes-este" className="section__kicker">
            Este mes
          </h2>
          <span className="faint">{rest.length ? `${rest.length} ${rest.length === 1 ? 'recuerdo' : 'recuerdos'}` : ''}</span>
        </div>
        {rest.length ? (
          <Mosaic entries={rest} files={files} birth={birth} />
        ) : (
          <div className="quiet-empty">
            <p className="muted">Aún no hay nada.</p>
            <button className="btn btn--secondary" onClick={() => nav.push(to.create('note', { date: range.to < day ? range.from : undefined }))}>
              Apuntar un momento
            </button>
          </div>
        )}
      </section>}

      {monthly && coverFile && <Changes n={n} monthly={monthly} coverFile={coverFile} all={all} files={files} />}
    </Screen>
  )
}

/** «Así ha cambiado»: la foto de este mes junto a la de otro, con un deslizador. */
function Changes({ n, coverFile, all, files }: { n: number; monthly: Entry<'monthly'>; coverFile: FileMeta; all: MemoryEntry[]; files: Map<string, FileMeta> }) {
  const earlier = all
    .filter((e): e is Entry<'monthly'> => e.type === 'monthly' && e.data.month < n && e.data.files.length > 0)
    .sort((a, b) => b.data.month - a.data.month)
  const options = [earlier[0], earlier[earlier.length - 1]].filter((x, i, arr) => x && arr.indexOf(x) === i)
  const [againstId, setAgainst] = useState<string | null>(null)
  const against = options.find((o) => o.id === againstId) ?? options[0]
  if (!against) return null
  const fileId = against.data.coverFileId && against.data.files.includes(against.data.coverFileId) ? against.data.coverFileId : against.data.files[0]
  const before = files.get(fileId)
  if (!before) return null
  return (
    <section className="section" aria-labelledby="mes-cambio">
      <h2 id="mes-cambio" className="section__kicker">
        Así ha cambiado
      </h2>
      <CompareSlider before={before} after={coverFile} beforeLabel={monthLabel(against.data.month)} afterLabel={monthLabel(n)} />
      {options.length > 1 && (
        <div className="chips compare-with" role="group" aria-label="Comparar con">
          {options.map((o) => (
            <button key={o.id} className="chip" aria-pressed={o.id === against.id} onClick={() => setAgainst(o.id)}>
              {o === earlier[0] ? 'El mes anterior' : monthLabel(o.data.month)}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/** Dos fotos superpuestas; un deslizador (también con teclado y TalkBack) descubre la de después. */
function CompareSlider({ before, after, beforeLabel, afterLabel }: { before: FileMeta; after: FileMeta; beforeLabel: string; afterLabel: string }) {
  const [pos, setPos] = useState(50)
  return (
    <div className="compare">
      <div className="compare__stage" role="img" aria-label={`Fotos de dos edades, ${beforeLabel} y ${afterLabel}, una junto a otra`}>
        <Photo file={before} full className="compare__img" />
        <div className="compare__after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
          <Photo file={after} full className="compare__img" />
        </div>
        <span className="compare__line" style={{ left: `${pos}%` }} aria-hidden />
        <span className="media-badge media-badge--left compare__tag">{beforeLabel}</span>
        <span className="media-badge compare__tag compare__tag--right">{afterLabel}</span>
      </div>
      <label className="compare__control">
        <span className="visually-hidden">Cuánto se ve de cada foto</span>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} />
      </label>
      <div className="btn-row compare__buttons">
        <button className="btn btn--secondary" onClick={() => setPos(100)}>
          {beforeLabel}
        </button>
        <button className="btn btn--secondary" onClick={() => setPos(0)}>
          {afterLabel}
        </button>
      </div>
    </div>
  )
}
