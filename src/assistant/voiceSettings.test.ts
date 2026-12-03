import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dictationOptions, SERVER_DICTATION_APPROVED, serverDictationSwitch } from './voiceSettings'

/**
 * 006 P5 · H14: el dictado con servidor (iPhone y Android sin el idioma) está planificado y apagado hasta que quien
 * mantiene la app lo apruebe. Sin aprobación, el ajuste no existe, `start` no admite `onDevice: false` y nadie mira `webkitSpeechRecognition`.
 */
const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8')

describe('El dictado con servidor (H14)', () => {
  it('sin la aprobación previa, SERVER_DICTATION_APPROVED es false', () => {
    expect(SERVER_DICTATION_APPROVED).toBe(false)
  })

  it('no hay interruptor del dictado con servidor', () => {
    expect(serverDictationSwitch()).toBe(false)
  })

  it('start solo admite el dictado dentro del móvil: pedir el de servidor es un error', () => {
    expect(dictationOptions()).toEqual({ onDevice: true })
    expect(() => dictationOptions({ server: true })).toThrow(/servidor/)
  })

  it('ni el puente ni las pantallas miran webkitSpeechRecognition ni SpeechRecognition del navegador', () => {
    for (const f of ['native/voice.ts', 'app/assistant/useDictation.ts', 'app/assistant/MicButton.tsx', 'app/assistant/Composer.tsx', 'app/settings/AssistantScreen.tsx']) {
      expect(read(f), f).not.toMatch(/webkitSpeechRecognition|\bSpeechRecognition\b/)
    }
  })

  it('el plugin de Android rechaza onDevice: false y usa solo el reconocedor del dispositivo', () => {
    const java = readFileSync(join(process.cwd(), 'android/app/src/main/java/com/trastealabs/cuaderno/VoicePlugin.java'), 'utf8')
    expect(java).toMatch(/createOnDeviceSpeechRecognizer/)
    expect(java).not.toMatch(/\bcreateSpeechRecognizer\b/)
    expect(java).toMatch(/onDevice/)
    // El audio no se toca: onBufferReceived no hace nada con él.
    expect(java).toMatch(/onBufferReceived\([^)]*\)\s*\{\s*(\/\/[^\n]*\n\s*)*\}/)
  })
})
