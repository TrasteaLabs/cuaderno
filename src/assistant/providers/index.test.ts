import { afterEach, describe, expect, it, vi } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { ask } from '../ask'
import { PROVIDER_HOSTS } from '../models'
import { readSettings } from '../settings'
import { loadProvider, providerChoices } from './index'

afterEach(() => vi.unstubAllGlobals())

describe('Los proveedores que se pueden elegir (H30)', () => {
  it('en la versión de la familia, Claude y Gemini, nunca el de mentira ni ChatGPT (su rechazo no se lee por CORS, P8)', () => {
    expect(providerChoices(false)).toEqual(['anthropic', 'gemini'])
    expect(providerChoices(false)).not.toContain('fake')
    expect(providerChoices(false)).not.toContain('openai')
  })

  it('con las herramientas de desarrollo, también el de mentira', () => {
    expect(providerChoices(true)).toEqual(['anthropic', 'openai', 'gemini', 'fake'])
  })

  it('loadProvider carga el de mentira con import()', async () => {
    const p = await loadProvider('fake')
    expect(p.id).toBe('fake')
  })

  it.each(['anthropic', 'openai', 'gemini'] as const)('loadProvider carga el adaptador de %s con import(), sin llamar a la red', async (id) => {
    const spy = vi.fn(async () => new Response('', { status: 500 }))
    vi.stubGlobal('fetch', spy)
    const p = await loadProvider(id)
    expect(p.id).toBe(id)
    expect(spy).not.toHaveBeenCalled()
  })

  it('en la compilación de la familia, el de mentira y ChatGPT no se cargan aunque lleguen por meta', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_DEV_TOOLS', '')
    try {
      for (const id of ['fake', 'openai'] as const) await expect(loadProvider(id)).rejects.toMatchObject({ kind: 'no_key' })
      expect((await loadProvider('anthropic')).id).toBe('anthropic')
      expect((await loadProvider('gemini')).id).toBe('gemini')
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('Apagado de fábrica (H1)', () => {
  it('con el asistente apagado, leer los ajustes y preguntar no llama a fetch hacia ningún proveedor', async () => {
    const spy = vi.fn(async () => new Response('', { status: 500 }))
    vi.stubGlobal('fetch', spy)
    const store = await memoryStore()
    await store.create({ type: 'child', date: '2026-03-03', data: { name: 'Vera', sex: 'f', born: true, birthDate: '2026-03-03', ids: [] } })
    const st = await readSettings(store)
    expect(st.enabled).toBe(false)
    const provider = await loadProvider('fake')
    for await (const e of ask({ question: 'hola', history: [], tier: 'fast', signal: new AbortController().signal }, { store, provider, now: new Date() })) {
      expect(e.type).toBe('error')
    }
    const hosts = spy.mock.calls.map((c: unknown[]) => String(c[0]))
    expect(hosts.filter((u) => PROVIDER_HOSTS.some((h) => u.startsWith(h)))).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })
})
