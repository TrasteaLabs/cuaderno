import { Capacitor, registerPlugin } from '@capacitor/core'
import { dictationOptions } from '../assistant/voiceSettings'

/**
 * El puente con el plugin nativo `Voice` (006 P5; plan.md › «El dictado en Android»). En Android reconoce **dentro
 * del móvil** (`createOnDeviceSpeechRecognizer`, español, sin red) y solo devuelve texto: el audio nunca llega aquí.
 * En la web no hay dictado de la app (el reconocedor del navegador reconoce en servidores): `unsupported`, y queda el
 * micrófono del teclado. Se carga con `import()` desde `useDictation`, `SpeakButton` y Ajustes › Asistente. Desde la
 * P8 también lee en voz alta (`speaker()`), con la voz del propio móvil.
 */
export type DictationAvailability = { state: 'ready' } | { state: 'no_language'; canDownload: boolean } | { state: 'unsupported' }
export type DictationError = 'permission' | 'no_language' | 'no_speech' | 'cancelled' | 'failed'
export interface DictationHandlers {
  partial(t: string): void
  final(t: string): void
  end(): void
  error(e: DictationError): void
}
export interface Recognizer {
  availability(): Promise<DictationAvailability>
  start(on: DictationHandlers): Promise<void>
  stop(): Promise<void>
  cancel(): Promise<void>
  downloadLanguage(): Promise<void>
  openSettings(what: 'permission' | 'language'): Promise<void>
}

/** Lo que expone el plugin Java (`VoicePlugin.java`). */
export interface VoiceNative {
  availability(): Promise<{ state: string; canDownload?: boolean }>
  start(o: { onDevice: boolean }): Promise<void>
  stop(): Promise<void>
  cancel(): Promise<void>
  downloadLanguage(): Promise<void>
  openSettings(o: { what: 'permission' | 'language' }): Promise<void>
  /** Leer en voz alta (006 P8): si hay una voz `es` que no pida red; `speak` lee y `spoken` avisa de que acabó o se cortó. */
  speakAvailable(): Promise<{ available: boolean }>
  speak(o: { text: string }): Promise<void>
  stopSpeaking(): Promise<void>
  addListener(event: 'partial' | 'final' | 'end' | 'error' | 'spoken', cb: (data: { text?: unknown; code?: unknown }) => void): Promise<{ remove(): Promise<void> }>
}

const ERRORS: readonly DictationError[] = ['permission', 'no_language', 'no_speech', 'cancelled', 'failed']
const asError = (code: unknown): DictationError => (ERRORS.includes(code as DictationError) ? (code as DictationError) : 'failed')
const asText = (t: unknown): string => (typeof t === 'string' ? t : '')

/** El reconocedor sobre el plugin: traduce sus eventos (solo el texto) y deja de oírlos al acabar. */
export function bridge(plugin: VoiceNative): Recognizer {
  let handles: { remove(): Promise<void> }[] = []
  const unlisten = () => {
    const hs = handles
    handles = []
    for (const h of hs) void h.remove()
  }
  return {
    async availability() {
      const a = await plugin.availability()
      if (a.state === 'ready') return { state: 'ready' }
      if (a.state === 'no_language') return { state: 'no_language', canDownload: a.canDownload === true }
      return { state: 'unsupported' }
    },
    async start(on) {
      unlisten()
      handles = await Promise.all([
        plugin.addListener('partial', (d) => on.partial(asText(d.text))),
        plugin.addListener('final', (d) => on.final(asText(d.text))),
        plugin.addListener('error', (d) => on.error(asError(d.code))),
        plugin.addListener('end', () => {
          unlisten()
          on.end()
        }),
      ])
      try {
        await plugin.start(dictationOptions())
      } catch {
        unlisten()
        on.error('failed')
        on.end()
      }
    },
    stop: () => plugin.stop(),
    cancel: () => plugin.cancel(),
    downloadLanguage: () => plugin.downloadLanguage(),
    openSettings: (what) => plugin.openSettings({ what }),
  }
}

/** En la web: sin dictado de la app. No mira el reconocedor del navegador. */
const web: Recognizer = {
  availability: async () => ({ state: 'unsupported' }),
  async start(on) {
    on.error('failed')
    on.end()
  },
  stop: async () => {},
  cancel: async () => {},
  downloadLanguage: async () => {},
  openSettings: async () => {},
}

let native: Recognizer | null = null
let override: Recognizer | null = null
let plugin: VoiceNative | null = null
/** El plugin `Voice`, registrado una sola vez: lo comparten el dictado y la lectura. */
const voicePlugin = (): VoiceNative => (plugin ??= registerPlugin<VoiceNative>('Voice'))

/** El de los tests y de `__demo` (`null` vuelve al de verdad). */
export function overrideRecognizer(r: Recognizer | null): void {
  override = r
}

/** El reconocedor de este aparato: el plugin en Android; en la web, ninguno. */
export function recognizer(): Recognizer {
  if (override) return override
  if (Capacitor.getPlatform() !== 'android') return web
  native ??= bridge(voicePlugin())
  return native
}

/*
 * Leer en voz alta (006 P8, H15; plan.md › «Leer en voz alta»): un botón al pie de cada respuesta la lee con la voz del
 * propio móvil. Solo voces que no piden red: en Android las elige `VoicePlugin` (`TextToSpeech`, una voz `es` con
 * `isNetworkConnectionRequired() == false`) y en la web, `speechSynthesis` con voces `es-*` que sean `localService`.
 * Sin voz local no hay lector y `SpeakButton` no pinta el botón. Suena una lectura a la vez: una nueva acaba la anterior.
 * `onEnd` se llama **siempre**, una sola vez: al acabar sola, al parar, al sustituirla otra o si no se pudo leer.
 */
export interface Speaker {
  available(): Promise<boolean>
  speak(text: string, onEnd: () => void): Promise<void>
  stop(): Promise<void>
}

/** La voz de este aparato: es-* y local (sin red), la de España primero. Una voz de red o de otro idioma no vale. */
export function pickLocalSpanishVoice<V extends { lang: string; localService: boolean }>(voices: readonly V[]): V | null {
  const es = voices.filter((v) => v.localService && /^es([-_]|$)/i.test(v.lang))
  return es.find((v) => /^es[-_]ES$/i.test(v.lang)) ?? es[0] ?? null
}

/** Lo que acaba la lectura en curso (una sola vez): la guarda el lector y la dispara `finish`. */
function oneEnd() {
  let ending: (() => void) | null = null
  return {
    set(f: () => void) {
      ending = f
    },
    finish() {
      const f = ending
      ending = null
      f?.()
    },
  }
}

/** El lector sobre el plugin: pasa solo el texto y se entera de que acabó por el evento `spoken`. */
export function speakerBridge(plugin: VoiceNative): Speaker {
  const end = oneEnd()
  let handle: { remove(): Promise<void> } | null = null
  const finish = () => {
    const h = handle
    handle = null
    if (h) void h.remove()
    end.finish()
  }
  return {
    async available() {
      try {
        return (await plugin.speakAvailable()).available === true
      } catch {
        return false
      }
    },
    async speak(text, onEnd) {
      finish()
      end.set(onEnd)
      try {
        handle = await plugin.addListener('spoken', () => finish())
        await plugin.speak({ text })
      } catch {
        finish()
      }
    },
    async stop() {
      try {
        await plugin.stopSpeaking()
      } catch {
        // Da igual: se da por parada.
      }
      finish()
    },
  }
}

/** Las voces del navegador, esperándolas un momento si aún no han llegado (`voiceschanged`). */
async function localVoice(): Promise<SpeechSynthesisVoice | null> {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return null
  const synth = speechSynthesis
  const now = pickLocalSpanishVoice(synth.getVoices())
  if (now || synth.getVoices().length) return now
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      synth.removeEventListener('voiceschanged', done)
      resolve(pickLocalSpanishVoice(synth.getVoices()))
    }
    const timer = setTimeout(done, 1500)
    synth.addEventListener('voiceschanged', done)
  })
}

/** En la web (y el iPhone): `speechSynthesis` solo con una voz local en español. */
export function webSpeaker(): Speaker {
  const end = oneEnd()
  let current: SpeechSynthesisUtterance | null = null
  // Cada `speak` y cada `stop` suben el número: si, mientras llegaban las voces, se paró o se pidió otra lectura, esta no suena.
  let turn = 0
  return {
    available: async () => (await localVoice()) !== null,
    async speak(text, onEnd) {
      const mine = ++turn
      current = null
      end.finish()
      end.set(onEnd)
      const voice = await localVoice()
      if (mine !== turn) return
      if (!voice) {
        end.finish()
        return
      }
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang.replace('_', '-')
      const done = () => {
        if (current !== u) return
        current = null
        end.finish()
      }
      u.onend = done
      u.onerror = done
      current = u
      speechSynthesis.cancel()
      current = u
      speechSynthesis.speak(u)
    },
    async stop() {
      turn++
      current = null
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
      end.finish()
    },
  }
}

let nativeSpeaker: Speaker | null = null
let browserSpeaker: Speaker | null = null
let speakerOverride: Speaker | null = null

/** El de los tests y de `__demo` (`null` vuelve al de verdad). */
export function overrideSpeaker(s: Speaker | null): void {
  speakerOverride = s
}

/** El lector de este aparato: el plugin en Android; en la web, `speechSynthesis` con voz local. */
export function speaker(): Speaker {
  if (speakerOverride) return speakerOverride
  // Uno solo por aparato: quien dicta (`useDictation`) para la lectura que empezó el botón.
  if (Capacitor.getPlatform() !== 'android') return (browserSpeaker ??= webSpeaker())
  nativeSpeaker ??= speakerBridge(voicePlugin())
  return nativeSpeaker
}

/** El guion del lector de mentira. */
export interface FakeSpeech {
  /** Si hay voz local en este aparato (de fábrica, sí). */
  available?: boolean
  /** Acaba sola tras tanto; sin él, lee hasta que se le para (`end()` la acaba como si terminase). */
  durationMs?: number
}

export type FakeSpeaker = Speaker & {
  /** Lo que se le ha dado a leer, en orden. */
  spoken: string[]
  /** `speak` y `stop`, en orden. */
  calls: string[]
  /** La lectura acaba sola, como si terminase el texto. */
  end(): void
}

/** Un lector de mentira, para los tests y `__demo`. */
export function fakeSpeaker(script: FakeSpeech = {}): FakeSpeaker {
  const ending = oneEnd()
  let timer: ReturnType<typeof setTimeout> | null = null
  const finish = () => {
    if (timer) clearTimeout(timer)
    timer = null
    ending.finish()
  }
  const fake: FakeSpeaker = {
    spoken: [],
    calls: [],
    available: async () => script.available ?? true,
    async speak(text, onEnd) {
      finish()
      fake.calls.push('speak')
      fake.spoken.push(text)
      ending.set(onEnd)
      if (script.durationMs !== undefined) timer = setTimeout(finish, script.durationMs)
    },
    async stop() {
      fake.calls.push('stop')
      finish()
    },
    end: finish,
  }
  return fake
}

/** El guion del reconocedor de mentira. */
export interface FakeDictation {
  availability?: DictationAvailability
  /** `prompt`: lo pide al primer `start` y se concede; `denied`: negado. */
  permission?: 'granted' | 'prompt' | 'denied'
  /** Lo que «oye», palabra a palabra. */
  words?: string[]
  stepMs?: number
  /** Cómo acaba tras las palabras: `wait` (hasta `stop`), `final`, `no_speech` o `failed`. */
  end?: 'wait' | 'final' | 'no_speech' | 'failed'
  /** Un error al empezar (en Android 12, el idioma que falta se sabe así). */
  startError?: DictationError
}

export type FakeRecognizer = Recognizer & {
  /** Lo que se le ha pedido, en orden (`openSettings:permission`…). */
  calls: string[]
  permissionAsked: number
  /** Un corte (una llamada, bloquear): como el plugin en `handleOnPause`, para y deja lo reconocido. */
  interrupt(): void
}

/** Un reconocedor de mentira, para los tests y `__demo.dictation`. */
export function fakeRecognizer(script: FakeDictation = {}): FakeRecognizer {
  let permission = script.permission ?? 'granted'
  let session: { on: DictationHandlers; heard: string; timers: ReturnType<typeof setTimeout>[]; done: boolean } | null = null
  const finish = (how: 'final' | 'cancel' | DictationError) => {
    const s = session
    if (!s || s.done) return
    s.done = true
    s.timers.forEach(clearTimeout)
    session = null
    if (how === 'final') {
      if (s.heard) s.on.final(s.heard)
      else s.on.error('no_speech')
    } else if (how === 'cancel') s.on.error('cancelled')
    else s.on.error(how)
    s.on.end()
  }
  const fake: FakeRecognizer = {
    calls: [],
    permissionAsked: 0,
    async availability() {
      fake.calls.push('availability')
      return script.availability ?? { state: 'ready' }
    },
    async start(on) {
      fake.calls.push('start')
      if (permission === 'prompt') {
        fake.permissionAsked++
        permission = 'granted'
      }
      if (permission === 'denied') {
        fake.permissionAsked++
        on.error('permission')
        on.end()
        return
      }
      if (script.startError) {
        on.error(script.startError)
        on.end()
        return
      }
      const s = { on, heard: '', timers: [] as ReturnType<typeof setTimeout>[], done: false }
      session = s
      const words = script.words ?? []
      const step = script.stepMs ?? 120
      words.forEach((w, i) =>
        s.timers.push(
          setTimeout(() => {
            if (s.done) return
            s.heard = s.heard ? `${s.heard} ${w}` : w
            on.partial(s.heard)
          }, step * (i + 1)),
        ),
      )
      const end = script.end ?? 'wait'
      if (end !== 'wait') s.timers.push(setTimeout(() => finish(end === 'final' ? 'final' : end), step * (words.length + 1)))
    },
    async stop() {
      fake.calls.push('stop')
      finish('final')
    },
    async cancel() {
      fake.calls.push('cancel')
      finish('cancel')
    },
    async downloadLanguage() {
      fake.calls.push('downloadLanguage')
    },
    async openSettings(what) {
      fake.calls.push(`openSettings:${what}`)
    },
    interrupt() {
      finish('final')
    },
  }
  return fake
}
