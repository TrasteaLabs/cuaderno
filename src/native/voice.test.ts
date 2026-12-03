import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bridge, fakeRecognizer, fakeSpeaker, overrideRecognizer, overrideSpeaker, pickLocalSpanishVoice, recognizer, speaker, speakerBridge, webSpeaker, type DictationError, type VoiceNative } from './voice'

/**
 * 006 P5 · H11: el puente con el plugin `Voice`. En la web no hay dictado de la app (y nunca se mira el reconocedor del
 * navegador, que reconoce en servidores); en Android, el puente traduce los eventos del plugin; por él solo pasa texto.
 */
afterEach(() => {
  overrideRecognizer(null)
  overrideSpeaker(null)
  vi.unstubAllGlobals()
})

/** Un plugin de mentira con sus oyentes, para ver qué traduce el puente. */
function nativeStub(opts: { fail?: boolean } = {}) {
  const listeners = new Map<string, (d: unknown) => void>()
  const removed: string[] = []
  const calls: unknown[][] = []
  const plugin: VoiceNative = {
    availability: async () => ({ state: 'no_language', canDownload: true }),
    start: async (o) => {
      calls.push(['start', o])
      if (opts.fail) throw new Error('no')
    },
    stop: async () => void calls.push(['stop']),
    cancel: async () => void calls.push(['cancel']),
    downloadLanguage: async () => void calls.push(['downloadLanguage']),
    openSettings: async (o) => void calls.push(['openSettings', o]),
    speakAvailable: async () => ({ available: true }),
    speak: async () => undefined,
    stopSpeaking: async () => undefined,
    addListener: async (event, cb) => {
      listeners.set(event, cb as (d: unknown) => void)
      return { remove: async () => void removed.push(event) }
    },
  }
  const emit = (event: string, data: unknown) => listeners.get(event)?.(data)
  return { plugin, emit, removed, calls }
}

describe('voice.ts (H11)', () => {
  it('en la web, availability() es unsupported y nunca mira webkitSpeechRecognition', async () => {
    const looked = vi.fn()
    vi.stubGlobal(
      'webkitSpeechRecognition',
      new Proxy(function () {}, {
        get: (_t, p) => {
          looked(p)
          return undefined
        },
        construct: () => {
          looked('new')
          return {}
        },
      }),
    )
    const r = recognizer()
    expect(await r.availability()).toEqual({ state: 'unsupported' })
    const errors: DictationError[] = []
    await r.start({ partial: () => {}, final: () => {}, end: () => {}, error: (e) => errors.push(e) })
    expect(errors).toEqual(['failed'])
    expect(looked).not.toHaveBeenCalled()
    expect(readFileSync(join(process.cwd(), 'src/native/voice.ts'), 'utf8')).not.toMatch(/webkitSpeechRecognition|speechRecognition/i)
  })

  it('el puente traduce los eventos del plugin y deja de oír al acabar', async () => {
    const { plugin, emit, removed, calls } = nativeStub()
    const r = bridge(plugin)
    expect(await r.availability()).toEqual({ state: 'no_language', canDownload: true })
    const got: string[] = []
    await r.start({ partial: (t) => got.push(`p:${t}`), final: (t) => got.push(`f:${t}`), end: () => got.push('end'), error: (e) => got.push(`e:${e}`) })
    // Siempre dentro del móvil (H14).
    expect(calls[0]).toEqual(['start', { onDevice: true }])
    emit('partial', { text: 'ha dormido' })
    emit('final', { text: 'ha dormido dos horas' })
    emit('error', { code: 'no_speech' })
    emit('error', { code: 'raro' })
    emit('end', {})
    expect(got).toEqual(['p:ha dormido', 'f:ha dormido dos horas', 'e:no_speech', 'e:failed', 'end'])
    expect(removed.sort()).toEqual(['end', 'error', 'final', 'partial'])
    await r.stop()
    await r.cancel()
    await r.downloadLanguage()
    await r.openSettings('language')
    expect(calls.slice(1)).toEqual([['stop'], ['cancel'], ['downloadLanguage'], ['openSettings', { what: 'language' }]])
  })

  it('si el plugin no arranca, es un fallo y se acaba', async () => {
    const { plugin } = nativeStub({ fail: true })
    const got: string[] = []
    await bridge(plugin).start({ partial: () => {}, final: () => {}, end: () => got.push('end'), error: (e) => got.push(e) })
    expect(got).toEqual(['failed', 'end'])
  })

  it('por el puente solo pasa texto: ningún evento lleva audio', async () => {
    const { plugin, emit } = nativeStub()
    const seen: unknown[] = []
    await bridge(plugin).start({ partial: (t) => seen.push(t), final: (t) => seen.push(t), end: () => {}, error: () => {} })
    emit('partial', { text: 'hola', audio: new Uint8Array([1, 2]) })
    emit('final', { text: 'hola', buffer: [1] })
    expect(seen).toEqual(['hola', 'hola'])
    const java = readFileSync(join(process.cwd(), 'android/app/src/main/java/com/trastealabs/cuaderno/VoicePlugin.java'), 'utf8')
    // Ni se guarda en un fichero ni se pasa a JS nada que no sea texto.
    expect(java).not.toMatch(/FileOutputStream|getFilesDir|getCacheDir|EXTRA_AUDIO|AUDIO_SOURCE/)
    expect(java).not.toMatch(/put\("(audio|buffer)"/)
  })

  it('overrideRecognizer cambia el que da recognizer() (para los tests y __demo), y null lo devuelve', async () => {
    const fake = fakeRecognizer({ availability: { state: 'ready' } })
    overrideRecognizer(fake)
    expect(recognizer()).toBe(fake)
    overrideRecognizer(null)
    expect(await recognizer().availability()).toEqual({ state: 'unsupported' })
  })

  it('fakeRecognizer: parciales palabra a palabra y el final al parar; el permiso se pide al primer start', async () => {
    const fake = fakeRecognizer({ words: ['ha', 'comido', 'plátano'], permission: 'prompt', stepMs: 1 })
    expect(fake.permissionAsked).toBe(0)
    await fake.availability()
    expect(fake.permissionAsked).toBe(0)
    const got: string[] = []
    await fake.start({ partial: (t) => got.push(`p:${t}`), final: (t) => got.push(`f:${t}`), end: () => got.push('end'), error: (e) => got.push(`e:${e}`) })
    expect(fake.permissionAsked).toBe(1)
    await new Promise((r) => setTimeout(r, 30))
    await fake.stop()
    expect(got).toEqual(['p:ha', 'p:ha comido', 'p:ha comido plátano', 'f:ha comido plátano', 'end'])
  })
})

/**
 * 006 P8 · H15: leer en voz alta. Solo con voces del propio móvil: en la web, `es-*` con `localService: true`; en
 * Android, la voz `es` que no pide red (lo decide el plugin y el puente solo lo cuenta). Sin voz local no hay lector.
 */
type FakeVoice = { name: string; lang: string; localService: boolean }
const voices = {
  esLocal: { name: 'Mónica', lang: 'es-ES', localService: true },
  esMxLocal: { name: 'Paulina', lang: 'es_MX', localService: true },
  esRed: { name: 'Google español', lang: 'es-ES', localService: false },
  enLocal: { name: 'Samantha', lang: 'en-US', localService: true },
  gl: { name: 'Carmela', lang: 'gl-ES', localService: true },
} satisfies Record<string, FakeVoice>

/** Un `speechSynthesis` de mentira: lo que se le dice y cómo acaba cada lectura. */
function synthStub(list: FakeVoice[], opts: { late?: boolean } = {}) {
  const said: { text: string; voice: FakeVoice | null; lang: string }[] = []
  const utterances: { onend: (() => void) | null; onerror: (() => void) | null }[] = []
  let cancelled = 0
  const handlers = new Set<() => void>()
  let loaded: FakeVoice[] = opts.late ? [] : list
  class Utterance {
    text: string
    voice: FakeVoice | null = null
    lang = ''
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(text: string) {
      this.text = text
    }
  }
  const synth = {
    getVoices: () => loaded,
    speak: (u: Utterance) => {
      said.push({ text: u.text, voice: u.voice, lang: u.lang })
      utterances.push(u)
    },
    cancel: () => {
      cancelled++
      // El navegador acaba la lectura que había.
      utterances.at(-1)?.onend?.()
    },
    addEventListener: (_e: string, f: () => void) => void handlers.add(f),
    removeEventListener: (_e: string, f: () => void) => void handlers.delete(f),
  }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  return {
    said,
    utterances,
    cancelled: () => cancelled,
    load: () => {
      loaded = list
      handlers.forEach((f) => f())
    },
  }
}

/** Un plugin con la lectura: lo que se le pide y los oyentes del evento `spoken`. */
function speakStub(available = true) {
  const listeners = new Map<string, (d: unknown) => void>()
  const removed: string[] = []
  const calls: unknown[][] = []
  const { plugin: base } = nativeStub()
  const plugin: VoiceNative = {
    ...base,
    speakAvailable: async () => ({ available }),
    speak: async (o) => void calls.push(['speak', o]),
    stopSpeaking: async () => void calls.push(['stopSpeaking']),
    addListener: async (event, cb) => {
      listeners.set(event, cb as (d: unknown) => void)
      return { remove: async () => void removed.push(event) }
    },
  }
  return { plugin, emit: (e: string, d: unknown) => listeners.get(e)?.(d), removed, calls }
}

describe('voice.ts · leer en voz alta (H15)', () => {
  it('en la web solo se eligen voces es-* con localService: true', () => {
    expect(pickLocalSpanishVoice([voices.enLocal, voices.esRed, voices.esLocal])).toBe(voices.esLocal)
    expect(pickLocalSpanishVoice([voices.esRed, voices.esMxLocal])).toBe(voices.esMxLocal)
    expect(pickLocalSpanishVoice([voices.esMxLocal, voices.esLocal])).toBe(voices.esLocal)
    // Una voz de otro idioma, aunque sea local, o una española que va por la red, no vale.
    expect(pickLocalSpanishVoice([voices.enLocal, voices.gl, voices.esRed])).toBeNull()
    expect(pickLocalSpanishVoice([])).toBeNull()
  })

  it('en la web, sin speechSynthesis o sin voz local en español, no hay lector', async () => {
    expect(await webSpeaker().available()).toBe(false)
    synthStub([voices.enLocal, voices.esRed])
    expect(await webSpeaker().available()).toBe(false)
  })

  it('en la web, con una voz local en español: lee con ella, en es-ES, y acaba avisando', async () => {
    const stub = synthStub([voices.esRed, voices.esLocal])
    const web = webSpeaker()
    expect(await web.available()).toBe(true)
    let ended = 0
    await web.speak('Pesaba 4,18 kg al mes.', () => ended++)
    expect(stub.said).toEqual([{ text: 'Pesaba 4,18 kg al mes.', voice: voices.esLocal, lang: 'es-ES' }])
    stub.utterances[0].onend!()
    expect(ended).toBe(1)
  })

  it('en la web, sin voz local no lee nada aunque se lo pidan (nunca una voz de red)', async () => {
    const stub = synthStub([voices.esRed])
    let ended = 0
    await webSpeaker().speak('Hola', () => ended++)
    expect(stub.said).toEqual([])
    expect(ended).toBe(1)
  })

  it('en la web, las voces que llegan tarde (voiceschanged) se esperan', async () => {
    const stub = synthStub([voices.esLocal], { late: true })
    const p = webSpeaker().available()
    stub.load()
    expect(await p).toBe(true)
  })

  it('en la web, parar corta la lectura y avisa una sola vez; un fallo de la voz también acaba', async () => {
    const stub = synthStub([voices.esLocal])
    const web = webSpeaker()
    let ended = 0
    await web.speak('Hola', () => ended++)
    await web.stop()
    expect(stub.cancelled()).toBeGreaterThan(0)
    expect(ended).toBe(1)
    stub.utterances[0].onend?.()
    expect(ended).toBe(1)
    await web.speak('Otra', () => ended++)
    stub.utterances[1].onerror!()
    expect(ended).toBe(2)
  })

  it('en la web, si se para mientras llegan las voces, la lectura no suena (y avisa una vez)', async () => {
    const stub = synthStub([voices.esLocal], { late: true })
    const web = webSpeaker()
    let ended = 0
    const p = web.speak('Hola', () => ended++)
    await web.stop()
    stub.load()
    await p
    expect(stub.said).toEqual([])
    expect(ended).toBe(1)
  })

  it('una lectura nueva acaba la anterior (solo suena una a la vez)', async () => {
    synthStub([voices.esLocal])
    const web = webSpeaker()
    const order: string[] = []
    await web.speak('Uno', () => order.push('uno acaba'))
    await web.speak('Dos', () => order.push('dos acaba'))
    expect(order).toEqual(['uno acaba'])
  })

  it('speaker() sin plugin ni voz es el de la web (no disponible aquí), y overrideSpeaker lo cambia', async () => {
    expect(await speaker().available()).toBe(false)
    const fake = fakeSpeaker()
    overrideSpeaker(fake)
    expect(speaker()).toBe(fake)
    overrideSpeaker(null)
    expect(await speaker().available()).toBe(false)
  })

  it('Android: available() cuenta lo que dice el plugin (la voz sin red la elige él); sin plugin, no hay', async () => {
    expect(await speakerBridge(speakStub(true).plugin).available()).toBe(true)
    expect(await speakerBridge(speakStub(false).plugin).available()).toBe(false)
    const broken: VoiceNative = {
      ...speakStub().plugin,
      speakAvailable: async () => {
        throw new Error('sin plugin')
      },
    }
    expect(await speakerBridge(broken).available()).toBe(false)
  })

  it('Android: speak pasa solo el texto al plugin y el evento spoken lo acaba, dejando de oír', async () => {
    const { plugin, emit, removed, calls } = speakStub()
    const sp = speakerBridge(plugin)
    let ended = 0
    await sp.speak('Duerme 12 h 6 min al día.', () => ended++)
    expect(calls).toEqual([['speak', { text: 'Duerme 12 h 6 min al día.' }]])
    emit('spoken', {})
    expect(ended).toBe(1)
    expect(removed).toEqual(['spoken'])
    emit('spoken', {})
    expect(ended).toBe(1)
  })

  it('Android: stop llama a stopSpeaking, una lectura nueva acaba la anterior y, si el plugin falla, se acaba', async () => {
    const { plugin, emit, calls } = speakStub()
    const sp = speakerBridge(plugin)
    const order: string[] = []
    await sp.speak('Uno', () => order.push('uno'))
    await sp.speak('Dos', () => order.push('dos'))
    expect(order).toEqual(['uno'])
    await sp.stop()
    expect(calls.at(-1)).toEqual(['stopSpeaking'])
    emit('spoken', {})
    expect(order).toEqual(['uno', 'dos'])
    let failed = 0
    const bad = speakerBridge({
      ...plugin,
      speak: async () => {
        throw new Error('no')
      },
    })
    await bad.speak('x', () => failed++)
    expect(failed).toBe(1)
  })

  it('el plugin Java lee solo con una voz que no pide red ni falta por instalar, y no escribe el audio en ningún fichero', () => {
    const java = readFileSync(join(process.cwd(), 'android/app/src/main/java/com/trastealabs/cuaderno/VoicePlugin.java'), 'utf8')
    expect(java).toMatch(/isNetworkConnectionRequired\(\)/)
    expect(java).toMatch(/KEY_FEATURE_NOT_INSTALLED/)
    expect(java).toMatch(/stopSpeaking/)
    expect(java).not.toMatch(/synthesizeToFile|getCacheDir|getFilesDir/)
    const manifest = readFileSync(join(process.cwd(), 'android/app/src/main/AndroidManifest.xml'), 'utf8')
    expect(manifest).toMatch(/android\.intent\.action\.TTS_SERVICE/)
  })

  it('fakeSpeaker: guarda lo que se le lee, acaba solo tras durationMs y avisa al parar', async () => {
    const fake = fakeSpeaker({ durationMs: 5 })
    expect(await fake.available()).toBe(true)
    let ended = 0
    await fake.speak('Hola', () => ended++)
    expect(fake.spoken).toEqual(['Hola'])
    await new Promise((r) => setTimeout(r, 20))
    expect(ended).toBe(1)
    const slow = fakeSpeaker()
    await slow.speak('Largo', () => ended++)
    await slow.stop()
    expect(ended).toBe(2)
    expect(slow.calls).toEqual(['speak', 'stop'])
    expect(await fakeSpeaker({ available: false }).available()).toBe(false)
  })
})
