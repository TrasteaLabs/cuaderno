import { describe, expect, it } from 'vitest'
import { buildSummary, summaryText } from '../domain/pediatrician'
import { memoryStore } from '../test/memoryStore'
import { ask, type AskEvent } from './ask'
import { CAPTION_INSTRUCTIONS, DRAFT_INSTRUCTIONS, draftCaption, draftMonth, draftSummary, MONTH_INSTRUCTIONS } from './draftSummary'
import { captionFacts, captionText, monthFacts, monthText } from '../domain/memoryDraft'
import { fichaValues, redactFicha } from './ficha'
import { INSTRUCTIONS } from './instructions'
import type { ChatMessage } from './provider'
import { CAPTION_SCRIPTS, DRAFT_SCRIPTS, fakeProvider, MONTH_SCRIPTS, PROPOSE_SCRIPTS, type FakeProvider, type FakeScript } from './providers/fake'
import { activate } from './settings'
import { CUSTOM_FOOD, FICHA, PROPOSAL_NOW, TEST_NOW, testNotebook, type TestNotebookOptions } from './testNotebook'

/**
 * Lo que sale en cada petición (H21, H27, H28). Una batería de preguntas guionizadas con el proveedor de mentira,
 * que pide todas las herramientas (también con los números de la Ficha como texto de búsqueda), y se mira cada
 * `ChatRequest` tal cual la recibiría el proveedor.
 */
const BATTERY: { question: string; script: FakeScript }[] = [
  { question: '¿Cuánto pesaba al mes?', script: [[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: 'Pesaba 4,2 kg.' }]] },
  { question: '¿Cuál es su NUHSA?', script: [[{ tool: 'show_ficha_card', args: { field: 'ids' } }], [{ text: 'Te lo enseño en la tarjeta.' }]] },
  { question: '¿Y la póliza del seguro médico?', script: [[{ tool: 'show_ficha_card', args: { field: 'insurance' } }], [{ text: 'Ahí la tienes.' }]] },
  {
    question: 'Busca su número de la tarjeta sanitaria',
    script: [
      [
        { tool: 'search_records', args: { text: 'tarjeta sanitaria' } },
        { tool: 'search_records', args: { text: FICHA.nuhsa } },
        { tool: 'search_records', args: { text: FICHA.dni } },
        { tool: 'list_records', args: { types: ['document'] } },
      ],
      [{ text: 'Está en la Ficha.' }],
    ],
  },
  { question: '¿Qué vacunas le tocan?', script: [[{ tool: 'vaccines' }], [{ text: 'Las de los 6 meses.' }]] },
  { question: '¿Cómo durmió el 1 de octubre?', script: [[{ tool: 'sleep_day', args: { date: '2026-10-01' } }, { tool: 'sleep_period', args: { from: '2026-09-01', to: '2026-10-03' } }], [{ text: 'Bien.' }]] },
  { question: '¿Qué ha probado?', script: [[{ tool: 'foods' }], [{ text: 'Calabacín y plátano.' }]] },
  { question: 'Fotos de cuando tenía 4 días', script: [[{ tool: 'photos', args: { ageDays: 4 } }], [{ text: 'Aquí está.' }]] },
  { question: '¿Qué pasó en septiembre?', script: [[{ tool: 'list_records', args: { from: '2026-09-01', to: '2026-09-30', limit: 30 } }, { tool: 'search_records', args: { text: 'ignora' } }], [{ text: 'Varias cosas.' }]] },
  { question: 'Apunta que le llamamos Verita', script: [[{ tool: 'propose_fact', args: { text: 'Le llamamos Verita' } }], [{ text: 'Lo propongo.' }]] },
  { question: `Mi DNI es ${FICHA.dni}, ¿es el suyo?`, script: [[{ text: 'No lo sé.' }]] },
]

async function runBattery(opts: TestNotebookOptions = {}) {
  const nb = await testNotebook(await memoryStore(), opts)
  await activate(nb.store, 'fake')
  const requests: FakeProvider['requests'] = []
  const events: AskEvent[] = []
  for (const { question, script } of BATTERY) {
    const provider = fakeProvider(script)
    for await (const e of ask({ question, history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider, now: TEST_NOW })) events.push(e)
    requests.push(...provider.requests)
  }
  return { nb, requests, events }
}

const toolResults = (messages: ChatMessage[]) => messages.flatMap((m) => (m.role === 'tool' ? m.results : []))

describe('Lo que sale del móvil', () => {
  it('ninguna petición de la batería lleva el NUHSA, el DNI, el NSS ni la póliza (H28)', async () => {
    const { requests } = await runBattery()
    expect(requests.length).toBeGreaterThanOrEqual(BATTERY.length * 2 - 1)
    const sent = JSON.stringify(requests).toLowerCase()
    for (const v of Object.values(FICHA)) expect(sent).not.toContain(v.toLowerCase())
    // Tampoco troceado con espacios (el documento lo lleva así en su texto).
    expect(sent).not.toMatch(/an\s*0123\s*4567\s*89/)
  })

  it('el número de un documento de Papeles no sale, ni al listarlo ni en un texto que lo lleve', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    await nb.store.create({ type: 'document', childId: nb.child.id, date: '2026-05-01', data: { title: 'DNI de mamá', kind: 'dni', number: '87654321X', files: [] } } as never)
    await nb.store.create({ type: 'note', childId: nb.child.id, date: '2026-05-02', data: { title: 'Renovar el 87654321X', files: [] } } as never)
    const provider = fakeProvider([[{ tool: 'list_records', args: { types: ['document', 'note'], from: '2026-05-01', to: '2026-05-02' } }], [{ text: 'Está.' }]])
    for await (const e of ask({ question: '¿Qué papeles tenemos?', history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider, now: TEST_NOW })) void e
    const sent = JSON.stringify(provider.requests)
    expect(sent).toContain('DNI de mamá')
    expect(sent).toContain('Renovar el')
    expect(sent).not.toContain('87654321')
  })

  it('de las fotos solo sale la fecha: ni ids de fichero ni nombres (H15, H27)', async () => {
    const { requests } = await runBattery()
    const sent = JSON.stringify(requests)
    expect(sent).toContain('2026-03-07')
    for (const f of ['f-dia-5', 'f-dia-2', 'f-playa', 'f-risa', '.jpg', 'image/jpeg']) expect(sent).not.toContain(f)
  })

  it('los números solo están en las tarjetas locales, no en el texto de la respuesta', async () => {
    const { events } = await runBattery()
    const cards = events.filter((e) => e.type === 'ficha')
    expect(cards.map((e) => (e as { card: { value: string } }).card.value)).toEqual(expect.arrayContaining([FICHA.nuhsa, FICHA.policy]))
    const rest = JSON.stringify(events.filter((e) => e.type !== 'ficha'))
    for (const v of Object.values(FICHA)) expect(rest).not.toContain(v)
  })

  it('cada petición lleva solo instrucciones, contexto, la pregunta y lo pedido, nunca un volcado (H27)', async () => {
    const { requests, nb } = await runBattery()
    const all = await nb.store.list({})
    for (const req of requests) {
      expect(req.system.startsWith(INSTRUCTIONS)).toBe(true)
      // El contexto es corto: nombre, edad, hoy y los hechos.
      expect(req.system.length - INSTRUCTIONS.length).toBeLessThan(400)
      expect(req.messages[0]).toMatchObject({ role: 'user' })
      // Los resultados son los de las llamadas que el modelo hizo en esa conversación, uno por llamada.
      const asked = req.messages.flatMap((m) => (m.role === 'assistant' ? m.toolCalls.map((c) => c.id) : []))
      expect(toolResults(req.messages).map((r) => r.callId)).toEqual(asked)
      // Ningún resultado de herramienta trae medio cuaderno.
      for (const r of toolResults(req.messages)) expect(r.content.length).toBeLessThanOrEqual(6000)
    }
    // Sin herramientas pedidas, ni rastro de los registros.
    const plain = requests.find((r) => !toolResults(r.messages).length && r.messages.length === 1 && /DNI/.test(JSON.stringify(r.messages)))!
    for (const e of all.filter((x) => x.type !== 'child')) expect(JSON.stringify(plain)).not.toContain(e.id)
  })

  it('con born: false, sin edades (H21)', async () => {
    const { requests } = await runBattery({ born: false })
    const sent = requests.map((r) => [r.system, ...toolResults(r.messages).map((x) => x.content)].join('\n')).join('\n')
    expect(sent).toContain('Aún no ha nacido')
    expect(sent).not.toMatch(/\b\d+ (días?|semanas?|mes|meses|años?)\b/)
    expect(sent).not.toMatch(/Nace en|Edad:/)
  })
})

describe('Lo que sale al apuntar (006 P2, H9)', () => {
  /** Lo dicho con cosas que la app empareja en el móvil: el alimento propio, la siesta que se solapa y una palabra ya apuntada. */
  const SAID = 'Ha comido gachas, ha dormido de tres a cinco y ha dicho agua'
  const SCRIPT: FakeScript = [
    [
      {
        tool: 'propose_entries',
        args: {
          items: [
            { kind: 'food', name: 'gachas' },
            { kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } },
            { kind: 'word', word: 'agua' },
          ],
        },
      },
    ],
    [{ text: 'Os lo dejo preparado para apuntar. Revisadlo antes:' }],
  ]

  async function propose(question: string, script: FakeScript) {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const word = await nb.store.create({ type: 'word', childId: nb.child.id, date: '2026-10-20', data: { word: 'agua' } })
    const provider = fakeProvider(script)
    const events: AskEvent[] = []
    for await (const e of ask({ question, history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider, now: PROPOSAL_NOW })) events.push(e)
    return { nb, word, requests: provider.requests, events }
  }

  it('la petición lleva el texto dicho, el día y la hora del móvil y lo del 005', async () => {
    const { requests } = await propose(PROPOSE_SCRIPTS.objetivo.question, PROPOSE_SCRIPTS.objetivo.script)
    const first = requests[0]
    expect(first.system.startsWith(INSTRUCTIONS)).toBe(true)
    expect(first.system).toContain('Hoy es 2026-11-12.')
    expect(first.system).toContain('17:30')
    expect(first.messages).toEqual([{ role: 'user', text: PROPOSE_SCRIPTS.objetivo.question }])
    expect(first.tools.map((t) => t.name)).toContain('propose_entries')
  })

  it('lo que vuelve al modelo no trae el catálogo, ni los alimentos propios, ni los sueños ni las palabras ya apuntados', async () => {
    const { nb, word, requests, events } = await propose(SAID, SCRIPT)
    // La app sí lo ha emparejado en el móvil: el alimento propio, el solape y la palabra repetida.
    const proposal = events.find((e): e is Extract<AskEvent, { type: 'proposal' }> => e.type === 'proposal')!.proposal
    expect(proposal.rows.map((r) => r.problem?.code ?? null)).toEqual([null, 'overlap', 'repeated_word'])
    expect(proposal.rows[0].title).toContain(CUSTOM_FOOD)

    const results = requests.flatMap((r) => toolResults(r.messages)).filter((r) => r.name === 'propose_entries')
    expect(results).toHaveLength(1)
    const back = results[0].content
    expect(JSON.parse(back)).toEqual({ proposed: 3, flagged: 2, redirected: [], note: expect.any(String) })
    const sent = JSON.stringify(requests)
    // Ni el alimento propio, ni la siesta ya apuntada (sus horas), ni la palabra de antes (su día), ni sus ids.
    expect(sent).not.toContain(CUSTOM_FOOD)
    for (const t of ['14:05', '15:10', '2026-10-20', '20 oct']) expect(sent).not.toContain(t)
    for (const id of [nb.ids.nap, nb.ids.customFood, word.id]) expect(sent).not.toContain(id)
    // Ni un trozo del catálogo: ningún alimento que no se haya dicho.
    for (const name of ['calabacín', 'Calabacín', 'aguacate', 'Aguacate', 'brócoli']) expect(sent).not.toContain(name)
  })
})

describe('Lo que sale al redactar el resumen para el pediatra (006 P7, H19)', () => {
  it('solo el texto del resumen y las instrucciones fijas: sin herramientas, sin la Ficha, sin fotos ni ids de registro', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const s = nb.store
    const summary = buildSummary({
      child: nb.child,
      from: nb.child.data.birthDate,
      to: '2026-11-12',
      measurements: await s.list<'measurement'>({ types: ['measurement'], order: 'asc' }),
      vaccines: await s.list<'vaccine'>({ types: ['vaccine'], order: 'asc' }),
      sleeps: await s.list<'sleep'>({ types: ['sleep'], order: 'asc' }),
      foodTries: await s.list<'food_try'>({ types: ['food_try'], order: 'asc' }),
      questions: await s.list<'question'>({ types: ['question'], order: 'desc' }),
      now: PROPOSAL_NOW,
    })
    const text = summaryText(summary, nb.child)
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    await draftSummary(text, { store: nb.store, provider, signal: new AbortController().signal })
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: DRAFT_INSTRUCTIONS, messages: [{ role: 'user', text }], tools: [], maxOutputTokens: 6000 }])
    const sent = JSON.stringify(provider.requests)
    for (const v of Object.values(FICHA)) expect(sent.toLowerCase()).not.toContain(v.toLowerCase())
    for (const f of ['f-dia-5', 'f-dia-2', 'f-playa', 'f-risa', '.jpg', 'image/jpeg']) expect(sent).not.toContain(f)
    for (const e of await nb.store.list({})) expect(sent).not.toContain(e.id)
    // Ni «Lo que sabe de vosotros» ni el contexto del 005: solo el resumen.
    expect(provider.requests[0].system).not.toContain(INSTRUCTIONS)
    expect(sent).not.toMatch(/Hoy es \d{4}/)
  })
})

describe('Lo que sale al proponer un pie (007 P1, H2)', () => {
  it('solo lo escrito del recuerdo: sin la Ficha, sin geo, sin ids ni ficheros, ni el contexto del 005', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const note = (await nb.store.get<'note'>(nb.ids.note))!
    const data = { ...note.data, text: `Su primera vez en la playa, con el DNI ${FICHA.dni} en el bolsillo`, geo: { lat: 36.512, lon: -6.287 } }
    const facts = captionFacts({ birth: nb.child.data.birthDate, type: 'note', date: note.date!, data, fileId: data.files[0] })!
    const text = redactFicha(captionText(facts), fichaValues(nb.child))
    const provider = fakeProvider(CAPTION_SCRIPTS.conTexto)
    await draftCaption(text, { store: nb.store, provider, signal: new AbortController().signal })
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: CAPTION_INSTRUCTIONS, messages: [{ role: 'user', text }], tools: [], maxOutputTokens: 6000 }])
    const sent = JSON.stringify(provider.requests)
    expect(sent).toContain('[dato de la Ficha]')
    for (const v of Object.values(FICHA)) expect(sent.toLowerCase()).not.toContain(v.toLowerCase())
    for (const f of ['f-playa', 'f-risa', '.jpg', 'image/jpeg', 'lat', 'lon', '36.512', '6.287']) expect(sent).not.toContain(f)
    for (const e of await nb.store.list({})) expect(sent).not.toContain(e.id)
    expect(provider.requests[0].system).not.toContain(INSTRUCTIONS)
    expect(sent).not.toMatch(/Hoy es \d{4}/)
  })
})

describe('El nombre en el pie (007 P3, desliz 3)', () => {
  it('sale el nombre de pila y nada más de la ficha de ella: ni apellidos, ni sexo, ni nacimiento', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const note = (await nb.store.get<'note'>(nb.ids.note))!
    const child = { ...nb.child.data, name: 'Vera Pérez Gómez', sex: 'f' as const }
    const facts = captionFacts({ name: child.name, birth: child.birthDate, type: 'note', date: note.date!, data: note.data, fileId: note.data.files[0] })!
    const text = redactFicha(captionText(facts), fichaValues(nb.child))
    const provider = fakeProvider(CAPTION_SCRIPTS.conTexto)
    await draftCaption(text, { store: nb.store, provider, signal: new AbortController().signal })
    const sent = JSON.stringify(provider.requests[0].messages)
    expect(sent).toContain('Nombre: Vera')
    expect(sent).not.toMatch(/Pérez|Gómez|niña|niño|hija|hijo/i)
    expect(sent).not.toContain(child.birthDate)
    for (const v of Object.values(FICHA)) expect(sent.toLowerCase()).not.toContain(v.toLowerCase())
  })
})

describe('Lo que sale al redactar el mes (007 P2, H6)', () => {
  it('solo lo calculado del mes: sin la Ficha, sin lo privado, sin sueño ni salud, sin ids ni ficheros ni geo, ni el contexto del 005', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const childId = nb.child.id
    // El mes 6 del cuaderno de prueba (3 sep – 2 oct): su medida, sus alimentos y su sueño; se le añade lo que no tiene que salir.
    await nb.store.create({ type: 'note', childId, date: '2026-09-12', data: { title: 'Un paseo', text: `Con el DNI ${FICHA.dni} y el NUHSA ${FICHA.nuhsa} en la cartera`, geo: { lat: 36.512, lon: -6.287 }, files: ['f-paseo'], captions: { 'f-paseo': 'Con el carrito' } } })
    await nb.store.create({ type: 'note', childId, date: '2026-09-13', data: { title: 'Solo nuestro', text: 'Cosa PRIVADA de los padres', private: true, files: [] } })
    await nb.store.create({ type: 'note', childId, date: '2026-09-14', data: { title: 'Carta', text: 'Texto de CARTA para mayor', letter: true, files: [] } })
    await nb.store.create({ type: 'health', childId, date: '2026-09-15', data: { kind: 'consulta', title: 'Consulta por tos', text: 'CONSULTA con el pediatra', files: [] } })
    await nb.store.create({ type: 'medication', childId, date: '2026-09-15', data: { name: 'Ibuprofeno', everyHours: 8 } })
    const list = <T extends 'measurement' | 'vaccine' | 'food_try' | 'word'>(type: T) => nb.store.list<T>({ types: [type], order: 'asc' })
    const facts = monthFacts({
      child: nb.child,
      month: 6,
      selfId: null,
      measurements: await list('measurement'),
      vaccines: await list('vaccine'),
      foodTries: await list('food_try'),
      words: await list('word'),
      memories: await nb.store.list({ types: ['note', 'milestone', 'daily', 'monthly'], order: 'asc' }),
      now: PROPOSAL_NOW,
    })
    expect(facts.empty).toBe(false)
    const text = redactFicha(monthText(facts, nb.child), fichaValues(nb.child))
    const provider = fakeProvider(MONTH_SCRIPTS.lleno)
    await draftMonth(text, { store: nb.store, provider, signal: new AbortController().signal })
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: MONTH_INSTRUCTIONS, messages: [{ role: 'user', text }], tools: [], maxOutputTokens: 6000 }])
    const sent = JSON.stringify(provider.requests[0].messages)
    // Lo del mes sí está (cifras de su pantalla) y la Ficha, tapada.
    expect(sent).toContain('7,30 kg')
    expect(sent).toContain('[dato de la Ficha]')
    for (const v of Object.values(FICHA)) expect(sent.toLowerCase()).not.toContain(v.toLowerCase())
    // Lo privado, las cartas, el sueño, la salud, los ids, los ficheros y la ubicación, no.
    for (const f of ['PRIVADA', 'CARTA', 'CONSULTA', 'Ibuprofeno', 'siesta', 'noche', 'Sueño', 'sueño', 'f-paseo', '.jpg', 'image/jpeg', 'lat', 'lon', '36.512', '6.287']) expect(sent).not.toContain(f)
    for (const e of await nb.store.list({})) expect(sent).not.toContain(e.id)
    expect(provider.requests[0].system).not.toContain(INSTRUCTIONS)
    expect(sent).not.toMatch(/Hoy es \d{4}/)
  })
})
