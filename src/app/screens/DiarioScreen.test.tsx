// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DiarioScreen } from './DiarioScreen'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'

/** Un sueño de una hora, a las 13:00 del día dado. */
const siesta = (day: string) => {
  const start = new Date(`${day}T13:00:00`)
  return { start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), kind: 'siesta' as const }
}

const chip = (name: string) => within(screen.getByRole('group', { name: 'Filtrar' })).getByRole('button', { name })

describe('El Diario es el pasado', { timeout: 30_000 }, () => {
  it('las seis citas futuras se recogen en una línea, que solo sale con «Todo» o «Salud»', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const titles = ['Revisión 4 meses', 'Cita 2', 'Cita 3', 'Cita 4', 'Cita 5', 'Cita 6']
    for (const [i, title] of titles.entries()) await store.create({ type: 'health', childId: ctx.child.id, date: addDays(today(), 7 + i * 30), time: null, data: { kind: 'revision', title, files: [] } })
    await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: '', files: [] } })
    const r = renderScreen(<DiarioScreen />, ctx)

    const line = await screen.findByRole('button', { name: /6 citas previstas/ })
    expect(line).toHaveTextContent('La primera, el 10 ene · Revisión 4 meses')
    for (const t of titles.slice(1)) expect(screen.queryByText(t)).toBeNull()
    expect(screen.getByText('En el parque')).toBeInTheDocument()

    // 003 P2: cada filtro lleva su color en el cristal (.cat-*), sin el punto al lado.
    expect(chip('Crecimiento')).toHaveClass('chip', 'cat-growth')
    expect(chip('Crecimiento').querySelector('.chip__dot')).toBeNull()

    fireEvent.click(chip('Crecimiento'))
    expect(screen.queryByRole('button', { name: /citas previstas/ })).toBeNull()
    fireEvent.click(chip('Salud'))
    expect(screen.getByRole('button', { name: /6 citas previstas/ })).toBeInTheDocument()

    // La fecha no se parte de su mes al cortarse la línea.
    expect(screen.getByRole('button', { name: /6 citas previstas/ }).textContent).toContain('10 ene')
    // Abre el calendario en el día de la primera, no en el mes de hoy.
    fireEvent.click(screen.getByRole('button', { name: /6 citas previstas/ }))
    expect(r.nav()).toBe('#/calendario?dia=2027-01-10')
  })

  it('una sola cita, en singular', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: '2027-02-26', time: null, data: { kind: 'revision', title: 'Revisión 4 meses', files: [] } })
    renderScreen(<DiarioScreen />, ctx)
    const line = await screen.findByRole('button', { name: /1 cita prevista/ })
    expect(line).toHaveTextContent('El 26 feb · Revisión 4 meses')
    // Con «Salud» y nada pasado, la cita va antes que el vacío, no debajo de «Apuntar algo».
    fireEvent.click(chip('Salud'))
    const empty = await screen.findByText(/Nada en salud todavía/)
    expect(screen.getByRole('button', { name: /1 cita prevista/ }).compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('«Sin el sueño» quita el sueño del día y se recuerda al volver', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const yesterday = addDays(today(), -1)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: yesterday, time: '13:00', data: siesta(yesterday) })
    const first = renderScreen(<DiarioScreen />, ctx)

    expect(await screen.findByRole('button', { name: /^Sueño: 1 h en total/ })).toBeInTheDocument()
    expect(chip('Sin el sueño')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: 'Verlo con el sueño' })).toBeNull()
    fireEvent.click(chip('Sin el sueño'))
    expect(chip('Sin el sueño')).toHaveAttribute('aria-pressed', 'true')
    // El nacimiento sigue (es un recuerdo); el sueño se va.
    await screen.findByText(/^Nace/)
    expect(screen.queryByRole('button', { name: /^Sueño: / })).toBeNull()

    first.unmount()
    const list = vi.spyOn(ctx.services.store, 'list')
    renderScreen(<DiarioScreen />, ctx)
    expect(await screen.findByText(/^Nace/)).toBeInTheDocument()
    expect(chip('Sin el sueño')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /^Sueño: / })).toBeNull()
    // Ni se consulta: ninguna lista pide el sueño.
    expect(list.mock.calls.filter(([q]) => q?.types?.includes('sleep'))).toEqual([])
    // Y se dice arriba, aunque el chip quede fuera de la vista: con un toque vuelve.
    fireEvent.click(screen.getByRole('button', { name: 'Verlo con el sueño' }))
    expect(await screen.findByRole('button', { name: /^Sueño: / })).toBeInTheDocument()
    expect(chip('Sin el sueño')).toHaveAttribute('aria-pressed', 'false')
  })

  it('el filtro elegido también se recuerda', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const first = renderScreen(<DiarioScreen />, ctx)
    await screen.findByText(/^Nace/)
    fireEvent.click(chip('Salud'))
    first.unmount()
    renderScreen(<DiarioScreen />, ctx)
    await screen.findByText(/Nada en salud todavía/)
    expect(chip('Salud')).toHaveAttribute('aria-pressed', 'true')
  })

  it('con «Sin el sueño» y el filtro «Sueño», explica por qué no hay nada', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const yesterday = addDays(today(), -1)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: yesterday, time: '13:00', data: siesta(yesterday) })
    renderScreen(<DiarioScreen />, ctx)
    await screen.findByRole('button', { name: /^Sueño: / })
    fireEvent.click(chip('Sin el sueño'))
    fireEvent.click(chip('Sueño'))
    expect(await screen.findByText('Estáis viendo el Diario sin el sueño')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Verlo con el sueño' }))
    expect(await screen.findByRole('button', { name: /^Sueño: / })).toBeInTheDocument()
    expect(chip('Sin el sueño')).toHaveAttribute('aria-pressed', 'false')
  })

  it('si no se puede leer, lo dice en lugar de quedarse en blanco', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    vi.spyOn(ctx.services.store, 'list').mockRejectedValue(new Error('roto'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderScreen(<DiarioScreen />, ctx)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No se ha podido leer el diario')
    // 003 P3 (fila 7 del inventario): en cristal, como el de Hoy, no como texto suelto; y sin esqueletos detrás.
    expect(alert).toHaveClass('glass')
    expect(document.querySelector('.diario__skeletons')).toBeNull()
    expect(screen.queryByText('El diario empieza aquí')).toBeNull()
  })

  // 003 P3 (fila 4 del inventario): entre «1 cita prevista» y el primer mes quedaba un hueco mayor que el de los filtros
  // a la cita (el margen de la línea, el del mes y el relleno de su cabecera). Tras la cita, el mes va sin margen.
  it('entre la cita y el primer mes, sin margen de más', () => {
    const css = readFileSync(join(__dirname, '../timeline/timeline.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.match(/(?:^|\})\s*\.diario-future\s*\{([^}]*)\}/)?.[1]).toMatch(/margin:\s*var\(--s-4\) 0 0;/)
    expect(css).toMatch(/\.diario-future ~ \.tl-month:first-of-type\s*\{[^}]*margin-top:\s*0/)
  })

  // 003 P3 (fila 7 del inventario): mientras carga, la forma de lo que viene (como Hoy), quieta y sin texto de espera.
  it('al cargar, esqueletos en cristal; cuando llega, se van', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: '', files: [] } })
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const list = ctx.services.store.list.bind(ctx.services.store)
    vi.spyOn(ctx.services.store, 'list').mockImplementation(async (...a) => {
      await gate
      return list(...a)
    })
    renderScreen(<DiarioScreen />, ctx)
    const skeletons = document.querySelector('.diario__skeletons')
    expect(skeletons).not.toBeNull()
    expect(skeletons).toHaveAttribute('aria-hidden', 'true')
    expect(skeletons!.querySelector('.glass .skeleton')).not.toBeNull()
    release()
    await screen.findByText('En el parque')
    expect(document.querySelector('.diario__skeletons')).toBeNull()
  })

  it('ir a un mes de hace un año: cuenta en SQL lo que falta, lo carga y baja hasta él', async () => {
    vi.setSystemTime(new Date('2028-01-20T10:00:00'))
    // En jsdom no hay IntersectionObserver (la carga al acercarse al final) ni scrollIntoView.
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
    const scrolled: Element[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this)
    }
    try {
      const ctx = await testServices({ ageDays: 460 })
      const { store } = ctx.services
      // Una nota al día durante 160 días: más de lo que carga la primera página.
      for (let i = 1; i <= 160; i++) await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -i), time: null, data: { title: `Día ${i}`, text: '', files: [] } })
      await store.create({ type: 'note', childId: ctx.child.id, date: '2027-02-14', time: null, data: { title: 'San Valentín', text: '', files: [] } })
      const count = vi.spyOn(store, 'count')
      renderScreen(<DiarioScreen />, ctx)
      await screen.findByText('Día 1')
      expect(screen.queryByRole('region', { name: 'febrero de 2027' })).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Ir a un mes' }))
      const sheet = await screen.findByRole('dialog')
      // Agrupados por año, del nacimiento a hoy.
      expect(within(sheet).getByRole('group', { name: '2027' })).toBeInTheDocument()
      expect(within(sheet).getByRole('button', { name: 'octubre de 2026' })).toBeInTheDocument()
      expect(within(sheet).queryByRole('button', { name: 'septiembre de 2026' })).toBeNull()
      expect(within(sheet).queryByRole('button', { name: 'febrero de 2028' })).toBeNull()
      fireEvent.click(within(sheet).getByRole('button', { name: 'febrero de 2027' }))

      const month = await screen.findByRole('region', { name: 'febrero de 2027' })
      expect(within(month).getByText('San Valentín')).toBeInTheDocument()
      await vi.waitFor(() => expect(scrolled).toContain(month))
      // El foco va al mes (con lector de pantalla o teclado, se sigue leyendo desde ahí), no vuelve a la cabecera.
      await vi.waitFor(() => expect(document.activeElement).toBe(within(month).getByRole('heading', { level: 2 })))
      expect(count).toHaveBeenCalledTimes(1)
      expect(count.mock.calls[0][0]).toMatchObject({ childId: ctx.child.id, topLevel: true, from: '2027-02-01', to: today() })
      expect(count.mock.calls[0][0]?.types).not.toContain('sleep')
    } finally {
      vi.unstubAllGlobals()
      delete (Element.prototype as Partial<Element>).scrollIntoView
    }
  })

  it('con un filtro, sigue leyendo hacia atrás hasta encontrar; sin filtro, solo la primera página', async () => {
    vi.setSystemTime(new Date('2028-01-20T10:00:00'))
    // Como el de verdad: avisa al empezar a mirar y después solo cuando cambia. A la vista, si hay pocas filas encima.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        last: boolean | null = null
        watch: MutationObserver
        constructor(cb: (es: { isIntersecting: boolean }[]) => void) {
          const check = () => {
            const isIntersecting = document.querySelectorAll('.tl-item').length < 20
            if (isIntersecting === this.last) return
            this.last = isIntersecting
            cb([{ isIntersecting }])
          }
          this.watch = new MutationObserver(check)
        }
        observe() {
          this.watch.observe(document.body, { childList: true, subtree: true })
          queueMicrotask(() => document.body.append(document.createElement('i')))
        }
        disconnect() {
          this.watch.disconnect()
        }
      },
    )
    try {
      const ctx = await testServices({ ageDays: 460 })
      const { store } = ctx.services
      // Tres páginas y media de momentos, y los papeles, antes que todos ellos.
      for (let i = 1; i <= 520; i++) await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -Math.ceil(i / 2)), time: null, data: { title: `Momento ${i}`, text: '', files: [] } })
      await store.create({ type: 'document', childId: ctx.child.id, date: addDays(today(), -400), time: null, data: { title: 'Libro de familia', category: 'identidad', files: [] } } as never)
      const list = vi.spyOn(store, 'list')
      const limits = () => list.mock.calls.flatMap(([q]) => q?.limit ?? [])
      renderScreen(<DiarioScreen />, ctx)
      await screen.findByText('Momento 1')
      await act(() => new Promise<void>((r) => setTimeout(r, 200)))
      expect(limits()).toEqual([151])

      fireEvent.click(chip('Papeles'))
      // Mientras busca, no dice que no hay nada.
      expect(screen.queryByText(/Nada en papeles todavía/)).toBeNull()
      expect(await screen.findByText('Libro de familia', {}, { timeout: 8000 })).toBeInTheDocument()

      // Con todo leído y sin nada de ese tipo, lo dice.
      fireEvent.click(chip('Crecimiento'))
      expect(await screen.findByText(/Nada en crecimiento todavía/)).toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('«Ir a un mes» marca el mes de ahora y, si el elegido está vacío, dice adónde lleva', async () => {
    vi.setSystemTime(new Date('2028-01-20T10:00:00'))
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
    Element.prototype.scrollIntoView = () => undefined
    try {
      const ctx = await testServices({ ageDays: 460 })
      const { store } = ctx.services
      await store.create({ type: 'note', childId: ctx.child.id, date: '2028-01-10', time: null, data: { title: 'Nieve', text: '', files: [] } })
      await store.create({ type: 'note', childId: ctx.child.id, date: '2027-02-14', time: null, data: { title: 'San Valentín', text: '', files: [] } })
      renderScreen(<DiarioScreen />, ctx)
      await screen.findByText('Nieve')

      fireEvent.click(screen.getByRole('button', { name: 'Ir a un mes' }))
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getByRole('button', { name: 'enero de 2028' })).toHaveAttribute('aria-current', 'date')
      expect(within(sheet).getByRole('button', { name: 'marzo de 2027' })).not.toHaveAttribute('aria-current')

      fireEvent.click(within(sheet).getByRole('button', { name: 'marzo de 2027' }))
      expect(await screen.findByRole('status')).toHaveTextContent('En marzo de 2027 no hay nada que enseñar: este es febrero de 2027')
    } finally {
      vi.unstubAllGlobals()
      delete (Element.prototype as Partial<Element>).scrollIntoView
    }
  })
})
