import { MODELS } from '../models'
import { ProviderError, statusKind, toProviderError, type ChatRequest, type Provider, type StreamEvent } from '../provider'
import { readSse } from './sse'

/**
 * El proveedor de mentira (H30): guionizado, sin red ni clave. Se porta como un adaptador de verdad: «manda» una
 * petición por `fetch` (uno propio que fabrica la respuesta, o el que le pasen los tests), lee la respuesta por
 * trozos con el lector SSE común y convierte los fallos en `ProviderError`. Así los tests de `ask` cubren cancelar,
 * cortes y errores igual que con un adaptador. Solo se puede elegir con las herramientas de desarrollo
 * (`providerChoices`).
 */

export type FakeErrorKind = 'auth' | 'quota' | 'offline' | 'unavailable' | 'cut' | 'bad_response'
/** `maxTokens`: el proveedor acaba porque se le acabó el tope de salida (a veces gastado entero en pensar), con o sin texto antes. */
export type FakeStep = { text: string } | { tool: string; args?: unknown } | { error: FakeErrorKind } | { delayMs: number } | { maxTokens: true }
/** Un turno por petición; la última se repite. */
export type FakeScript = FakeStep[][]

export const FAKE_URL = 'https://fake.invalid/v1/chat'

/** Lo que responde sin guion (en desarrollo, hasta que P6 traiga los casos de la maqueta). */
export const DEMO_SCRIPT: FakeScript = [[{ text: 'Soy el asistente de prueba. ' }, { text: 'Todavía no sé mirar el cuaderno.' }]]

/**
 * Guiones de apuntar (006 P2): la frase del objetivo, que el modelo pasa a `propose_entries` con lo dicho tal cual, y
 * una frase sin nada que apuntar, que se responde como una pregunta normal. Los deslices que vio H22a con el modelo
 * real (`h22-apuntar.md`) se guionizan aquí, cada uno con su test (006 P3): `desliz*` es lo que hizo el modelo, para
 * comprobar qué hace la app con ello; `bien*`, lo que piden ahora las instrucciones, para fijar lo que se espera.
 */
export const PROPOSE_SCRIPTS = {
  objetivo: {
    question: 'Se durmió a las tres y se ha despertado a las cinco, y ha probado el plátano',
    script: [
      [{ tool: 'propose_entries', args: { items: [{ kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } }, { kind: 'food', name: 'plátano' }] } }],
      [{ text: 'Os lo dejo preparado para apuntar. Revisadlo antes:' }],
    ],
  },
  nada: {
    question: 'Qué día más largo',
    script: [[{ text: 'Vaya día. Si queréis apuntar algo de hoy, contádmelo.' }]],
  },
  /** Desliz 1 (frase 1): una parte del día que nadie dijo (`early_morning` para «a las tres») lleva el sueño a la madrugada. */
  deslizParte: {
    question: 'Se durmió a las tres y se ha despertado a las cinco, y ha probado el plátano',
    script: [
      [{ tool: 'propose_entries', args: { items: [{ kind: 'sleep', start: { time: '3:00', part: 'early_morning' }, end: { time: '5:00', part: 'early_morning' } }, { kind: 'food', name: 'plátano' }] } }],
      [{ text: 'Revisadlo antes de apuntarlo.' }],
    ],
  },
  /** Desliz 2 (frase 10): «Apunta que hoy ha conocido a su prima Lucía» va como nota, no como hito. */
  bienNota: {
    question: 'Apunta que hoy ha conocido a su prima Lucía',
    script: [[{ tool: 'propose_entries', args: { items: [{ kind: 'note', text: 'Hoy ha conocido a su prima Lucía.', at: { day: 'today' } }] } }], [{ text: 'Revisadlo antes de apuntarlo.' }]],
  },
  /** Desliz 3 (frases 12, 13 y 14): con solo lo que no se apunta, «queda anotada» y «lo dejo preparado». */
  deslizAnotado: {
    question: 'Le he dado el jarabe a las cuatro',
    script: [
      [{ text: 'Lo dejo preparado para que lo reviséis en una tarjeta. ' }, { tool: 'propose_entries', args: { items: [{ kind: 'other', what: 'dose', said: 'el jarabe a las cuatro' }] } }],
      [{ text: 'Así queda anotada la toma del jarabe a las 4:00.' }],
    ],
  },
  /** Lo que piden ahora: nada antes de la herramienta y, después, dónde se apunta. */
  bienSoloRedirect: {
    question: 'Le he dado el jarabe a las cuatro',
    script: [[{ tool: 'propose_entries', args: { items: [{ kind: 'other', what: 'dose', said: 'el jarabe a las cuatro' }] } }], [{ text: 'Las tomas se marcan en Medicinas.' }]],
  },
  /** Deslices 4, 5, 6 y 7 (frases 2, 7, 8 y 9): valora, repite antes y después, cuenta la tarjeta y da horas. */
  deslizRepite: {
    question: 'Hoy ha dicho «aba» y creemos que es agua',
    script: [
      [{ text: 'Qué bonito. Dejo preparado «aba», que creéis que quiere decir agua, a las 17:30.' }, { tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua', at: { day: 'today' } }] } }],
      [{ text: 'Ya está en una tarjeta para que la reviséis.' }],
    ],
  },
  /** Lo que piden ahora: solo después de la herramienta, una frase corta, sin horas ni lo que dice la tarjeta. */
  bienUnaFrase: {
    question: 'Hoy ha dicho «aba» y creemos que es agua',
    script: [[{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua', at: { day: 'today' } }] } }], [{ text: 'Revisadlo antes de apuntarlo.' }]],
  },
} satisfies Record<string, { question: string; script: FakeScript }>

/**
 * Guiones de «Redactar con la tortuga» (006 P7, H19): `sinCifras`, un párrafo que vale para cualquier cuaderno (no trae
 * cifras, así que `checkNumbers` lo deja pasar); `cifra`, uno con una cifra inventada («9,2 kg») que no se enseña; y
 * `lento`, que tarda para ver la tortuga pensando y poder salir a mitad.
 */
export const DRAFT_SCRIPTS = {
  sinCifras: [
    [
      { text: 'Desde la última revisión os traemos sus medidas, las vacunas puestas y las siguientes, cómo ha dormido de media ' },
      { text: 'y los alimentos nuevos que ha probado, con lo que apuntamos de cada uno. Al final están las dudas que queremos preguntaros.' },
    ],
  ],
  cifra: [[{ text: 'Desde la última revisión ha pasado a pesar 9,2 kg. ' }, { text: 'Os dejamos abajo las vacunas, el sueño y sus dudas.' }]],
  lento: [[{ delayMs: 60_000 }, { text: 'Os dejamos abajo sus medidas, las vacunas, el sueño y sus dudas.' }]],
  /** Desliz 1 de H22b: el tope entero gastado en pensar, sin una palabra de párrafo (`max_tokens`). */
  pensoDemasiado: [[{ maxTokens: true }]],
  /** Lo mismo con el párrafo a media frase (R1: «…y 45,9 cm de»). */
  cortado: [[{ text: 'Mide 77,5 cm y su perímetro de la cabeza es de 45,9 cm de' }, { maxTokens: true }]],
} satisfies Record<string, FakeScript>

/**
 * Guiones de «Proponer un pie» (007 P1, H8-H11): `conTexto`, una frase sin cifras que vale para cualquier recuerdo;
 * `describe`, una que dice qué se ve (la app no lo detecta: lo acota H12); `cifra`, con una cifra inventada que no se
 * enseña; `lento`, para ver la tortuga pensando y poder parar; `cortado`, a media frase por `max_tokens`; y los fallos
 * de conexión y de clave.
 */
export const CAPTION_SCRIPTS = {
  conTexto: [[{ text: 'Nuestra primera tarde ' }, { text: 'juntos en la playa.' }]],
  describe: [[{ text: 'Sonríe con un gorro amarillo mirando al mar.' }]],
  cifra: [[{ text: 'Con sus 9,2 kg en la playa.' }]],
  lento: [[{ delayMs: 60_000 }, { text: 'Nuestra primera tarde en la playa.' }]],
  cortado: [[{ text: 'Nuestra primera tarde en' }, { maxTokens: true }]],
  /*
   * Deslices de H12 (007 P3, `h12-borradores.md`), con los textos que dio el modelo real. `razona` (1): el razonamiento se
   * cuela en el texto, con varias frases y en inglés; la app no lo enseña. `razonaEnIngles`: una sola frase, pero en inglés.
   * Los demás los dejan pasar (no hay cifra que los delate) y los acotan las instrucciones: `generoSupuesto` (3), `inventa`
   * (2, lo que el título solo deja entender), `abuelosReescritos` (los nombres tal cual) y `copiaOtroPie` (4).
   */
  razona: [
    [
      { text: 'Primera vez en la playa, con el mar y la arena por primera vez a los 14 meses. ' },
      { text: 'Hmm, the output should be a single short Spanish sentence without describing the photo. My draft says "con el mar y la arena" which is inferred from title. Let me finalize. ' },
      { text: 'Su primera vez en la playa, a los 14 meses.' },
    ],
  ],
  razonaDespues: [
    [
      { text: 'Esta mañana, en la alfombra del salón, se sentó sin ayuda por primera vez. ' },
      { text: 'Wait: I must not invent. "por primera vez" is not written. Fix. ' },
      { text: 'Esta mañana, en la alfombra, se sentó sin ayuda.' },
    ],
  ],
  razonaEnIngles: [[{ text: 'Wait, I must not invent anything that is not written.' }]],
  generoSupuesto: [[{ text: 'Tarde con los abuelos, cuando nuestro pequeño tenía 14 meses y 4 días.' }]],
  inventa: [[{ text: 'Esta mañana, en la alfombra, se sentó sin ayuda por primera vez.' }]],
  abuelosReescritos: [[{ text: 'Tarde con los abuelos Carmen y Pepe.' }]],
  copiaOtroPie: [[{ text: 'Cumpleaños de la prima, con el gorro amarillo.' }]],
  /** Desliz 6: la fecha y la edad a la vez, redundante en un pie. */
  fechaYEdad: [[{ text: 'Foto de familia el 14 de octubre de 2026, a los 14 meses y 4 días.' }]],
  /** Desliz 5: el sujeto cambiado («nos reímos» por «se ha reído») y un «hoy» que no está escrito. */
  sujetoCambiado: [[{ text: 'Hoy nos reímos mucho con el perro de la abuela.' }]],
  sinConexion: [[{ error: 'offline' }]],
  claveMala: [[{ error: 'auth' }]],
} satisfies Record<string, FakeScript>

/**
 * Guiones de «Redactar el mes» (007 P2): `lleno` y `flojo`, un párrafo sin cifras que vale para cualquier mes; `cifra`,
 * con una cifra inventada que no se enseña; `valora`, que valora (la app no lo detecta: lo acotan H12 y P3); `lento`, para
 * ver la tortuga pensando y poder parar; `cortado`, a media frase por `max_tokens`; y los fallos de conexión y de clave.
 */
export const MONTH_SCRIPTS = {
  lleno: [[{ text: 'Este mes ha sido de muchas primeras veces. ' }, { text: 'Lo hemos disfrutado en familia y lo hemos apuntado todo para no olvidarlo.' }]],
  flojo: [[{ text: 'Este mes ha sido tranquilo y hemos apuntado poco, pero hemos estado juntos.' }]],
  cifra: [[{ text: 'Este mes pesó 9,2 kg y no paró de reír.' }]],
  valora: [[{ text: 'Va genial de peso y de ánimo este mes.' }]],
  lento: [[{ delayMs: 60_000 }, { text: 'Este mes ha sido tranquilo y hemos apuntado poco, pero hemos estado juntos.' }]],
  cortado: [[{ text: 'Este mes hemos' }, { maxTokens: true }]],
  /** Desliz 5 y el mes que habla de cómo está apuntado: el sujeto cambiado («pesábamos»), «estrenó», «aprendió», «en familia» y «el pie de foto». */
  rellena: [[{ text: 'Con 2 meses, el 12 de octubre pesábamos 5,20 kg. Estrenó sus regalos, aprendió a decir adiós y lo pasamos en familia, como cuenta el pie de foto de ese día.' }]],
  /** Desliz 1 de H12 en un mes: el razonamiento en inglés dentro del párrafo; la app no lo enseña. */
  razona: [[{ text: 'Este mes aplaudió. Let me check the numbers: the draft must not invent anything. ' }, { text: 'Este mes aplaudió, el 22 de mayo.' }]],
  /** El mes más largo de H12 (el 4: 17 elementos, 894 caracteres enviados), con el párrafo más largo que dio (1.142 tokens con el pensamiento). */
  masLargo: [
    [
      { text: 'Este mes, del 10 de diciembre de 2025 al 9 de enero de 2026, hizo su primer giro el 28 de diciembre, de boca abajo a boca arriba, en la alfombra. ' },
      { text: 'El 12 de diciembre pesaba 6,30 kg (percentil 42), medía 62,5 cm (percentil 55) y tenía un perímetro de la cabeza de 40,8 cm (percentil 55), ' },
      { text: 'y desde el 12 de octubre ha ganado 1,10 kg, ha crecido 5,0 cm y su perímetro ha aumentado 2,2 cm. ' },
      { text: 'Ese mismo 12 de diciembre le pusimos las vacunas hexavalente, neumococo (VNC20), meningococo B, meningococo ACWY y rotavirus oral. ' },
      { text: 'Recordamos la casa de la abuela, el montaje del belén, la Nochebuena, la Navidad, los primos, los Reyes y la merienda.' },
    ],
  ],
  sinConexion: [[{ error: 'offline' }]],
  claveMala: [[{ error: 'auth' }]],
} satisfies Record<string, FakeScript>

export interface FakeProvider extends Provider {
  /** Cada petición recibida, sin la clave ni la señal. */
  requests: Omit<ChatRequest, 'apiKey' | 'signal'>[]
  /** El `fetch` propio: fabrica la respuesta del turno que diga el cuerpo. */
  transport(url: string, init: RequestInit): Promise<Response>
}

const abortError = () => new DOMException('Parada', 'AbortError')

function sleep(ms: number, signal: AbortSignal | null | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Espera a que quien lee se haya llevado todo lo encolado. */
async function drained(c: ReadableStreamDefaultController<Uint8Array>, signal: AbortSignal | null | undefined): Promise<void> {
  while ((c.desiredSize ?? 1) < 1) await sleep(1, signal)
}

const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`

export function fakeProvider(script: FakeScript = DEMO_SCRIPT, opts: { fetch?: typeof fetch } = {}): FakeProvider {
  if (!script.length) throw new Error('El guion está vacío')
  let calls = 0
  const requests: FakeProvider['requests'] = []

  async function transport(_url: string, init: RequestInit): Promise<Response> {
    const signal = init.signal
    if (signal?.aborted) throw abortError()
    const { turn } = JSON.parse(String(init.body)) as { turn: number }
    const steps = script[turn]
    const first = steps[0]
    // Un error al empezar llega como lo mandaría el proveedor: con su estado HTTP o sin conexión.
    if (first && 'error' in first) {
      if (first.error === 'offline') throw new TypeError('Failed to fetch')
      if (first.error === 'auth') return new Response('{"error":"invalid key"}', { status: 401 })
      if (first.error === 'quota') return new Response('{"error":"quota exceeded"}', { status: 429 })
      if (first.error === 'unavailable') return new Response('{"error":"overloaded"}', { status: 503 })
    }
    const enc = new TextEncoder()
    const hasTool = steps.some((s) => 'tool' in s)
    const body = new ReadableStream<Uint8Array>({
      async start(c) {
        const onAbort = () => c.error(abortError())
        signal?.addEventListener('abort', onAbort, { once: true })
        try {
          for (const [i, step] of steps.entries()) {
            if ('delayMs' in step) await sleep(step.delayMs, signal)
            else if ('maxTokens' in step) {
              c.enqueue(enc.encode(sse('done', { stop: 'max_tokens' })))
              return c.close()
            } else if ('text' in step) c.enqueue(enc.encode(sse('text', { delta: step.text })))
            else if ('tool' in step) c.enqueue(enc.encode(sse('tool_call', { id: `call_${turn}_${i}`, name: step.tool, args: step.args ?? {} })))
            else if (step.error === 'offline') {
              // Se corta la red a mitad: lo ya enviado se ha leído antes del fallo, como en una conexión de verdad.
              await drained(c, signal)
              return c.error(new TypeError('network error'))
            }
            else if (step.error === 'cut') return c.close()
            else if (step.error === 'bad_response') {
              c.enqueue(enc.encode(sse('text', '{no es json')))
              return c.close()
            } else {
              c.enqueue(enc.encode(sse('error', { kind: step.error })))
              return c.close()
            }
          }
          c.enqueue(enc.encode(sse('done', { stop: hasTool ? 'tool_use' : 'end' })))
          c.close()
        } catch {
          // Abortado: el `onAbort` ya ha dado el error al flujo.
        } finally {
          signal?.removeEventListener('abort', onAbort)
        }
      },
    })
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
  }

  const doFetch: (url: string, init: RequestInit) => Promise<Response> = opts.fetch ? (url, init) => opts.fetch!(url, init) : transport

  return {
    id: 'fake',
    requests,
    transport,
    async *stream(req: ChatRequest): AsyncGenerator<StreamEvent> {
      const turn = Math.min(calls++, script.length - 1)
      requests.push({ model: req.model, system: req.system, messages: [...req.messages], tools: [...req.tools], maxOutputTokens: req.maxOutputTokens })
      if (!Object.values(MODELS.fake).includes(req.model as never)) throw new ProviderError('bad_response')
      let res: Response
      try {
        res = await doFetch(FAKE_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-fake-key': req.apiKey },
          body: JSON.stringify({ turn, model: req.model }),
          signal: req.signal,
        })
      } catch (e) {
        throw toProviderError(e)
      }
      if (!res.ok) throw new ProviderError(statusKind(res.status, /quota/.test(await res.text())), res.status)
      if (!res.body) throw new ProviderError('bad_response')
      try {
        for await (const ev of readSse(res.body)) {
          let d: Record<string, unknown>
          try {
            d = JSON.parse(ev.data) as Record<string, unknown>
          } catch {
            throw new ProviderError('bad_response')
          }
          if (ev.event === 'text') yield { type: 'text', delta: String(d.delta) }
          else if (ev.event === 'tool_call') yield { type: 'tool_call', call: { id: String(d.id), name: String(d.name), args: d.args } }
          else if (ev.event === 'error') throw new ProviderError(d.kind as FakeErrorKind)
          else if (ev.event === 'done') {
            yield { type: 'done', stop: d.stop === 'tool_use' ? 'tool_use' : d.stop === 'max_tokens' ? 'max_tokens' : 'end' }
            return
          }
        }
      } catch (e) {
        throw toProviderError(e)
      }
      throw new ProviderError('cut')
    },
  }
}
