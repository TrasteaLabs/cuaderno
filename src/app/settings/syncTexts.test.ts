import { describe, expect, it, vi, afterEach } from 'vitest'
import { ERROR_HELP, sentText, syncBadge, syncProblem, syncSummary, syncTitle } from './SyncScreen'
import type { SyncStatus } from '../../sync/service'

// Encargo 013: Sincronización es el patrón del texto corto.
describe('los textos de Sincronización', () => {
  afterEach(() => vi.useRealTimers())

  it('cada fallo tiene una frase que dice qué hacer, con «vosotros» y sin pasar de una línea', () => {
    for (const code of ['auth', 'caducado', 'carpeta', 'papelera', 'sin-configurar', 'clave', 'frase', 'version', 'lleno', 'red', 'otro']) {
      const help = ERROR_HELP[code]
      expect(help, code).toBeTruthy()
      expect(help.split(/[.!?](\s|$)/).filter((p) => p.trim()).length, code).toBe(1)
      expect(help.split(/\s+/).length, code).toBeLessThanOrEqual(14)
      expect(help, code).not.toMatch(/\b(Vuelve|Pon|Actualiza|Libera|prueba)\b/)
    }
  })

  it('el estado cabe en una línea: lo que falta enviar y lo último del otro móvil', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-27T10:00:00'))
    expect(sentText({ unsent: false, peers: {} })).toBe('Todo enviado')
    expect(sentText({ unsent: true, peers: { b: { at: '2026-11-27T09:55:00', author: 'Mamá' } } as never })).toBe('Falta enviar lo de este móvil · lo último de Mamá, hace 5 min')
  })

  it('no dice «Al día» con algo por enviar o sin red', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-27T10:00:00'))
    const calm = { backend: 'google', running: false, checking: false, unsent: false, error: null, lastAt: '2026-11-27T09:55:00' } as unknown as SyncStatus
    expect(syncSummary(calm)).toBe('Al día · hace 5 min')
    expect(syncTitle(calm)).toBe('Al día · hace 5 min')
    for (const [s, want] of [
      [{ ...calm, unsent: true }, 'Queda algo por enviar'],
      [{ ...calm, error: { code: 'red', message: '' } }, 'Sin conexión'],
    ] as [SyncStatus, string][]) {
      expect(syncSummary(s)).toBe(want)
      expect(syncTitle(s)).toBe(want)
    }
  })

  it('cada fallo de la nube dice lo suyo en palabras llanas y tiene su salida (020)', () => {
    const codes = ['auth', 'caducado', 'carpeta', 'papelera', 'lleno', 'red'] as const
    const shown = codes.map((code) => syncProblem({ code, message: 'Google Drive ha respondido 500' }))
    // Ni dos iguales ni códigos de Google, salvo «auth», que trae ya su frase (cancelado, permiso quitado…).
    expect(new Set(shown.map((p) => p.title + p.help)).size).toBe(codes.length)
    for (const [i, p] of shown.entries()) if (codes[i] !== 'auth') expect(p.title, codes[i]).not.toMatch(/\d{3}|respondido/)
    for (const p of shown) expect(p.exits.length).toBeGreaterThan(0)
    expect(syncProblem({ code: 'caducado', message: '' }).exits[0]).toBe('reconectar')
    expect(syncProblem({ code: 'carpeta', message: '' }).exits).toEqual(['otra-cuenta', 'recrear'])
    expect(syncProblem({ code: 'sin-configurar', message: '' }).title).toBe('Esta versión no tiene configurado Google Drive')
    // Ningún texto habla de un iPhone ni da por hecho quién usa cada móvil.
    for (const h of Object.values(ERROR_HELP)) expect(h).not.toMatch(/iPhone|Android|Mamá|Papá/)
  })

  it('en Hoy, el permiso caducado pide volver a conectar', () => {
    const base = { backend: 'google', running: false, checking: false, unsent: true, error: { code: 'caducado', message: '' } } as unknown as SyncStatus
    expect(syncBadge(base)).toMatchObject({ tone: 'warn', text: 'Volver a conectar' })
    expect(syncBadge({ ...base, error: { code: 'lleno', message: '' } })?.text).toBe('Revisar sincronización')
  })

  it('en Hoy, los estados de trabajo son solo un icono; con texto, solo sin conexión y lo que pide algo (026)', () => {
    const calm = { backend: 'google', running: false, checking: false, unsent: false, error: null } as unknown as SyncStatus
    const icons = [syncBadge(calm), syncBadge({ ...calm, checking: true }), syncBadge({ ...calm, running: true }), syncBadge({ ...calm, unsent: true })]
    expect(icons.map((b) => b?.icon)).toEqual(['cloud_done', 'sync', 'sync', 'cloud_upload'])
    for (const b of icons) {
      expect(b?.text).toBeNull()
      // Sin texto, el icono lleva su nombre para quien no ve.
      expect(b?.label).toBeTruthy()
    }
    const off = syncBadge({ ...calm, unsent: true, error: { code: 'red', message: '' } })
    expect(off).toMatchObject({ icon: 'cloud_off', text: 'Sin conexión · lo apuntado se guarda aquí' })
    expect(syncBadge({ ...calm, backend: null })).toBeNull()
  })
})
