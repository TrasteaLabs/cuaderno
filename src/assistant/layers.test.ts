import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { inside, reachable, short, sources, SRC } from '../test/imports'

/**
 * El asistente se carga perezoso (plan del 005): `Shell` y Ajustes solo leen `settings.ts`, que no arrastra
 * proveedores, herramientas ni el bucle de una pregunta. Y `src/assistant/` no tiene pantalla: ni React ni
 * `src/app/`, para que se pruebe entero sin montar nada.
 */
const ASSISTANT = join(SRC, 'assistant')

describe('Las capas del asistente', { timeout: 30000 }, () => {
  it('settings.ts no carga providers/, tools/ ni ask.ts, ni de lejos', () => {
    const heavy = (f: string) => inside(f, join(ASSISTANT, 'providers')) || inside(f, join(ASSISTANT, 'tools')) || f === join(ASSISTANT, 'ask.ts')
    const wrong = [...reachable(join(ASSISTANT, 'settings.ts'))].filter(heavy).map(short)
    expect(wrong).toEqual([])
  })

  it('nada de src/assistant/ importa React ni src/app/', () => {
    const files = sources(ASSISTANT)
    expect(files.length).toBeGreaterThan(5)
    const wrong = files.flatMap((f) => {
      const text = readFileSync(f, 'utf8')
      const specs = [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => m[1])
      return specs.filter((s) => s === 'react' || s.startsWith('react/') || s.startsWith('react-dom') || /(^|\/)app(\/|$)/.test(s)).map((s) => `${short(f)} → ${s}`)
    })
    expect(wrong).toEqual([])
  })

  it('los adaptadores y el de mentira solo se cargan con import(): fuera de providers/, solo se importa su index', () => {
    const providers = join(ASSISTANT, 'providers')
    const wrong = sources(ASSISTANT)
      .filter((f) => !inside(f, providers))
      .flatMap((f) => [...reachable(f)].filter((n) => inside(n, providers)).map((n) => `${short(f)} → ${short(n)}`))
    // `ask.ts` recibe el proveedor ya cargado; `providers/index.ts` solo tiene `providerChoices` y `loadProvider`.
    expect(wrong.filter((w) => !w.endsWith('→ assistant/providers/index.ts'))).toEqual([])
  })

  // P5: la tortuga va en las pantallas, que se cargan con la app; ni ellas ni lo suyo arrastran el asistente pesado.
  it('las pantallas con tortuga y lo suyo no cargan proveedores, herramientas ni ask.ts', () => {
    const heavy = (f: string) => inside(f, join(ASSISTANT, 'providers')) || inside(f, join(ASSISTANT, 'tools')) || f === join(ASSISTANT, 'ask.ts')
    const app = join(SRC, 'app')
    const screens = [
      'app/assistant/AssistantContext.tsx',
      'app/assistant/TurtlePerch.tsx',
      'app/assistant/Turtle.tsx',
      'app/assistant/turtleRules.ts',
      // P5b: la burbuja y sus datos (leen del dominio y del almacén, nunca del asistente pesado).
      'app/assistant/bubbleRules.ts',
      'app/assistant/useBubbleFacts.ts',
      'app/hoy/HoyScreen.tsx',
      'app/screens/DiarioScreen.tsx',
      'app/screens/RecuerdosScreen.tsx',
      'app/expediente/ExpedienteHead.tsx',
      'app/health/VaccinesScreen.tsx',
      'app/growth/GrowthScreen.tsx',
      'app/sleep/SleepScreen.tsx',
      'app/food/FeedingScreen.tsx',
    ].map((f) => join(SRC, f))
    expect(inside(screens[0], app)).toBe(true)
    const wrong = screens.flatMap((s) => [...reachable(s)].filter(heavy).map((n) => `${short(s)} → ${short(n)}`))
    expect(wrong).toEqual([])
    // Y de verdad usan la tortuga (si no, la prueba no prueba nada).
    for (const s of screens.slice(6)) expect([...reachable(s)].some((n) => n.endsWith('TurtlePerch.tsx')), short(s)).toBe(true)
  })

  // 006 P7: «Para el pediatra» funciona con el asistente apagado; redactar se carga con import() al tocar el botón.
  it('la pantalla del pediatra no carga draftSummary.ts, proveedores, herramientas ni ask.ts; los carga al redactar', () => {
    const heavy = (f: string) => inside(f, join(ASSISTANT, 'providers')) || inside(f, join(ASSISTANT, 'tools')) || f === join(ASSISTANT, 'ask.ts') || f === join(ASSISTANT, 'draftSummary.ts')
    const screen = join(SRC, 'app', 'pediatrician', 'PediatricianScreen.tsx')
    const reach = [...reachable(screen)]
    expect(reach.some((n) => n.endsWith('DraftBlock.tsx'))).toBe(true)
    expect(reach.filter(heavy).map(short)).toEqual([])
    // 007 P1: el gancho común (`useDraftRun`, de DraftBlock y de MemoryDraft) es quien los carga con import().
    const hook = readFileSync(join(SRC, 'app', 'assistant', 'useDraftRun.ts'), 'utf8')
    expect(hook).toMatch(/import\('\.\.\/\.\.\/assistant\/draftSummary'\)/)
    expect(hook).toMatch(/import\('\.\.\/\.\.\/assistant\/providers'\)/)
    expect([...reachable(join(SRC, 'app', 'pediatrician', 'DraftBlock.tsx'))].some((n) => n.endsWith('useDraftRun.ts'))).toBe(true)
  })

  // 007 P1 y P2: los formularios de nota, hito y foto del mes llevan «Proponer un pie» y «Redactar el mes» sin arrastrar lo pesado; lo carga useDraftRun al tocar.
  it('los formularios de nota, hito y foto del mes alcanzan MemoryDraft.tsx pero no draftSummary.ts, proveedores, herramientas ni ask.ts', () => {
    const heavy = (f: string) => inside(f, join(ASSISTANT, 'providers')) || inside(f, join(ASSISTANT, 'tools')) || f === join(ASSISTANT, 'ask.ts') || f === join(ASSISTANT, 'draftSummary.ts')
    for (const form of ['app/types/note/index.tsx', 'app/types/milestone/index.tsx', 'app/types/monthly/index.tsx']) {
      const reach = [...reachable(join(SRC, form))]
      expect(reach.some((n) => n.endsWith('MemoryDraft.tsx')), form).toBe(true)
      expect(reach.filter(heavy).map(short), form).toEqual([])
    }
  })

  // 006 P5: el puente del dictado solo se carga con import() desde el campo y desde Ajustes › Asistente.
  it('native/voice.ts no se carga al cargar el campo, la conversación ni Ajustes › Asistente', () => {
    const voice = join(SRC, 'native', 'voice.ts')
    const users = ['app/assistant/Composer.tsx', 'app/assistant/MicButton.tsx', 'app/assistant/useDictation.ts', 'app/assistant/ConversationScreen.tsx', 'app/settings/AssistantScreen.tsx'].map((f) => join(SRC, f))
    expect(users.flatMap((u) => ([...reachable(u)].includes(voice) ? [short(u)] : []))).toEqual([])
    // Y de verdad lo cargan, perezoso.
    for (const f of ['app/assistant/useDictation.ts', 'app/settings/AssistantScreen.tsx']) expect(readFileSync(join(SRC, f), 'utf8'), f).toMatch(/import\('\.\.\/\.\.\/native\/voice'\)/)
  })
})
