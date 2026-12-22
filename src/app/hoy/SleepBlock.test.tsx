// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { useEffect, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { today } from '../../domain/dates'
import type { Entry } from '../../domain/types'
import { renderScreen, testServices } from '../../test/render'
import { Scene } from '../../ui/scene/Scene'
import { DEFAULT_SCENE_COLORS } from '../../ui/scene/sceneColors'
import { SleepBlock } from './SleepBlock'
import { DEFAULT_PREFS, writePrefs } from '../sleep/reminders'

const tokens = readFileSync('src/ui/tokens.css', 'utf8')

type Sleep = Entry<'sleep'>
const sleeping = (childId: string): Sleep => {
  const start = new Date()
  start.setMinutes(start.getMinutes() - 20)
  return { id: 's1', type: 'sleep', childId, date: today(), time: '14:00', data: { start: start.toISOString(), end: null, kind: 'siesta', wakes: [] } } as unknown as Sleep
}

/** Hoy en pequeño: la escena, el bloque y otro bloque de al lado, con el sueño que dice quien prueba. */
function Day({ childId, asleep }: { childId: string; asleep: boolean }) {
  return (
    <div data-testid="day">
      <Scene kind="photo" colors={DEFAULT_SCENE_COLORS} />
      <p data-testid="rest" className="group" data-x="1">
        Lo próximo
      </p>
      <SleepBlock sessions={asleep ? [sleeping(childId)] : []} day={today()} ageDays={69} />
    </div>
  )
}

const stars = () => document.querySelectorAll('.sleep-day__star')

describe('SleepBlock (la noche dentro del sueño, encargo 001)', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
  })

  it('dormida lleva data-asleep y ocho estrellas, cada una con su turno', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Day childId={ctx.child.id} asleep />, ctx)
    const block = await screen.findByLabelText('Sueño de hoy')
    expect(block).toHaveAttribute('data-night')
    expect(block).toHaveAttribute('data-asleep')
    expect(stars()).toHaveLength(8)
    expect([...stars()].map((s) => (s as HTMLElement).style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5', '6', '7'])
    expect(block.querySelector('.sleep-day__glow')).not.toBeNull()
  })

  it('despierta sigue siendo de noche pero sin estrellas ni resplandor', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Day childId={ctx.child.id} asleep={false} />, ctx)
    const block = await screen.findByLabelText('Sueño de hoy')
    expect(block).toHaveAttribute('data-night')
    expect(block).not.toHaveAttribute('data-asleep')
    expect(stars()).toHaveLength(0)
    expect(block.querySelector('.sleep-day__glow')).toBeNull()
  })

  it('dormirse no cambia la escena ni el resto de Hoy: mismos atributos antes y después', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const ctl = { set: (_v: boolean) => {} }
    function Harness() {
      const [asleep, setAsleep] = useState(false)
      useEffect(() => {
        ctl.set = setAsleep
      }, [])
      return <Day childId={ctx.child.id} asleep={asleep} />
    }
    renderScreen(<Harness />, ctx)
    await screen.findByLabelText('Sueño de hoy')
    const outside = () => {
      const scene = document.querySelector('.scene')!
      return [scene.outerHTML, screen.getByTestId('rest').outerHTML, document.documentElement.outerHTML.match(/<html[^>]*>/)![0]]
    }
    const before = outside()
    await act(async () => ctl.set(true))
    expect(stars()).toHaveLength(8)
    expect(outside()).toEqual(before)
    // Ni la escena ni nada fuera del bloque está dentro de una noche.
    expect(document.querySelector('.scene')!.closest('[data-night]')).toBeNull()
    expect(screen.getByTestId('rest').closest('[data-night]')).toBeNull()
    expect(document.querySelectorAll('[data-night]')).toHaveLength(1)
  })

  it('con menos animaciones las estrellas salen sin escalonar (el turno vale 0 ms)', () => {
    // El escalón (--star-step) y la duración del resplandor y del amanecer son 0 con «menos animaciones», del
    // sistema y del ajuste.
    const reducedBlocks = tokens.match(/(?:@media \(prefers-reduced-motion: reduce\) \{\s*:root|:root\[data-motion='reduced'\]) \{[^}]*\}/g)!
    expect(reducedBlocks).toHaveLength(2)
    for (const b of reducedBlocks) {
      expect(b).toMatch(/--star-step: 0ms/)
      expect(b).toMatch(/--dur-glow: 0ms/)
      expect(b).toMatch(/--dur-dawn: 0ms/)
    }
    expect(tokens).toMatch(/--star-step: 90ms/)
    const css = readFileSync('src/app/hoy/hoy.css', 'utf8')
    expect(css).toMatch(/\.sleep-day__star \{[^}]*calc\(var\(--i\) \* var\(--star-step\)\)/)
  })

  it('si se duerme en claro y el sistema pasa a oscuro, la noche del bloque sigue encendida', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Day childId={ctx.child.id} asleep />, ctx)
    const block = await screen.findByLabelText('Sueño de hoy')
    await act(async () => document.documentElement.setAttribute('data-theme', 'dark'))
    expect(block).toHaveAttribute('data-night')
    expect(block).toHaveAttribute('data-asleep')
    expect(stars()).toHaveLength(8)
    // Su noche no depende del tema: ninguna regla de la noche cuelga de data-theme.
    expect(tokens.match(/\[data-night\][^{]*\{/g)!.join('')).not.toMatch(/data-theme/)
  })

  it('al despertar amanece una vez en el bloque y deja de pintar las estrellas', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const ctx = await testServices({ ageDays: 69 })
    const ctl = { set: (_v: boolean) => {} }
    function Harness() {
      const [asleep, setAsleep] = useState(true)
      useEffect(() => {
        ctl.set = setAsleep
      }, [])
      return <Day childId={ctx.child.id} asleep={asleep} />
    }
    renderScreen(<Harness />, ctx)
    await screen.findByLabelText('Sueño de hoy')
    expect(document.querySelector('.sleep-day__dawn')).toBeNull()
    await act(async () => ctl.set(false))
    expect(document.querySelector('.sleep-day__dawn')).not.toBeNull()
    expect(stars()).toHaveLength(0)
    vi.useRealTimers()
  })
})

describe('el aviso de cronómetro olvidado (013)', () => {
  const forgottenNap = (childId: string): Sleep => {
    const start = new Date(Date.now() - 5 * 3600_000)
    return { id: 'f1', type: 'sleep', childId, date: today(), time: '09:00', data: { start: start.toISOString(), end: null, kind: 'siesta', wakes: [] } } as unknown as Sleep
  }

  it('sale con el ajuste encendido (por defecto): una pregunta, cuánto lleva y los dos botones', async () => {
    const ctx = await testServices()
    renderScreen(<SleepBlock sessions={[forgottenNap(ctx.child.id)]} day={today()} ageDays={69} />, ctx)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('¿Se os olvidó parar el cronómetro?')
    expect(alert.querySelector('.sleep-day__forgot-text')?.textContent).toBe('Lleva 5 h en marcha')
    expect(alert.querySelectorAll('button')).toHaveLength(2)
    // Un solo destacado: con el aviso a la vista no está «Se ha despertado»; «Sigue durmiendo» lo devuelve.
    const region = screen.getByRole('region', { name: 'Sueño de hoy' })
    expect(region.querySelector('.sleep-day__actions')).toBeNull()
    act(() => screen.getByRole('button', { name: 'Sigue durmiendo' }).click())
    await waitFor(() => expect(region.querySelector('.sleep-day__actions')).not.toBeNull(), { timeout: 5000 })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('con «Cronómetro olvidado» apagado no sale, y al cambiar el ajuste Hoy se entera sin reabrir', async () => {
    const ctx = await testServices()
    await writePrefs(ctx.services.store, ctx.child.id, { ...DEFAULT_PREFS, forgotten: false })
    renderScreen(<SleepBlock sessions={[forgottenNap(ctx.child.id)]} day={today()} ageDays={69} />, ctx)
    await screen.findByRole('region', { name: 'Sueño de hoy' })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(screen.queryByRole('alert')).toBeNull()
    await act(async () => {
      await writePrefs(ctx.services.store, ctx.child.id, { ...DEFAULT_PREFS, forgotten: true })
    })
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('¿Se os olvidó parar el cronómetro?')
    await act(async () => {
      await writePrefs(ctx.services.store, ctx.child.id, { ...DEFAULT_PREFS, forgotten: false })
    })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull(), { timeout: 5000 })
  })
})

it('con una sola siesta, el arco pequeño lo dice en singular', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-03-20T12:00:00'))
  const ctx = await testServices({ ageDays: 69 })
  const nap = { id: 's2', type: 'sleep', childId: ctx.child.id, date: '2027-03-20', time: '10:00', data: { start: new Date('2027-03-20T10:00').toISOString(), end: new Date('2027-03-20T11:00').toISOString(), kind: 'siesta', wakes: [] } } as unknown as Sleep
  renderScreen(<SleepBlock sessions={[nap]} day="2027-03-20" ageDays={69} />, ctx)
  expect(await screen.findByRole('img', { name: /^Hoy, 1 siesta apuntada(?!s)/ })).toBeInTheDocument()
  vi.useRealTimers()
})
