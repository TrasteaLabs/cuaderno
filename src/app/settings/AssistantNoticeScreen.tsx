import { useState } from 'react'
import { activate } from '../../assistant/settings'
import { isProviderId, type ProviderId } from '../../assistant/provider'
import { providerChoices } from '../../assistant/providers/index'
import { Icon } from '../../ui/icons/Icon'
import { Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { useAssistant } from '../assistant/AssistantContext'
import { useChild } from '../child'
import { useNav, useParams } from '../router'
import { DEV_TOOLS, useServices } from '../services'
import './settings.css'
import '../doubts/doubts.css'

/**
 * Lo que se dice de cada proveedor (005, plan › «Nombres de modelo y precios» y «Lo que guarda cada uno», comprobados
 * el 12/11/2026): su nombre, su empresa, la nota de la hoja y cuánto guarda lo que se le envía. Lo usan el aviso y
 * Ajustes › Asistente.
 */
export const PROVIDER_INFO: Record<ProviderId, { name: string; firm: string; note?: string; keeps: string }> = {
  anthropic: {
    name: 'Claude',
    firm: 'Anthropic',
    note: 'Recomendado',
    keeps: 'Lo borra a los 30 días (hasta 2 años si lo marca como mal uso). No lo usa para entrenar.',
  },
  openai: {
    name: 'ChatGPT',
    firm: 'OpenAI',
    keeps: 'Guarda sus registros contra el abuso hasta 30 días. No lo usa para entrenar.',
  },
  gemini: {
    name: 'Gemini',
    firm: 'Google',
    note: 'No recomendado: sus condiciones no permiten usarlo para consejo médico',
    keeps: 'Lo guarda un tiempo limitado, sin decir cuánto. No lo usa para entrenar.',
  },
  fake: {
    name: 'El asistente de prueba',
    firm: 'Cuaderno',
    note: 'Solo con las herramientas de desarrollo',
    keeps: 'Responde con frases inventadas: no sale nada de este móvil.',
  },
}

/** Su nombre dentro de una frase: «Activar Claude…», pero «Activar el asistente de prueba…». */
export const providerInSentence = (p: ProviderId) => (p === 'fake' ? 'el asistente de prueba' : PROVIDER_INFO[p].name)

/** La línea de debajo de cada proveedor en las listas: «De Anthropic · Recomendado». */
export const providerSub = (p: ProviderId) => `De ${PROVIDER_INFO[p].firm}${PROVIDER_INFO[p].note ? ` · ${PROVIDER_INFO[p].note}` : ''}`

/**
 * El aviso previo (005 P7, H2; diseno.md › «El aviso previo»): una pantalla de texto largo, opaca, en la que se elige
 * también el proveedor, porque el aviso cambia con él. Abajo, fijo, «Activar Claude en este móvil»: sin casilla, el botón
 * es la aceptación; atrás lo deja como estaba. Solo se activa en este móvil.
 */
export function AssistantNoticeScreen() {
  const params = useParams()
  const choices = providerChoices(DEV_TOOLS)
  const initial: ProviderId = isProviderId(params.provider) && choices.includes(params.provider) ? params.provider : 'anthropic'
  const [provider, setProvider] = useState<ProviderId>(initial)
  const [busy, setBusy] = useState(false)
  const { store } = useServices()
  const { refresh } = useAssistant()
  const { toast } = useFeedback()
  const nav = useNav()
  const child = useChild()
  const info = PROVIDER_INFO[provider]
  const name = child.data.name || 'vuestro bebé'

  async function accept() {
    if (busy) return
    setBusy(true)
    try {
      await activate(store, provider)
      refresh()
      toast(`${p0(providerInSentence(provider))} activado en este móvil`)
      nav.back()
    } catch (e) {
      console.error(e)
      toast('No se ha podido activar. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Antes de activarlo" bodyClass="screen__body notice-screen">
      <p className="muted">Para responder, el asistente envía vuestra pregunta a otra empresa. Se apaga cuando queráis.</p>

      <h2 className="notice-screen__head">Quién responde</h2>
      <div className="group picker__list" role="radiogroup" aria-label="Quién responde">
        {choices.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={p === provider} className={`picker__opt ${p === provider ? 'is-on' : ''}`} onClick={() => setProvider(p)}>
            <span className="picker__main">
              <span className="picker__label">{PROVIDER_INFO[p].name}</span>
              <span className="picker__sub">{providerSub(p)}</span>
            </span>
            <span className="picker__mark" aria-hidden>
              {p === provider && <Icon name="check" size="sm" />}
            </span>
          </button>
        ))}
      </div>
      {provider === 'gemini' && (
        <p className="notice-screen__warn">
          <Icon name="info" size="sm" />
          <span>Para dudas de crianza es mejor otro.</span>
        </p>
      )}

      {provider === 'fake' ? (
        <>
          <h2 className="notice-screen__head">Qué sale de este móvil</h2>
          <p>{info.keeps}</p>
        </>
      ) : (
        <>
          <h2 className="notice-screen__head">Qué sale de este móvil</h2>
          <p>Vuestra pregunta, el nombre y la edad de {name}, lo que haga falta del cuaderno para responderla y «Lo que sabe de vosotros».</p>
          <h2 className="notice-screen__head">A quién</h2>
          <p>
            A {info.firm}, la empresa de {info.name}. {info.keeps}
          </p>
        </>
      )}
      <h2 className="notice-screen__head">Qué no sale nunca</h2>
      <p>Las fotos y los números de la Ficha (tarjeta sanitaria, DNI, pólizas).</p>
      <h2 className="notice-screen__head">No es su pediatra</h2>
      <p>No diagnostica ni da dosis. Cada respuesta dice de dónde sale.</p>
      {provider !== 'fake' && (
        <>
          <h2 className="notice-screen__head">Lo que cuesta</h2>
          <p>Cada pregunta se cobra en vuestra cuenta de {info.firm}. Poned un tope de gasto mensual en su web.</p>
        </>
      )}
      <h2 className="notice-screen__head">Solo en este móvil</h2>
      <p>Activarlo aquí no lo activa en el otro móvil.</p>

      <div className="notice-screen__foot">
        <button type="button" className="btn btn--primary btn--block" aria-disabled={busy || undefined} onClick={() => void accept()}>
          Activar {providerInSentence(provider)} en este móvil
        </button>
      </div>
    </Screen>
  )
}

const p0 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
