// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { RESUMABLE, RESUME_MAX_MS, launchPlace, readPlace, resetLaunchPlace, savePlace } from './resume'
import { ROUTES } from './routes'
import { to } from '../domain/paths'

const NOW = Date.parse('2026-11-20T10:00:00')

describe('Volver donde se estaba', () => {
  it('guarda y lee la pestaña y la pantalla de encima', () => {
    savePlace('real', { tab: 'recuerdos', path: to.month(3) }, NOW)
    expect(readPlace('real', ROUTES, NOW + 60_000)).toEqual({ tab: 'recuerdos', path: to.month(3), at: NOW })
  })

  it('pasadas 2 horas desde que se dejó, nada', () => {
    savePlace('real', { tab: 'diario', path: to.entry('abc') }, NOW)
    expect(readPlace('real', ROUTES, NOW + RESUME_MAX_MS - 1)).not.toBeNull()
    expect(readPlace('real', ROUTES, NOW + RESUME_MAX_MS)).toBeNull()
  })

  it('nunca un formulario, la cámara ni el cuaderno de prueba: la pestaña sí', () => {
    for (const path of [to.create('note'), to.edit('abc'), to.camera(), to.photoChoice(), to.demo, to.backup, to.sync]) {
      savePlace('real', { tab: 'ella', path }, NOW)
      expect(readPlace('real', ROUTES, NOW), path).toEqual({ tab: 'ella', path: null, at: NOW })
    }
  })

  it('al volver de Google (web, 020), la pantalla desde la que se fue, aunque sea Sincronización', () => {
    savePlace('real', { tab: 'hoy', path: to.sync }, NOW)
    expect(readPlace('real', ROUTES, NOW + 5000, undefined, to.sync)).toEqual({ tab: 'hoy', path: to.sync, at: NOW })
    // Solo esa: otro arranque cualquiera sigue sin reabrirla.
    expect(readPlace('real', ROUTES, NOW + 5000)).toEqual({ tab: 'hoy', path: null, at: NOW })
    expect(readPlace('real', ROUTES, NOW + 5000, undefined, to.backup)?.path).toBeNull()
  })

  // Revisión de la 2.2.0: Sus palabras abierta desde «+» volvía con la hoja de una nueva abierta (un formulario).
  it('una pantalla que se abrió con su hoja de apuntar vuelve sin la hoja', () => {
    savePlace('real', { tab: 'recuerdos', path: to.words({ nueva: true }) }, NOW)
    expect(readPlace('real', ROUTES, NOW)).toEqual({ tab: 'recuerdos', path: to.words(), at: NOW })
  })

  it('una ruta que ya no tiene pantalla se queda en la pestaña', () => {
    localStorage.setItem('cuaderno.location.real', JSON.stringify({ tab: 'diario', path: '/salud', at: NOW }))
    expect(readPlace('real', ROUTES, NOW)).toEqual({ tab: 'diario', path: null, at: NOW })
  })

  it('una clave por cuaderno', () => {
    savePlace('real', { tab: 'diario', path: null }, NOW)
    savePlace('prueba', { tab: 'recuerdos', path: to.months }, NOW)
    expect(readPlace('real', ROUTES, NOW)?.tab).toBe('diario')
    expect(readPlace('prueba', ROUTES, NOW)?.path).toBe(to.months)
  })

  it('lo que no se entiende es nada, sin romper', () => {
    localStorage.setItem('cuaderno.location.real', '{roto')
    expect(readPlace('real', ROUTES, NOW)).toBeNull()
    localStorage.setItem('cuaderno.location.real', JSON.stringify({ tab: 'salud', path: null, at: NOW }))
    expect(readPlace('real', ROUTES, NOW)).toBeNull()
  })

  it('cada ruta que se restaura tiene pantalla', () => {
    for (const p of RESUMABLE) expect(ROUTES.some((r) => r.path === p), p).toBe(true)
  })
})

describe('Al arrancar', () => {
  const store = { get: async () => null }

  it('una pestaña escrita en el hash manda sobre la guardada', async () => {
    savePlace('real', { tab: 'recuerdos', path: to.month(3) })
    expect(await launchPlace('real', ROUTES, store, '#/diario')).toMatchObject({ tab: 'diario', path: null })
    resetLaunchPlace()
    savePlace('real', { tab: 'recuerdos', path: to.month(3) })
    expect(await launchPlace('real', ROUTES, store, '#/recuerdos/mes/3')).toMatchObject({ tab: 'recuerdos', path: to.month(3) })
  })

  it('solo una vez por arranque', async () => {
    savePlace('real', { tab: 'recuerdos', path: null })
    expect(await launchPlace('real', ROUTES, store, '')).not.toBeNull()
    expect(await launchPlace('real', ROUTES, store, '')).toBeNull()
  })

  it('un registro que no está o es una lápida: la pestaña sola', async () => {
    savePlace('real', { tab: 'diario', path: to.entry('a') })
    expect(await launchPlace('real', ROUTES, store, '')).toMatchObject({ tab: 'diario', path: null })
    resetLaunchPlace()
    savePlace('real', { tab: 'diario', path: to.entry('a') })
    const tomb = { get: async () => ({ id: 'a', deletedAt: '2026-11-20T09:00:00.000Z' }) }
    expect(await launchPlace('real', ROUTES, tomb as never, '')).toMatchObject({ path: null })
    resetLaunchPlace()
    savePlace('real', { tab: 'diario', path: to.entry('a') })
    const alive = { get: async () => ({ id: 'a', deletedAt: null }) }
    expect(await launchPlace('real', ROUTES, alive as never, '')).toMatchObject({ path: to.entry('a') })
  })
})
