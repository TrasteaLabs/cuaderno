import { useCallback, useEffect, useRef, useState } from 'react'
import { readSettings, removeKey, saveKey, setEnabled, setProvider, setSpeak, setTurtle, type AssistantSettings } from '../../assistant/settings'
import { maskKey } from '../../assistant/key'
import type { ProviderId } from '../../assistant/provider'
import { providerChoices } from '../../assistant/providers/index'
import { acceptFact, FACT_MAX_CHARS } from '../../assistant/writes'
import { to } from '../../domain/paths'
import type { Entry } from '../../domain/types'
import type { DictationAvailability, Recognizer } from '../../native/voice'
import { normalizeText } from '../../store/text'
import { Icon } from '../../ui/icons/Icon'
import { Screen, Section } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { OptionSheet } from '../../ui/picker'
import { Row } from '../../ui/rows'
import { TextArea, TextField } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { useAssistant } from '../assistant/AssistantContext'
import { Turtle } from '../assistant/Turtle'
import { useNav } from '../router'
import { useChild } from '../child'
import { DEV_TOOLS, useLive, useServices } from '../services'
import { PROVIDER_INFO, providerInSentence, providerSub } from './AssistantNoticeScreen'
import './settings.css'
import '../doubts/doubts.css'
import { READ_FAILED } from '../../ui/text'

/**
 * Ajustes › Asistente (005 P7; diseno.md › «Ajustes › Asistente»). Apagado, la tortuga como dibujo (`Turtle` disponible,
 * a su tamaño, sin `TurtlePerch` ni banda), qué es y «Ver qué sale y activar», que abre el aviso. Activado: el
 * interruptor, el proveedor, la clave (H4), la tortuga a la vista o escondida (H9), «Lo que sabe de vosotros» (H24) y
 * «Qué sale de este móvil». Todo es de este aparato (`meta`) salvo los hechos, que son registros y viajan.
 */
export function AssistantScreen() {
  const { store } = useServices()
  // Los del contexto cambian cuando se activa desde el aviso (otra pantalla) o desde `__demo`: entonces se releen aquí.
  const { refresh, settings: shared } = useAssistant()
  const nav = useNav()
  const [settings, setSettings] = useState<AssistantSettings | null>(null)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  // Tras cada cambio: se vuelve a leer aquí y se avisa a las pantallas con tortuga.
  const changed = useCallback(() => {
    setVersion((v) => v + 1)
    refresh()
  }, [refresh])

  useEffect(() => {
    let alive = true
    readSettings(store).then(
      (s) => alive && setSettings(s),
      (e) => {
        console.error(e)
        if (alive) setFailed(true)
      },
    )
    return () => {
      alive = false
    }
  }, [store, version, shared])

  return (
    <Screen title="">
      <h1 className="page-title">Asistente</h1>
      {failed ? (
        <div className="assistant-error glass" role="alert">
          <Icon name="error" size="lg" />
          <p>No se han podido leer los ajustes del asistente. {READ_FAILED}</p>
        </div>
      ) : !settings ? null : !settings.enabled || !settings.provider ? (
        <div className="assistant-off">
          <Turtle state="idle" />
          <p className="muted">Está apagado. Al activarlo, cada pregunta se envía a una empresa de inteligencia artificial, con una cuenta vuestra.</p>
          <button type="button" className="btn btn--primary" onClick={() => nav.push(to.assistantNotice(settings.provider ?? 'anthropic'))}>
            Ver qué sale y activar
          </button>
        </div>
      ) : (
        <On settings={settings} provider={settings.provider} onChanged={changed} />
      )}
    </Screen>
  )
}

function On({ settings, provider, onChanged }: { settings: AssistantSettings; provider: ProviderId; onChanged: () => void }) {
  const { store } = useServices()
  const child = useChild()
  const nav = useNav()
  const { toast } = useFeedback()
  const [picking, setPicking] = useState(false)
  const info = PROVIDER_INFO[provider]
  const { data: doubts } = useLive(
    async ({ store: s }) => {
      // Las dudas del niño abierto (017), como en su lista.
      const list = await s.list<'question'>({ types: ['question'], childId: child.id })
      return { total: list.length, ped: list.filter((d) => d.data.forPediatrician === true).length }
    },
    [child.id],
    ['question'],
  )

  async function run(f: () => Promise<unknown>, fail: string) {
    try {
      await f()
      onChanged()
    } catch (e) {
      console.error(e)
      toast(fail)
    }
  }

  async function pick(p: ProviderId) {
    if (p === provider) return
    if (await setProvider(store, p)) {
      onChanged()
      toast(`Ahora responde ${providerInSentence(p)}`)
    } else nav.push(to.assistantNotice(p))
  }

  return (
    <>
      <ul className="list group">
        <li>
          <Switch checked label="Activado en este móvil" onChange={() => void run(() => setEnabled(store, false), 'No se ha podido apagar. Probad otra vez.')} />
        </li>
        <Row title="Proveedor" sub={`${info.name}${info.note ? ` · ${info.note}` : ''}`} onClick={() => setPicking(true)} />
        <li>{provider === 'fake' ? <p className="assistant-key assistant-key--note muted">El de prueba no necesita clave.</p> : <KeyBlock provider={provider} tail={settings.keyTail} onChanged={onChanged} />}</li>
      </ul>

      <Section kicker="La tortuga">
        <ul className="list group">
          <li>
            <Switch
              checked={settings.turtle}
              label="Tortuga a la vista"
              onChange={(v) => void run(() => setTurtle(store, v), 'No se ha podido cambiar. Probad otra vez.')}
            />
          </li>
          <Row title="Abrir la conversación" onClick={() => nav.push(to.assistant())} />
          <Row title="Dudas guardadas" sub={doubts ? (doubts.total ? `${doubts.total} ${doubts.total === 1 ? 'guardada' : 'guardadas'}${doubts.ped ? ` · ${doubts.ped} para preguntar al pediatra` : ''}` : 'Ninguna todavía') : ' '} onClick={() => nav.push(to.doubts())} />
        </ul>
      </Section>

      <VoiceSection speak={settings.speak} onChanged={onChanged} />

      <Facts />

      <button type="button" className="btn btn--ghost assistant-what" onClick={() => nav.push(to.assistantNotice(provider))}>
        Qué sale de este móvil
      </button>

      <OptionSheet
        open={picking}
        onClose={() => setPicking(false)}
        title="Proveedor"
        options={providerChoices(DEV_TOOLS).map((p) => ({ value: p, label: PROVIDER_INFO[p].name, sub: providerSub(p) }))}
        value={provider}
        onChange={(p) => void pick(p)}
        after={<p className="faint assistant-pick-note">Cambiar pide su clave y empieza otra conversación.</p>}
      />
    </>
  )
}

/**
 * «Dictar» y «Leer en voz alta» (006 P5 y P8; diseno.md §12–§14). Dictar: si este móvil reconoce el español dentro de él, lo dice; si no, cómo bajarlo
 * (los ajustes del sistema y, si el móvil lo permite, pedírselo). Donde la app no dicta (la web, el iPhone), remite al
 * micrófono del teclado. El dictado con servidor (H14) no tiene interruptor: sin la aprobación de quien mantiene la app no existe
 * (`SERVER_DICTATION_APPROVED` en `assistant/voiceSettings.ts`).
 */
function VoiceSection({ speak, onChanged }: { speak: boolean; onChanged: () => void }) {
  const { toast } = useFeedback()
  const { store } = useServices()
  const [avail, setAvail] = useState<DictationAvailability | null>(null)
  // Leer en voz alta (006 P8): si hay una voz local en español que lea sin red. Sin ella no hay botón en las respuestas.
  const [canSpeak, setCanSpeak] = useState<boolean | null>(null)
  const rec = useRef<Recognizer | null>(null)
  useEffect(() => {
    let alive = true
    import('../../native/voice')
      .then(async (v) => {
        rec.current = v.recognizer()
        // Por separado: que el motor de voz tarde no deja sin pintar lo de dictar.
        void v
          .speaker()
          .available()
          .catch(() => false)
          .then((s) => {
            if (alive) setCanSpeak(s)
          })
        const a = await rec.current.availability()
        if (alive) setAvail(a)
      })
      .catch((e: unknown) => {
        console.error('No se ha podido mirar el dictado', e)
        if (alive) {
          setAvail({ state: 'unsupported' })
          setCanSpeak(false)
        }
      })
    return () => {
      alive = false
    }
  }, [])
  if (!avail) return null
  const mic = <Icon name="mic" size="md" />
  return (
    <Section kicker="Dictar">
      <ul className="list group">
        {avail.state === 'ready' && <Row icon={mic} title="Dictar en este móvil" sub="Dentro del móvil: el audio no sale ni se guarda." />}
        {avail.state === 'no_language' && (
          <>
            <Row icon={mic} title="Dictar en este móvil" sub="Falta el español sin red: bajadlo en los ajustes." />
            {avail.canDownload && (
              <Row
                icon={<Icon name="download" size="md" />}
                title="Bajar el español para dictar"
                chevron={false}
                onClick={() =>
                  void rec.current?.downloadLanguage().then(
                    () => toast('Pedido al móvil: cuando acabe de bajarlo, podréis dictar'),
                    () => toast('El móvil no ha dejado bajarlo. Probad desde sus ajustes.'),
                  )
                }
              />
            )}
            <Row title="Abrir los ajustes del sistema" chevron={false} aside={<Icon name="open_in_new" size="md" className="row__chevron" />} onClick={() => void rec.current?.openSettings('language')} />
          </>
        )}
        {avail.state === 'unsupported' && <Row icon={mic} title="Aquí la app no dicta" sub="Usad el micrófono del teclado." />}
        {canSpeak ? (
          <li>
            <Switch
              checked={speak}
              label="Leer en voz alta"
              detail="Con la voz del móvil, sin red."
              onChange={(v) =>
                void setSpeak(store, v).then(onChanged, (e: unknown) => {
                  console.error(e)
                  toast('No se ha podido cambiar. Probad otra vez.')
                })
              }
            />
          </li>
        ) : (
          canSpeak === false && <Row icon={<Icon name="volume_up" size="md" />} title="Leer en voz alta" sub="Este móvil no tiene voz en español sin red." />
        )}
      </ul>
    </Section>
  )
}

/** La clave (H4): un campo de contraseña y «Guardar la clave»; guardada, solo su final, «Cambiar» y «Quitar». */
function KeyBlock({ provider, tail, onChanged }: { provider: ProviderId; tail: string | null; onChanged: () => void }) {
  const { store } = useServices()
  const { toast } = useFeedback()
  const info = PROVIDER_INFO[provider]
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!value.trim() || busy) return
    setBusy(true)
    try {
      await saveKey(store, provider, value)
      setValue('')
      setEditing(false)
      onChanged()
      toast('Clave guardada en este móvil')
    } catch (e) {
      // Nunca la clave en la consola (H4): solo que no se ha podido.
      console.error('No se ha podido guardar la clave', e instanceof Error ? e.name : '')
      toast('No se ha podido guardar la clave. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    try {
      await removeKey(store, provider)
      setEditing(false)
      onChanged()
      // Quitarla es definitivo (sin «Deshacer»): la clave no se guarda en ningún otro sitio.
      toast('Clave quitada de este móvil')
    } catch (e) {
      console.error('No se ha podido quitar la clave', e instanceof Error ? e.name : '')
      toast('No se ha podido quitar la clave. Probad otra vez.')
    }
  }

  if (tail && !editing) {
    // Lo que se lee es «termina en» y los 4 últimos: `maskKey` los da con sus puntos.
    const masked = maskKey(`xxxx${tail}`)
    return (
      <div className="assistant-key">
        <span className="row__main">
          <span className="row__title">Clave de {info.name}</span>
          <span className="row__sub">Guardada · termina en {masked}</span>
        </span>
        <div className="btn-row">
          <button type="button" className="btn btn--secondary" aria-label="Cambiar la clave" onClick={() => setEditing(true)}>
            Cambiar
          </button>
          <button type="button" className="btn btn--ghost" aria-label="Quitar la clave" onClick={() => void remove()}>
            <Icon name="key_off" size="sm" />
            Quitar
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="assistant-key">
      <TextField
        label={`Clave de ${info.name}`}
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder="Pegadla aquí"
        value={value}
        onChange={setValue}
        hint={`Se crea en la web de ${info.firm}.`}
      />
      <div className="btn-row">
        <button type="button" className="btn btn--primary" aria-disabled={!value.trim() || busy || undefined} onClick={() => void save()}>
          Guardar la clave
        </button>
        {editing && (
          <button type="button" className="btn btn--ghost" onClick={() => setEditing(false)}>
            Conservar la actual
          </button>
        )}
      </div>
    </div>
  )
}

type FactOpen = { entry: Entry<'family_fact'> | null; seq: number }

/** «Lo que sabe de vosotros» (H24): los hechos en una lista; tocar uno abre su hoja para editarlo o eliminarlo. */
function Facts() {
  // De la casa (017): lo que la familia le ha contado al asistente vale para todos los hermanos.
  const { data: facts, error } = useLive(({ store }) => store.list<'family_fact'>({ types: ['family_fact'], order: 'asc' }), [], ['family_fact'])
  const [open, setOpen] = useState<FactOpen | null>(null)
  const [seq, setSeq] = useState(0)
  const show = (entry: Entry<'family_fact'> | null) => {
    setSeq((s) => s + 1)
    setOpen({ entry, seq: seq + 1 })
  }
  return (
    <Section kicker="Lo que sabe de vosotros">
      <p className="muted assistant-facts__lead">Se envía con cada pregunta.</p>
      <ul className="list group">
        {error && !facts ? (
          <li>
            <p className="assistant-facts__none">No se ha podido leer. Vuestros datos no se han tocado.</p>
          </li>
        ) : !facts ? (
          [0, 1, 2].map((i) => (
            <li key={i} className="assistant-facts__skeleton" aria-hidden="true">
              <span className="skeleton" />
            </li>
          ))
        ) : facts.length === 0 ? (
          <li>
            <p className="assistant-facts__none">Aún no sabe nada.</p>
          </li>
        ) : (
          facts.map((f) => <Row key={f.id} title={String(f.data.text ?? '')} chevron={false} aside={<Icon name="edit" size="md" className="row__chevron" />} onClick={() => show(f)} />)
        )}
        <Row icon={<Icon name="add" size="md" />} title="Añadir" chevron={false} onClick={() => show(null)} disabled={!facts} />
      </ul>
      <FactSheet open={open} onClose={() => setOpen(null)} />
    </Section>
  )
}

function FactSheet({ open, onClose }: { open: FactOpen | null; onClose: () => void }) {
  const { store } = useServices()
  const { toast } = useFeedback()
  const [form, setForm] = useState({ seq: 0, text: '' })
  if (open && form.seq !== open.seq) setForm({ seq: open.seq, text: String(open.entry?.data.text ?? '') })
  const [busy, setBusy] = useState(false)
  const entry = open?.entry ?? null
  const clean = form.text.replace(/\s+/g, ' ').trim()
  const tooLong = clean.length > FACT_MAX_CHARS

  async function save() {
    if (!clean || tooLong || busy) return
    setBusy(true)
    try {
      if (entry) {
        // Como `acceptFact`: si ya hay otro igual (sin contar tildes ni mayúsculas), no se apunta dos veces.
        const same = (await store.list<'family_fact'>({ types: ['family_fact'] })).find((f) => f.id !== entry.id && normalizeText(String(f.data.text ?? '')) === normalizeText(clean))
        if (same) {
          toast('Eso ya está apuntado')
          return
        }
        // Sobre lo que tiene ahora (puede haber cambiado en el otro móvil): un campo más nuevo no se pierde.
        const current = (await store.get<'family_fact'>(entry.id)) ?? entry
        await store.update<'family_fact'>(entry.id, { data: { ...current.data, text: clean } })
        toast('Guardado')
      } else {
        await acceptFact(store, clean)
        toast('Apuntado en «Lo que sabe de vosotros»')
      }
      onClose()
    } catch (e) {
      console.error(e)
      toast('No se ha podido guardar. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!entry || busy) return
    setBusy(true)
    try {
      await store.remove(entry.id)
      toast('Eliminado de lo que sabe', { label: 'Deshacer', run: () => void store.restore(entry.id) })
      onClose()
    } catch (e) {
      console.error(e)
      toast('No se ha podido eliminar. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={!!open}
      onClose={onClose}
      title={entry ? 'Lo que sabe de vosotros' : 'Añadir a lo que sabe'}
      footer={
        <>
          <button type="button" className="btn btn--primary btn--block" aria-disabled={!clean || tooLong || busy || undefined} onClick={() => void save()}>
            Guardar
          </button>
          {entry && (
            <button type="button" className="link-btn assistant-facts__remove" onClick={() => void remove()}>
              Eliminar
            </button>
          )}
        </>
      }
    >
      <TextArea label="Un hecho, en una frase" rows={3} value={form.text} onChange={(text) => setForm((f) => ({ ...f, text }))} hint={tooLong ? `Máximo ${FACT_MAX_CHARS} caracteres, sobran ${clean.length - FACT_MAX_CHARS}.` : 'Por ejemplo: «La cuida su abuela por las mañanas».'} />
    </Sheet>
  )
}
