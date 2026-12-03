import { describe, expect, it, vi, afterEach } from 'vitest'
import { ERROR_HELP, sentText, syncBadge, syncProblem } from './SyncScreen'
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
    expect(syncBadge(base)).toEqual({ tone: 'warn', text: 'Volver a conectar' })
    expect(syncBadge({ ...base, error: { code: 'lleno', message: '' } })?.text).toBe('Revisar sincronización')
  })
})
