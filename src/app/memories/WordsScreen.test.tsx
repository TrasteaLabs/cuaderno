// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { WordsScreen } from './WordsScreen'
import { DevelopmentScreen } from './DevelopmentScreen'
import { VoiceScreen } from './collections'
import { CaptureSheet } from '../capture/CaptureSheet'
import { EntryScreen } from '../screens/EntryScreen'
import { TimelineItemView } from '../timeline/TimelineItemView'
import { buildTimeline } from '../timeline/buildTimeline'
import { formatCompactDate, today } from '../../domain/dates'
import { monthLabel, monthOf } from '../../domain/memories'
import type { WordData } from '../../domain/types'

const NOW = new Date('2027-05-20T10:00:00')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

type Ctx = Awaited<ReturnType<typeof testServices>>
const idle = () => act(() => new Promise<void>((r) => setTimeout(r, 50)))
const words = (ctx: Ctx) => ctx.services.store.list<'word'>({ types: ['word'] })
const addWord = (ctx: Ctx, date: string, data: WordData) => ctx.services.store.create({ type: 'word', childId: ctx.child.id, date, data })

/** Lo que compararía o valoraría (punto de revisión 6 del plan). */
const BANNED = /suelen|normal|media|debería|a su edad|todavía|pocas|muchas|pronto|tarde/i

/** Doce palabras, de marzo a mayo de 2027; la última, «agua» («aba»). */
const TWELVE: [string, WordData][] = [
  ['2027-03-02', { word: 'mamá' }],
  ['2027-03-02', { word: 'papá' }],
  ['2027-03-10', { word: 'tete', means: 'chupete' }],
  ['2027-03-21', { word: 'no' }],
  ['2027-04-01', { word: 'pan' }],
  ['2027-04-01', { word: 'guau', means: 'perro', context: 'Al ver a Lola' }],
  ['2027-04-08', { word: 'adiós' }],
  ['2027-04-15', { word: 'más' }],
  ['2027-04-22', { word: 'nene' }],
  ['2027-05-01', { word: 'tata', means: 'la abuela' }],
  ['2027-05-09', { word: 'pelota' }],
  ['2027-05-14', { word: 'aba', means: 'agua' }],
]

async function openList(ctx: Ctx) {
  const r = renderScreen(<WordsScreen />, ctx)
  await screen.findByRole('heading', { level: 1, name: 'Sus palabras' })
  await idle()
  return r
}

async function addVoice(ctx: Ctx, id: string, date: string) {
  await ctx.services.store.addFile({ id, mime: 'audio/webm', name: `${id}.webm`, ext: 'webm', size: 10, width: null, height: null, hasThumb: false, takenAt: null })
  return ctx.services.store.create({ type: 'note', childId: ctx.child.id, date, data: { title: 'Balbuceos', files: [id] } })
}

describe('Sus palabras', () => {
  it('la hoja guarda una palabra, lo que quiere decir y el día', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await openList(ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: ' aba ' } })
    fireEvent.change(within(sheet).getByLabelText('Qué quiere decir (opcional)'), { target: { value: 'agua' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(1))
    const [w] = await words(ctx)
    expect(w).toMatchObject({ childId: ctx.child.id, date: today(), data: { word: 'aba', means: 'agua' } })
    expect(await screen.findByRole('button', { name: /^agua/ })).toBeInTheDocument()
  })

  it('la lista dice cuántas van y empieza por la última, por meses', async () => {
    const ctx = await testServices({ ageDays: 460 })
    for (const [d, data] of TWELVE) await addWord(ctx, d, data)
    const r = await openList(ctx)
    expect(await screen.findByText('12 palabras')).toBeInTheDocument()
    const rows = r.container.querySelectorAll('.words-list .row__title')
    expect(rows[0].textContent).toBe('agua')
    expect(rows[0].closest('.row')!.querySelector('.row__sub')!.textContent).toBe('14 may · «aba»')
    // Sin flecha: abren su hoja, no otra pantalla.
    expect(r.container.querySelector('.words-list .row__chevron')).toBeNull()
    const months = [...r.container.querySelectorAll('.words-month .section__kicker')].map((h) => h.textContent)
    expect(months).toEqual([...new Set(TWELVE.map(([d]) => monthLabel(monthOf(ctx.child.data.birthDate, d))).reverse())])
  })

  it('si la palabra ya está, lo dice y no la apunta dos veces', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-03-14', { word: 'aba', means: 'agua' })
    await openList(ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: 'Aba' } })
    expect(within(sheet).getByText(/^«aba» ya está, del 14.mar$/)).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Guardar' })).toBeDisabled()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Abrir la de entonces' }))
    const again = await screen.findByRole('dialog', { name: 'agua' })
    expect(within(again).getByLabelText('La palabra, como la dice')).toHaveValue('aba')
    await waitFor(() => expect(document.activeElement).toBe(within(again).getByLabelText('La palabra, como la dice')))
    expect(await words(ctx)).toHaveLength(1)
  })

  it('si lo que se escribe ya está como lo que quiere decir otra, lo dice sin impedir guardarla', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-03-14', { word: 'aba', means: 'agua' })
    await openList(ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: 'agua' } })
    expect(within(sheet).getByRole('status').textContent).toMatch(/^«agua» ya está como «aba», del 14.mar$/)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(2))
  })

  it('una palabra se corrige en su hoja sin perder un campo de una versión más nueva, y se quita con «Deshacer»', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await ctx.services.store.create({ type: 'word', childId: ctx.child.id, date: '2027-05-02', data: { word: 'aba', futuro: 'sí' } as never })
    await openList(ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^aba/ }))
    const sheet = await screen.findByRole('dialog', { name: 'aba' })
    fireEvent.change(within(sheet).getByLabelText('Qué quiere decir (opcional)'), { target: { value: 'agua' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect((await words(ctx))[0].data.means).toBe('agua'))
    expect((await words(ctx))[0].data).toMatchObject({ word: 'aba', futuro: 'sí' })

    fireEvent.click(await screen.findByRole('button', { name: /^agua/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'agua' })).getByRole('button', { name: 'Quitar' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(0))
    const all = await ctx.services.store.list<'word'>({ types: ['word'], includeDeleted: true })
    expect(all[0].deletedAt).not.toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(1))
  })

  // Revisión de la 2.2.0 (code review): al cerrar, la hoja guardaba lo escrito y, al abrir otra, «Guardar» pisaba esa.
  it('cada vez que se abre, la hoja trae lo suyo: lo escrito y cerrado sin guardar no pisa otra palabra', async () => {
    const ctx = await testServices({ ageDays: 460 })
    const pan = await addWord(ctx, '2027-04-01', { word: 'pan' })
    await openList(ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    let sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: 'perro' } })
    fireEvent.click(within(sheet).getByRole('button', { name: /Cerrar/ }))
    await idle()
    fireEvent.click(await screen.findByRole('button', { name: /^pan/ }))
    sheet = await screen.findByRole('dialog', { name: 'pan' })
    expect(within(sheet).getByLabelText('La palabra, como la dice')).toHaveValue('pan')
    fireEvent.click(within(sheet).getByRole('button', { name: /Cerrar/ }))
    await idle()
    expect((await ctx.services.store.get<'word'>(pan.id))!.data.word).toBe('pan')
  })

  it('tras apuntar una, «Apuntar» abre la hoja vacía', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await openList(ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    let sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: 'agua' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(1))
    await idle()
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    expect(within(sheet).getByLabelText('La palabra, como la dice')).toHaveValue('')
  })

  // Revisión de la 2.2.0 (datos y code review): apuntada en los dos móviles, ni se podía corregir ni quitar del todo.
  it('una palabra apuntada dos veces se corrige, y «Quitar» quita las dos copias (y «Deshacer» las devuelve)', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-05-02', { word: 'aba', means: 'agua' })
    await addWord(ctx, '2027-05-03', { word: 'aba', means: 'agua' })
    await openList(ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^agua/ }))
    let sheet = await screen.findByRole('dialog', { name: 'agua' })
    fireEvent.change(within(sheet).getByLabelText('Qué quiere decir (opcional)'), { target: { value: 'el agua' } })
    const save = within(sheet).getByRole('button', { name: 'Guardar' })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    await waitFor(async () => expect((await words(ctx)).some((w) => w.data.means === 'el agua')).toBe(true))
    await idle()
    fireEvent.click(await screen.findByRole('button', { name: /^el agua/ }))
    sheet = await screen.findByRole('dialog', { name: 'el agua' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Quitar' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(0))
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }))
    await waitFor(async () => expect(await words(ctx)).toHaveLength(2))
  })

  // Revisión de la 2.2.0: la fila de varias palabras del Diario abría la lista por arriba.
  it('con un día (desde la fila del Diario), la lista se abre en su mes', async () => {
    const ctx = await testServices({ ageDays: 460 })
    for (const [d, data] of TWELVE) await addWord(ctx, d, data)
    renderScreen(<WordsScreen />, ctx, { params: { dia: '2027-04-01' } })
    const head = await screen.findByRole('heading', { level: 2, name: monthLabel(monthOf(ctx.child.data.birthDate, '2027-04-01')) })
    await waitFor(() => expect(document.activeElement).toBe(head))
  })

  it('sin comparar: el texto propio de la pantalla es una lista cerrada y la única cifra es la cuenta', async () => {
    const ctx = await testServices({ ageDays: 460 })
    for (const [d, data] of TWELVE) await addWord(ctx, d, data)
    const r = await openList(ctx)
    await screen.findByText('12 palabras')
    const birth = ctx.child.data.birthDate
    // Lo de ella: sus palabras, cómo las dice, sus días y sus meses.
    const hers = new Set(TWELVE.flatMap(([d, w]) => [w.word, `«${w.word}»`, w.means ?? '', formatCompactDate(d).replace(/ /g, ' '), monthLabel(monthOf(birth, d))]).filter(Boolean))
    const OWN = ['Sus palabras', 'Apuntar', '12 palabras']
    const walker = document.createTreeWalker(r.container, NodeFilter.SHOW_TEXT)
    const own: string[] = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const piece of (node.textContent ?? '').split(' · ').map((s) => s.trim()).filter(Boolean)) if (!hers.has(piece)) own.push(piece)
    }
    expect([...new Set(own)].sort()).toEqual([...OWN].sort())
    expect(own.filter((s) => /\d/.test(s))).toEqual(['12 palabras'])
    expect(r.container.textContent).not.toMatch(BANNED)
    // Ni en la hoja abierta.
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    expect((await screen.findByRole('dialog', { name: 'Una palabra nueva' })).textContent).not.toMatch(BANNED)
  })

  it('vacía, invita a apuntar la primera, sin cifras', async () => {
    const ctx = await testServices({ ageDays: 300 })
    const r = await openList(ctx)
    expect(screen.getByText('Cuando diga una, apuntadla aquí.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar la primera' }))
    expect(await screen.findByRole('dialog', { name: 'Una palabra nueva' })).toBeInTheDocument()
    expect(r.container.textContent).not.toMatch(/\d/)
    expect(r.container.textContent).not.toMatch(BANNED)
  })

  it('si no se puede guardar, lo dice y deja la hoja abierta con lo escrito', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await openList(ctx)
    vi.spyOn(ctx.services.store, 'create').mockRejectedValue(new Error('roto'))
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Una palabra nueva' })
    fireEvent.change(within(sheet).getByLabelText('La palabra, como la dice'), { target: { value: 'aba' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('No se ha podido guardar. Probad otra vez.')).toBeInTheDocument()
    expect(within(sheet).getByLabelText('La palabra, como la dice')).toHaveValue('aba')
  })

  it('si no se pueden leer, lo dice', async () => {
    const ctx = await testServices({ ageDays: 460 })
    vi.spyOn(ctx.services.store, 'list').mockRejectedValue(new Error('roto'))
    renderScreen(<WordsScreen />, ctx)
    expect(await screen.findByText('No se han podido leer sus palabras.')).toBeInTheDocument()
  })

  it('junto a cada mes, su voz de ese mes: una grabación abre la suya; varias, Su voz', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-05-14', { word: 'aba' })
    await addWord(ctx, '2027-03-02', { word: 'mamá' })
    const one = await addVoice(ctx, 'f1', '2027-05-15')
    await addVoice(ctx, 'f2', '2027-03-03')
    await addVoice(ctx, 'f3', '2027-03-04')
    const r = await openList(ctx)
    const voices = await screen.findAllByRole('button', { name: /^Escuchar su voz,/ })
    expect(voices).toHaveLength(2)
    const birth = ctx.child.data.birthDate
    expect(voices[0]).toHaveAccessibleName(`Escuchar su voz, ${monthLabel(monthOf(birth, '2027-05-15'))}`)
    expect(voices[1]).toHaveAccessibleName(`Escuchar su voz, ${monthLabel(monthOf(birth, '2027-03-03'))}, en Su voz`)
    fireEvent.click(voices[0])
    expect(r.nav()).toBe(`#/registro/${one.id}`)
    fireEvent.click(voices[1])
    expect(r.nav()).toBe('#/recuerdos/voz')
  })

  it('la fila de Su desarrollo dice la última y su día, sin la cuenta (está junto a las referencias de su edad), y abre la lista', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-05-02', { word: 'pan' })
    await addWord(ctx, '2027-05-14', { word: 'aba', means: 'agua' })
    const r = renderScreen(<DevelopmentScreen />, ctx)
    const row = await screen.findByRole('button', { name: /^Sus palabras/ })
    await waitFor(() => expect(row.textContent).toContain('la última, «agua», el 14 may'))
    // Ni la cuenta: la única cifra es la del día.
    expect(row.textContent).not.toContain('palabras ·')
    expect(row.textContent!.replace('14 may', '')).not.toMatch(/\d/)
    fireEvent.click(row)
    expect(r.nav()).toBe('#/recuerdos/palabras')
  })

  it('a los 8 meses Su desarrollo no ofrece Sus palabras, salvo que ya haya alguna', async () => {
    const ctx = await testServices({ ageDays: 250 })
    renderScreen(<DevelopmentScreen />, ctx)
    await screen.findByText('Lo que ya hace')
    await idle()
    expect(screen.queryByRole('button', { name: /^Sus palabras/ })).toBeNull()
    await act(() => addWord(ctx, today(), { word: 'mamá' }))
    const row = await screen.findByRole('button', { name: /^Sus palabras/ })
    await waitFor(() => expect(row.textContent).toContain('«mamá», el 20 may'))
    expect(row.textContent).not.toContain('la última')
  })

  it('Su voz lleva arriba a Sus palabras', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-05-14', { word: 'pan' })
    const r = renderScreen(<VoiceScreen />, ctx)
    const row = await screen.findByRole('button', { name: /^Sus palabras/ })
    await waitFor(() => expect(row.textContent).toContain('1 palabra · «pan»'))
    fireEvent.click(row)
    expect(r.nav()).toBe('#/recuerdos/palabras')
  })

  // En «+» se llama «Palabra nueva» (revisión de la 2.2.0); la hoja, «Una palabra nueva».
  it('en «+», «Palabra nueva» abre la lista con la hoja abierta', async () => {
    const ctx = await testServices({ ageDays: 460 })
    const r = renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^Palabra nueva/ }))
    await waitFor(() => expect(r.nav()).toBe('#/recuerdos/palabras?nueva=1'))
    renderScreen(<WordsScreen />, ctx, { params: { nueva: '1' } })
    expect(await screen.findByRole('dialog', { name: 'Una palabra nueva' })).toBeInTheDocument()
  })

  it('en el Diario, las de un mismo día van en una fila, que abre la lista; una sola, la suya', async () => {
    const ctx = await testServices({ ageDays: 460 })
    await addWord(ctx, '2027-05-14', { word: 'aba', means: 'agua' })
    await addWord(ctx, '2027-05-14', { word: 'pan' })
    await addWord(ctx, '2027-05-14', { word: 'mamá' })
    const solo = await addWord(ctx, '2027-05-16', { word: 'más' })
    const all = await words(ctx)
    const items = buildTimeline(all, [], null, null).flatMap((m) => m.days.flatMap((d) => d.items))
    expect(items).toHaveLength(2)
    const r = renderScreen(
      <>
        {items.map((i) => (
          <TimelineItemView key={i.key} item={i} />
        ))}
      </>,
      ctx,
    )
    const group = screen.getByRole('button', { name: /^3 palabras nuevas/ })
    expect(group.textContent).toContain('3 palabras nuevas: agua, pan, mamá')
    fireEvent.click(group)
    expect(r.nav()).toBe('#/recuerdos/palabras?dia=2027-05-14')
    fireEvent.click(screen.getByRole('button', { name: /^Palabra nueva: más/ }))
    expect(r.nav()).toBe(`#/registro/${solo.id}`)
  })

  it('su hoja dice cuál y cómo la dice, y lleva a la lista', async () => {
    const ctx = await testServices({ ageDays: 460 })
    const w = await addWord(ctx, '2027-05-14', { word: 'aba', means: 'agua', context: 'Señalando el vaso' })
    const r = renderScreen(<EntryScreen />, ctx, { params: { id: w.id } })
    await screen.findByText('Palabra nueva: agua')
    expect(r.container.textContent).toContain('la dice «aba»')
    expect(r.container.textContent).toContain('Señalando el vaso')
    fireEvent.click(screen.getByRole('button', { name: 'Ver sus palabras' }))
    expect(r.nav()).toBe('#/recuerdos/palabras')
  })
})
