import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { useFeedback } from '../../ui/feedback'
import { AudioPlayer, Photo, useFiles } from '../../ui/photos'
import { PhotoViewer } from '../../ui/PhotoViewer'
import { Switch } from '../../ui/Switch'
import { haptic } from '../../native/haptics'
import { formatAge } from '../../domain/age'
import { formatLongDate, today, weekday } from '../../domain/dates'
import { altText, isLetter, isSealed, memoryFields, memoryFiles, monthLabel, monthOf, type MemoryEntry } from '../../domain/memories'
import { photoTitle } from './photoTitle'
import type { Entry, FileMeta } from '../../domain/types'
import { mediaPath } from '../../store/files'
import { isAudio, isVisual } from '../../store/media'
import { interviewAnswers, memoryTitle } from './parts'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { DEVELOPMENT_REVIEWED_AT, DEVELOPMENT_SOURCES, motorWindowOf } from '../../domain/development'
import { to } from '../../domain/paths'

const decimal = (n: number) => String(n).replace('.', ',')

const META_SHARE_OK = 'share_outside_ok'

/**
 * Detalle de un recuerdo (D32): arriba, qué es y su título, para saber qué recuerdo se ha abierto;
 * después, sus fotos a todo el ancho con su pie, y el texto en tamaño de lectura, con quién, dónde y
 * quién lo apuntó.
 */
export function MemoryEntryView({ e }: { e: MemoryEntry }) {
  const child = useChild()
  const nav = useNav()
  const services = useServices()
  const { toast, confirm } = useFeedback()
  const birth = child.data.birthDate
  const f = memoryFields(e)
  const { data: metas } = useFiles(memoryFiles(e))
  const visuals = (metas ?? []).filter(isVisual)
  const audios = (metas ?? []).filter(isAudio)
  const [viewer, setViewer] = useState<number | null>(null)
  // Las miniaturas, para que el visor salga de ellas y vuelva a ellas (D64).
  const thumbs = useRef<(HTMLElement | null)[]>([])
  const day = today()
  const sealed = isSealed(e, day)
  const month = e.type === 'monthly' ? e.data.month : e.date && e.date >= birth ? monthOf(birth, e.date) : null
  const motor = e.type === 'milestone' ? motorWindowOf(e.data.suggestionId) : null
  const kicker = e.type === 'monthly' ? 'Foto del mes' : e.type === 'milestone' ? 'Hito' : e.type === 'interview' ? 'Entrevista de cumpleaños' : isLetter(e) ? (sealed ? 'Carta cerrada' : 'Carta') : 'Momento'
  const showTitle = !(e.type === 'note' && !e.data.title && !e.data.letter)
  const { data: monthly } = useLive(
    async ({ store }) => (month != null ? ((await store.list<'monthly'>({ types: ['monthly'], childId: child.id })).find((m) => m.data.month === month) ?? null) : null),
    [child.id, month],
    ['monthly'],
  )
  const update = (patch: Record<string, unknown>) => services.store.update(e.id, { data: { ...e.data, ...patch } as never })

  async function share() {
    if (!(await services.store.getMeta(META_SHARE_OK))) {
      const ok = await confirm({ title: 'Compartir fuera de Cuaderno', text: 'Las fotos salen del móvil sin cifrar, a la app que elijáis. Cuaderno ya no las controla.', confirm: 'Entendido, compartir', cancel: 'Cancelar' })
      if (!ok) return
      await services.store.setMeta(META_SHARE_OK, '1')
    }
    const text = [memoryTitle(e), e.type === 'interview' ? '' : e.data.text].filter(Boolean).join('\n\n')
    const uris = (await Promise.all(visuals.concat(audios).map((m) => services.files.nativeUri(mediaPath(m.id, m.ext))))).filter((u): u is string => !!u)
    try {
      if (Capacitor.isNativePlatform()) {
        const { Share } = await import('@capacitor/share')
        await Share.share({ title: memoryTitle(e), text, files: uris.length ? uris : undefined, dialogTitle: 'Compartir' })
      } else if (navigator.share) await navigator.share({ title: memoryTitle(e), text })
      else toast('Compartir funciona en el móvil')
    } catch {
      // Cancelado.
    }
  }

  async function makeMonthly(file: FileMeta) {
    if (month == null) return
    haptic()
    if (monthly) {
      const files = monthly.data.files.includes(file.id) ? monthly.data.files : [...monthly.data.files, file.id]
      await services.store.update<'monthly'>(monthly.id, { data: { ...monthly.data, files, coverFileId: file.id } })
    } else {
      await services.store.create({ type: 'monthly', childId: child.id, date: e.date, data: { month, files: [file.id], ...(f.author ? { author: f.author } : {}) } })
    }
    toast(`Es la ${photoTitle(month, null).replace('Foto', 'foto')}`)
  }

  /**
   * Un hito que no es del desarrollo (D56) pasa a ser un momento: el mismo día, texto, fotos y
   * detalles en un momento nuevo, y el hito a la papelera. Las fotos no se tocan: las usa el momento.
   */
  async function toMoment(m: Entry<'milestone'>) {
    const ok = await confirm({ title: 'Pasar a Momentos', text: `«${m.data.title}» pasará de Su desarrollo a Momentos.`, confirm: 'Pasar a Momentos', cancel: 'Dejarlo como hito' })
    if (!ok) return
    const { suggestionId: _s, details, ...rest } = m.data
    const extra = (details ?? []).filter((d) => d.label || d.value).map((d) => [d.label, d.value].filter(Boolean).join(': '))
    const text = [rest.text, ...extra].filter(Boolean).join('\n')
    const note = await services.store.create({ type: 'note', childId: m.childId, date: m.date, time: m.time, data: { ...rest, ...(text ? { text } : {}) } })
    await services.store.remove(m.id)
    haptic()
    nav.replace(to.entry(note.id))
    toast('Ahora está en Momentos')
  }

  async function openEarly() {
    const ok = await confirm({ title: '¿Abrir la carta antes de tiempo?', text: `Estaba cerrada hasta el ${formatLongDate((e as Entry<'note'>).data.openOn!)}.`, confirm: 'Abrirla', cancel: 'Dejarla cerrada' })
    if (ok) await update({ openedEarly: new Date().toISOString() })
  }

  if (sealed) {
    const l = e as Entry<'note'>
    return (
      <article className="memory memory--sealed">
        <div className="sealed">
          <svg width="88" height="66" viewBox="0 0 72 54" aria-hidden className="sealed__env">
            <rect x="2" y="2" width="68" height="50" rx="6" />
            <path d="M4 6l32 24L68 6" />
            <circle cx="36" cy="31" r="7" />
          </svg>
          <p className="kicker-memory">
            <Icon name="lock" size="sm" /> Carta cerrada
          </p>
          <h1 className="memory__title memory__title--letter">{l.data.title || 'Carta'}</h1>
          <p className="muted">
            {l.data.author ? `La escribió ${l.data.author.toLowerCase()}` : 'Escrita'} el {formatLongDate(l.date!)}.
            <br />
            Se abre el {formatLongDate(l.data.openOn!)}.
          </p>
          <button className="btn btn--secondary" onClick={() => void openEarly()}>
            Abrirla ahora
          </button>
        </div>
      </article>
    )
  }

  return (
    <article className={`memory memory--${e.type}${isLetter(e) ? ' memory--letter' : ''}`}>
      <header className="memory__head">
        <p className="kicker-memory">
          {e.type === 'milestone' ? <Icon name="star" size="sm" /> : isLetter(e) ? <Icon name="mail" size="sm" /> : e.type === 'monthly' ? <Icon name="photo_frame" size="sm" /> : null}
          {kicker}
          {e.date && ` · ${weekday(e.date)}, ${formatLongDate(e.date)}`}
        </p>
        {showTitle && <h1 className={`memory__title ${isLetter(e) ? 'memory__title--letter' : ''}`}>{e.type === 'monthly' ? monthLabel(e.data.month) : memoryTitle(e)}</h1>}
      </header>

      {visuals.length > 0 && (
        <div className="memory__media">
          {visuals.map((m, i) => (
            <figure key={m.id} className="memory__figure">
              <button className="memory__photo" ref={(el) => void (thumbs.current[i] = el)} onClick={() => setViewer(i)} aria-label={`Ver a pantalla completa: ${altText(e, m.id, birth)}`}>
                <Photo file={m} full={visuals.length === 1} alt={altText(e, m.id, birth)} style={{ aspectRatio: photoRatio(m) }} />
              </button>
              {f.captions?.[m.id] && <figcaption>{f.captions[m.id]}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      {audios.length > 0 && (
        <div className="memory__audio">
          {audios.map((a) => (
            <AudioPlayer key={a.id} file={a} label={memoryTitle(e)} />
          ))}
        </div>
      )}

      {e.type === 'interview' ? (
        <dl className="qa">
          {interviewAnswers(e).map(({ q, a }) =>
            a && (a.text || a.audioFileId) ? (
              <div key={q.id} className="qa__row">
                <dt>{q.text}</dt>
                <dd className="memory__answer">{a.text}</dd>
                {a.audioFileId && metas?.find((m) => m.id === a.audioFileId) && <AudioPlayer file={metas.find((m) => m.id === a.audioFileId)!} label={`su respuesta: ${q.text}`} />}
              </div>
            ) : null,
          )}
        </dl>
      ) : (
        e.data.text && <div className={isLetter(e) ? 'memory__letter' : 'memory__text'}>{e.data.text}</div>
      )}
      {isLetter(e) && e.data.author && <p className="memory__sign">{e.data.author}</p>}

      {!isLetter(e) && e.type !== 'interview' && (
        <div className="memory__actions">
          {e.type !== 'monthly' && month != null && visuals.some((m) => m.mime.startsWith('image/')) && (
            <button className="pill-btn" onClick={() => void makeMonthly(visuals.find((m) => m.mime.startsWith('image/'))!)} disabled={!!monthly && monthly.data.coverFileId === visuals[0].id}>
              <Icon name="photo_frame" size="md" /> Foto del mes
            </button>
          )}
          {(visuals.length > 0 || audios.length > 0) && (
            <button className="pill-btn" onClick={() => void share()}>
              <Icon name="share" size="md" /> Compartir
            </button>
          )}
        </div>
      )}

      <dl className="facts memory__facts">
        {e.date && e.date >= birth && (
          <div className="facts__row">
            <dt>Edad</dt>
            <dd>{formatAge(birth, e.date)}</dd>
          </div>
        )}
        {f.people && f.people.length > 0 && (
          <div className="facts__row">
            <dt>Con quién</dt>
            <dd>{f.people.join(', ')}</dd>
          </div>
        )}
        {f.place && (
          <div className="facts__row">
            <dt>Dónde</dt>
            <dd>{f.place}</dd>
          </div>
        )}
        {e.type === 'milestone' &&
          (e.data.details ?? [])
            .filter((d) => d.label || d.value)
            .map((d, i) => (
              <div key={i} className="facts__row">
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
        {f.author && !isLetter(e) && (
          <div className="facts__row">
            <dt>Lo apuntó</dt>
            <dd>{f.author}</dd>
          </div>
        )}
        {isLetter(e) && e.data.openedEarly && e.data.openOn && (
          <div className="facts__row">
            <dt>Cerrada hasta</dt>
            <dd>
              {formatLongDate(e.data.openOn)} (abierta antes){' '}
              <button className="link-btn" onClick={() => void update({ openedEarly: null })}>
                Volver a cerrarla
              </button>
            </dd>
          </div>
        )}
      </dl>

      {motor && (
        <GuideBlock footer={<GuideSource sources={DEVELOPMENT_SOURCES.filter((src) => motor.sources.includes(src.id))} reviewedAt={DEVELOPMENT_REVIEWED_AT} />}>
          <p className="dev-guide">
            En el estudio de la OMS, los bebés sanos lo hicieron entre los {decimal(motor.p1)} y los {decimal(motor.p99)} meses; la mitad, antes de los {decimal(motor.median)}.
          </p>
        </GuideBlock>
      )}

      {e.type === 'milestone' && (
        <button className="link-btn memory__month" onClick={() => void toMoment(e)}>
          Pasar a Momentos
        </button>
      )}

      {month != null && (
        <button className="link-btn memory__month" onClick={() => nav.push(to.month(month))}>
          {month === 0 ? 'Ver todo lo de sus primeros días' : month === 1 ? 'Ver todo lo de cuando tenía 1 mes' : `Ver todo lo de sus ${monthLabel(month)}`}
        </button>
      )}

      <ul className="group memory__switches">
        {!isLetter(e) && (
          <SwitchRow on={!f.hideFromPast} onChange={(v) => void update({ hideFromPast: !v })} title="Mostrar en «Tal día como hoy»" />
        )}
        <SwitchRow on={!!f.private} onChange={(v) => void update({ private: v })} title="Solo para nosotros" sub="No sale en su archivo, el libro ni «Mirar juntos»" />
      </ul>

      {viewer != null && <PhotoViewer files={visuals} start={viewer} captions={f.captions} thumb={(i) => thumbs.current[i]?.querySelector<HTMLElement>('.photo') ?? null} onClose={() => setViewer(null)} />}
    </article>
  )
}

function SwitchRow({ on, onChange, title, sub }: { on: boolean; onChange: (v: boolean) => void; title: string; sub?: string }) {
  return (
    <li>
      <Switch checked={on} onChange={onChange} label={title} detail={sub} />
    </li>
  )
}

/** Proporción de la foto tal cual, entre 4:5 (retrato) y 16:9 (apaisada), para no recortarla de más. */
function photoRatio(f: FileMeta): string {
  if (!f.width || !f.height) return '4 / 5'
  const r = Math.min(16 / 9, Math.max(4 / 5, f.width / f.height))
  return String(r)
}
