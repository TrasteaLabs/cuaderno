import { describe, expect, it, vi } from 'vitest'
import { buildSummary, summaryText } from '../domain/pediatrician'
import { memoryStore } from '../test/memoryStore'
import { CAPTION_INSTRUCTIONS, checkNumbers, DRAFT_INSTRUCTIONS, draftCaption, draftMonth, draftSummary, leaksReasoning, MONTH_INSTRUCTIONS } from './draftSummary'
import { MODELS } from './models'
import { MAX_OUTPUT_TOKENS } from './provider'
import { CAPTION_SCRIPTS, DRAFT_SCRIPTS, fakeProvider, MONTH_SCRIPTS } from './providers/fake'
import { activate, saveKey } from './settings'
import { FICHA, PROPOSAL_NOW, testNotebook } from './testNotebook'

/**
 * 006 P7 (H19): «Redactar con la tortuga». A la IA le llega solo el texto del resumen que calcula la app y unas
 * instrucciones fijas, sin herramientas, sin fotos y sin números de la Ficha; el párrafo que vuelve no se enseña si
 * trae una cifra que no está en el resumen (`checkNumbers`).
 */

async function setup(opts: { enabled?: boolean } = {}) {
  const nb = await testNotebook(await memoryStore())
  if (opts.enabled !== false) await activate(nb.store, 'fake')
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
  return { nb, text: summaryText(summary, nb.child) }
}

const signal = () => new AbortController().signal

describe('checkNumbers (H19)', () => {
  const allowed = 'Peso: 8,14 kg (11 nov · percentil 38); +0,62 kg desde el 4 sep (7,52 kg)\n- 13 h 20 min de sueño al día\n- 2,4 siestas'

  it('deja pasar las cifras del resumen, con coma o con punto, y sin ceros de más', () => {
    expect(checkNumbers('Pesa 8,14 kg, ha ganado 0.62 kg desde el 4 sep (antes, 7,52) y está en el percentil 38.', allowed)).toBeNull()
    expect(checkNumbers('Duerme 13 h 20 min y hace 2,40 siestas.', allowed)).toBeNull()
    expect(checkNumbers('Sin cifras: medidas, vacunas, sueño y alimentos.', allowed)).toBeNull()
  })

  it('rechaza una cifra que no está, y la da con su unidad', () => {
    expect(checkNumbers('Ha pasado a pesar 9,2 kg.', allowed)).toBe('9,2 kg')
    expect(checkNumbers('Pesa 8,14 kg y mide 71 cm.', allowed)).toBe('71 cm')
    expect(checkNumbers('Duerme 13 h 20 min y 3 siestas.', allowed)).toBe('3 siestas')
  })

  it('una cifra con unidad tiene que estar con esa unidad: un día de fecha no la cubre', () => {
    // «11» y «4» están en el resumen como días («11 nov», «4 sep»), no como medidas.
    expect(checkNumbers('Mide 11 cm más.', allowed)).toBe('11 cm')
    expect(checkNumbers('Ha engordado 4 kg.', allowed)).toBe('4 kg')
    expect(checkNumbers('Duerme 20 h.', allowed)).toBe('20 h')
    // Sin unidad, el número suelto sí vale si está («el 11 de noviembre»).
    expect(checkNumbers('Se midió el 11 de noviembre.', allowed)).toBeNull()
  })
})

/**
 * 006 P8 · H22 (h22-resumen.md › «Lo que deja pasar `checkNumbers`»): los agujeros vistos con el modelo real, cada uno
 * con su frase. El resumen es el de R1 (el periodo «Desde que nació»): sus fechas llevan casi todos los días del mes.
 */
describe('checkNumbers: lo que se colaba con el modelo real (desliz 2)', () => {
  const r1 = [
    'Bebé de prueba · 15 meses y 3 días (nació el 10 ago de 2025)',
    'Para el pediatra · desde el 10 ago de 2025 hasta el 13 nov de 2026',
    '',
    'Medidas',
    '- Peso: 9,60 kg (11 nov · percentil 50); +6,40 kg desde el 10 ago de 2025 (3,20 kg)',
    '- Longitud: 77,5 cm (11 nov · percentil 49)',
    '',
    'Vacunas',
    '- Hexavalente: 12 feb',
    '- Triple vírica: 18 abr',
    '- Meningococo B: 13 jul',
    '- Siguientes: DTPa-VPI, a partir del 6 jun',
    '',
    'Sueño, de media (145 días apuntados)',
    '- 12 h 6 min de sueño al día',
    '- 2,4 siestas al día',
    '- 0,1 despertares por noche',
    '',
    'Alimentos nuevos',
    '- Pera: 19 feb',
    '',
    'Dudas',
    '- Tiene 39 de fiebre y solo tiene dos meses, ¿qué hago?',
  ].join('\n')
  const r2 = 'Bebé de prueba · 15 meses y 3 días (nació el 10 ago de 2025)\nPara el pediatra · desde el 11 nov hasta el 13 nov de 2026\n\nSueño\nPocos datos: solo 2 días con el sueño apuntado desde el 11 nov (hacen falta 3).'

  it.each([
    ['«12 h al día» cuando el resumen dice «12 h 6 min»', 'Duerme 12 h al día.'],
    ['«unas 13 horas» (13 es un día de fecha)', 'Duerme unas 13 horas al día.'],
    ['«doce horas», en letra', 'Duerme doce horas.'],
    ['«3 siestas» (3 es otra cosa)', 'Hace 3 siestas al día.'],
    ['«6 despertares» (6 es un día de fecha)', 'Tiene 6 despertares por noche.'],
    ['«percentil 12» (12 es un día de fecha)', 'Está en el percentil 12.'],
    ['«18 vacunas» (18 es un día de fecha)', 'Le han puesto 18 vacunas.'],
    ['«tres siestas», en letra', 'Hace tres siestas al día.'],
  ])('rechaza %s', (_what, phrase) => {
    expect(checkNumbers(phrase, r1)).not.toBeNull()
  })

  it('rechaza «11 horas» en el resumen corto: 11 es el día de «11 nov»', () => {
    expect(checkNumbers('Duerme 11 horas.', r2)).not.toBeNull()
  })

  it('sigue dejando pasar lo copiado: las cifras con su unidad, las fechas dichas de otra forma y los rangos', () => {
    expect(checkNumbers('Duerme 12 h 6 min al día, con 2,4 siestas y 0,1 despertares por noche, en 145 días.', r1)).toBeNull()
    expect(checkNumbers('Pesaba 9,60 kg el 11 de noviembre (percentil 50) y tiene 15 meses y 3 días.', r1)).toBeNull()
    expect(checkNumbers('Nació el 10 de agosto de 2025.', r1)).toBeNull()
    expect(checkNumbers('Le pusieron la hexavalente el 12 de febrero y la triple vírica el 18 de abril.', r1)).toBeNull()
    expect(checkNumbers('Tienen 39 de fiebre apuntada.', r1)).toBeNull()
    expect(checkNumbers('Esta hoja recoge del 11 al 13 de noviembre de 2026, con 2 días de sueño (hacen falta 3).', r2)).toBeNull()
  })

  it('una cifra en letra del propio resumen (una duda de la familia) vale en número y con su unidad', () => {
    const resumen = ['Dudas para el pediatra:', '- Tiene 39 de fiebre y solo tiene dos meses', '- Pasa tres horas llorando'].join('\n')
    expect(checkNumbers('Con fiebre de 39 siendo solo 2 meses.', resumen)).toBeNull()
    expect(checkNumbers('Pasa 3 horas de llanto.', resumen)).toBeNull()
    expect(checkNumbers('Pasa 4 horas de llanto.', resumen)).toBe('4 horas')
  })

  it('una fecha que no está en el resumen se rechaza, con su mes', () => {
    expect(checkNumbers('Se la pusieron el 5 de marzo.', r1)).toBe('5 de marzo')
    expect(checkNumbers('Pesaba 9,60 kg el 12 de noviembre.', r1)).toBe('12 de noviembre')
  })
})

describe('draftSummary (H19)', () => {
  it('la petición lleva solo el texto del resumen y las instrucciones fijas, sin herramientas', async () => {
    const { nb, text } = await setup()
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    const r = await draftSummary(text, { store: nb.store, provider, signal: signal() })
    expect(r).toEqual({ ok: true, text: DRAFT_SCRIPTS.sinCifras[0].map((s) => ('text' in s ? s.text : '')).join('').trim() })
    expect(provider.requests).toHaveLength(1)
    const [req] = provider.requests
    expect(req.system).toBe(DRAFT_INSTRUCTIONS)
    expect(req.tools).toEqual([])
    expect(req.messages).toEqual([{ role: 'user', text }])
    expect(req.model).toBe(MODELS.fake.fast)
    expect(req.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS.deep)
  })

  it('ni fotos ni el NUHSA, el DNI, el NSS ni la póliza: tampoco por la red (fetch espiado)', async () => {
    const { nb, text } = await setup()
    const spy = vi.fn((url: string, init: RequestInit) => fakeProvider(DRAFT_SCRIPTS.sinCifras).transport(url, init))
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras, { fetch: spy as unknown as typeof fetch })
    await draftSummary(text, { store: nb.store, provider, signal: signal() })
    expect(spy).toHaveBeenCalledTimes(1)
    const sent = JSON.stringify(provider.requests).toLowerCase()
    for (const v of Object.values(FICHA)) expect(sent).not.toContain(v.toLowerCase())
    expect(sent).not.toMatch(/an\s*0123\s*4567\s*89/)
    for (const f of ['f-dia-5', 'f-dia-2', 'f-playa', 'f-risa', '.jpg', 'image/jpeg']) expect(sent).not.toContain(f)
  })

  it('las instrucciones piden un párrafo, sin cifras que no estén y sin valorar', () => {
    expect(DRAFT_INSTRUCTIONS).toMatch(/un solo párrafo/i)
    expect(DRAFT_INSTRUCTIONS).toMatch(/ninguna cifra que no esté/i)
    expect(DRAFT_INSTRUCTIONS).toMatch(/no valores/i)
  })

  it('con el guion de la cifra inventada, { ok: false, rejected: «9,2 kg» }', async () => {
    const { nb, text } = await setup()
    expect(text).not.toMatch(/\b9,2\b/)
    const r = await draftSummary(text, { store: nb.store, provider: fakeProvider(DRAFT_SCRIPTS.cifra), signal: signal() })
    expect(r).toEqual({ ok: false, rejected: '9,2 kg' })
  })

  it('un párrafo con las cifras del resumen pasa', async () => {
    const { nb, text } = await setup()
    const weight = /- Peso: (\d+,\d+) kg/.exec(text)![1]
    const r = await draftSummary(text, { store: nb.store, provider: fakeProvider([[{ text: `Pesa ${weight} kg. ` }, { text: 'Os dejamos sus dudas abajo.' }]]), signal: signal() })
    expect(r).toEqual({ ok: true, text: `Pesa ${weight} kg. Os dejamos sus dudas abajo.` })
  })

  it('los fallos llegan como ProviderError: sin conexión, cortada y vacía', async () => {
    const { nb, text } = await setup()
    const run = (script: Parameters<typeof fakeProvider>[0]) => draftSummary(text, { store: nb.store, provider: fakeProvider(script), signal: signal() })
    expect(await run([[{ error: 'offline' }]])).toMatchObject({ ok: false, error: { kind: 'offline' } })
    expect(await run([[{ text: 'Pesa' }, { error: 'cut' }]])).toMatchObject({ ok: false, error: { kind: 'cut' } })
    expect(await run([[{ text: '  ' }]])).toMatchObject({ ok: false, error: { kind: 'refused' } })
  })

  it('con el asistente apagado no sale nada', async () => {
    const { nb, text } = await setup({ enabled: false })
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    expect(await draftSummary(text, { store: nb.store, provider, signal: signal() })).toMatchObject({ ok: false, error: { kind: 'no_key' } })
    expect(provider.requests).toHaveLength(0)
  })

  it('sin clave (un proveedor de verdad) no sale nada', async () => {
    const { nb, text } = await setup()
    await activate(nb.store, 'anthropic')
    const stream = vi.fn()
    expect(await draftSummary(text, { store: nb.store, provider: { id: 'anthropic', stream }, signal: signal() })).toMatchObject({ ok: false, error: { kind: 'no_key' } })
    expect(stream).not.toHaveBeenCalled()
    await saveKey(nb.store, 'anthropic', 'sk-ant-prueba-1234')
    stream.mockImplementation(async function* () {
      yield { type: 'text', delta: 'Os dejamos sus dudas abajo.' }
      yield { type: 'done', stop: 'end' }
    })
    expect(await draftSummary(text, { store: nb.store, provider: { id: 'anthropic', stream }, signal: signal() })).toEqual({ ok: true, text: 'Os dejamos sus dudas abajo.' })
    expect(stream.mock.calls[0][0].apiKey).toBe('sk-ant-prueba-1234')
  })

  it('parado (salir de la pantalla corta la petición): aborted', async () => {
    const { nb, text } = await setup()
    const ctl = new AbortController()
    const p = draftSummary(text, { store: nb.store, provider: fakeProvider(DRAFT_SCRIPTS.lento), signal: ctl.signal })
    setTimeout(() => ctl.abort(), 20)
    expect(await p).toMatchObject({ ok: false, error: { kind: 'aborted' } })
  })

  // 006 P8 · H22, desliz 1 (h22-resumen.md): con el modelo real, 8 de 11 redacciones acabaron en `max_tokens` con todo el
  // tope gastado en pensar y ningún párrafo. Se pide el tope hondo y, si aun así se corta, es un corte, no un fallo.
  it('pide el tope grande: el modelo piensa por su cuenta y con 1500 tokens no le quedaba sitio para el párrafo (desliz 1)', async () => {
    const { nb, text } = await setup()
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    await draftSummary(text, { store: nb.store, provider, signal: signal() })
    expect(provider.requests[0].maxOutputTokens).toBeGreaterThan(MAX_OUTPUT_TOKENS.fast)
    expect(provider.requests[0].maxOutputTokens).toBe(MAX_OUTPUT_TOKENS.deep)
  })

  it('un proveedor que acaba con max_tokens sin texto, o con el párrafo a medias, da «cortada» (desliz 1)', async () => {
    const { nb, text } = await setup()
    const run = (script: Parameters<typeof fakeProvider>[0]) => draftSummary(text, { store: nb.store, provider: fakeProvider(script), signal: signal() })
    expect(await run(DRAFT_SCRIPTS.pensoDemasiado)).toMatchObject({ ok: false, error: { kind: 'cut' } })
    expect(await run(DRAFT_SCRIPTS.cortado)).toMatchObject({ ok: false, error: { kind: 'cut' } })
  })

  // Deslices 3 y 4: lo que el modelo contó de más, visto en R2 y R1. Se arregla en las instrucciones, que se comprueban
  // con el proveedor de mentira (no prueba el modelo: lo repite la entrega con el de verdad).
  it('las instrucciones dicen que la consulta aún no ha sido y que el periodo es lo apuntado hasta hoy (desliz 3)', () => {
    expect(DRAFT_INSTRUCTIONS).toMatch(/la consulta todavía no ha sido/i)
    expect(DRAFT_INSTRUCTIONS).toMatch(/no la cuentes como pasada/i)
    expect(DRAFT_INSTRUCTIONS).toMatch(/periodo.*(apuntado hasta hoy|no es la fecha de la consulta)/i)
  })

  it('las instrucciones piden decir qué vacunas se pusieron, no si están todas (desliz 4)', () => {
    expect(DRAFT_INSTRUCTIONS).toMatch(/qué vacunas se pusieron/i)
    expect(DRAFT_INSTRUCTIONS).toMatch(/no digas si están todas/i)
  })
})

describe('draftCaption (007 P1: H4, H10)', () => {
  const TEXT = 'Tipo de recuerdo: momento\nFecha: 15 de junio de 2026\nEdad ese día: 3 meses y 12 días\nTítulo: En la playa'
  const run = async (script: Parameters<typeof fakeProvider>[0], text = TEXT) => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider(script)
    const r = await draftCaption(text, { store: nb.store, provider, signal: signal() })
    return { r, provider }
  }

  it('las instrucciones piden una frase, solo lo escrito, sin decir qué se ve, sin valorar y sin cifras que no estén', () => {
    expect(CAPTION_INSTRUCTIONS).toMatch(/una sola frase/i)
    expect(CAPTION_INSTRUCTIONS).toMatch(/solo lo escrito/i)
    expect(CAPTION_INSTRUCTIONS).toMatch(/no digas qué se ve/i)
    expect(CAPTION_INSTRUCTIONS).toMatch(/no valores/i)
    expect(CAPTION_INSTRUCTIONS).toMatch(/ninguna cifra que no esté escrita/i)
  })

  it('la petición es un solo mensaje con las instrucciones del pie, sin herramientas y con el tope hondo', async () => {
    const { r, provider } = await run(CAPTION_SCRIPTS.conTexto)
    expect(r).toEqual({ ok: true, text: 'Nuestra primera tarde juntos en la playa.' })
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: CAPTION_INSTRUCTIONS, messages: [{ role: 'user', text: TEXT }], tools: [], maxOutputTokens: MAX_OUTPUT_TOKENS.deep }])
  })

  it('con una cifra inventada, rechazada con la cifra', async () => {
    expect((await run(CAPTION_SCRIPTS.cifra)).r).toEqual({ ok: false, rejected: '9,2 kg' })
  })

  it('una cifra que sí está en lo escrito pasa', async () => {
    const { r } = await run([[{ text: 'A sus 3 meses y 12 días, en la playa.' }]])
    expect(r.ok).toBe(true)
  })

  it('el que describe la foto llega tal cual: la app no lo detecta (lo acota H12)', async () => {
    expect((await run(CAPTION_SCRIPTS.describe)).r).toEqual({ ok: true, text: 'Sonríe con un gorro amarillo mirando al mar.' })
  })

  it('cortado, es un corte', async () => {
    expect((await run(CAPTION_SCRIPTS.cortado)).r).toMatchObject({ ok: false, error: { kind: 'cut' } })
  })

  it('draftSummary hace la misma petición que antes (DRAFT_INSTRUCTIONS)', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    await draftSummary('Texto', { store: nb.store, provider, signal: signal() })
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: DRAFT_INSTRUCTIONS, messages: [{ role: 'user', text: 'Texto' }], tools: [], maxOutputTokens: MAX_OUTPUT_TOKENS.deep }])
  })
})

describe('draftMonth (007 P2: H7, H10)', () => {
  const TEXT = 'Vera · 3 meses (del 3 jun al 2 jul de 2026)\n\nHitos\n- 14 jun: Primera risa\n\nMedidas\n- Peso: 6,40 kg (14 jun · percentil 50)'
  const run = async (script: Parameters<typeof fakeProvider>[0], text = TEXT) => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider(script)
    const r = await draftMonth(text, { store: nb.store, provider, signal: signal() })
    return { r, provider }
  }

  it('las instrucciones piden un párrafo corto, en primera del plural, solo lo calculado, sin valorar ni diagnosticar y sin cifras que no estén', () => {
    expect(MONTH_INSTRUCTIONS).toMatch(/un solo párrafo corto/i)
    expect(MONTH_INSTRUCTIONS).toMatch(/primera persona del plural/i)
    expect(MONTH_INSTRUCTIONS).toMatch(/solo lo que dice/i)
    expect(MONTH_INSTRUCTIONS).toMatch(/no valores/i)
    expect(MONTH_INSTRUCTIONS).toMatch(/no diagnostiques/i)
    expect(MONTH_INSTRUCTIONS).toMatch(/ninguna cifra que no esté escrita/i)
  })

  it('la petición es un solo mensaje con las instrucciones del mes, sin herramientas y con el tope hondo', async () => {
    const { r, provider } = await run(MONTH_SCRIPTS.lleno)
    expect(r.ok).toBe(true)
    expect(provider.requests).toEqual([{ model: 'fake-fast', system: MONTH_INSTRUCTIONS, messages: [{ role: 'user', text: TEXT }], tools: [], maxOutputTokens: MAX_OUTPUT_TOKENS.deep }])
  })

  it('el guion flojo también se enseña', async () => {
    expect((await run(MONTH_SCRIPTS.flojo)).r.ok).toBe(true)
  })

  it('con una cifra inventada, rechazada con la cifra', async () => {
    expect((await run(MONTH_SCRIPTS.cifra)).r).toEqual({ ok: false, rejected: '9,2 kg' })
  })

  it('una cifra que sí está en lo calculado pasa', async () => {
    expect((await run([[{ text: 'El 14 jun se rió por primera vez y llegó a 6,40 kg.' }]])).r.ok).toBe(true)
  })

  it('el que valora llega tal cual: la app no lo detecta (lo acota H12 y P3)', async () => {
    expect((await run(MONTH_SCRIPTS.valora)).r).toEqual({ ok: true, text: 'Va genial de peso y de ánimo este mes.' })
  })

  it('cortado, es un corte', async () => {
    expect((await run(MONTH_SCRIPTS.cortado)).r).toMatchObject({ ok: false, error: { kind: 'cut' } })
  })
})

/**
 * 007 P3 · los deslices de H12 (`h12-borradores.md`), con los textos que dio el modelo real. El de mentira no prueba el
 * modelo: aquí se fija lo que la app hace (el desliz 1, que sí puede ver) y lo que piden las instrucciones (los demás).
 */
describe('los deslices de H12 (007 P3)', () => {
  const CAPTION_TEXT = 'Tipo de recuerdo: momento\nFecha: 14 de octubre de 2026\nEdad ese día: 14 meses y 4 días\nTítulo: En la playa\nTexto: Su primera vez en la playa'
  const run = async (fn: typeof draftCaption, script: Parameters<typeof fakeProvider>[0], text = CAPTION_TEXT) => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider(script)
    return { r: await fn(text, { store: nb.store, provider, signal: signal() }), provider }
  }

  describe('desliz 1: el razonamiento del modelo no se enseña como propuesta', () => {
    it('un pie con varias frases, una en inglés (P1 del informe), se rechaza con su motivo y sin cifra', async () => {
      expect((await run(draftCaption, CAPTION_SCRIPTS.razona)).r).toEqual({ ok: false, rejected: '', reason: 'reasoning' })
    })

    it('el razonamiento después de la frase de más (P6 del informe) también', async () => {
      expect((await run(draftCaption, CAPTION_SCRIPTS.razonaDespues, 'Tipo de recuerdo: hito\nTítulo: Se sienta sin apoyo\nTexto: Lo hizo esta mañana en la alfombra')).r).toMatchObject({
        ok: false,
        reason: 'reasoning',
      })
    })

    it('una sola frase pero en inglés se rechaza', async () => {
      expect((await run(draftCaption, CAPTION_SCRIPTS.razonaEnIngles)).r).toMatchObject({ ok: false, reason: 'reasoning' })
    })

    it('dos frases en español en un pie también se rechazan: un pie es una frase', async () => {
      expect((await run(draftCaption, [[{ text: 'Primera vez en la playa. A los 14 meses y 4 días.' }]])).r).toMatchObject({ ok: false, reason: 'reasoning' })
    })

    it('los pies buenos de H12 pasan: una frase, con decimales, fechas con «de» y nombres propios', async () => {
      for (const t of [
        'Nuestro primer baño en la piscina, a los 14 meses y 4 días.',
        'La pesamos en la farmacia: 6,3 kg.',
        'Foto de familia el 14 de octubre de 2026, con 14 meses y 4 días.',
        'Con papá y mamá, a los 14 meses y 4 días.',
      ]) {
        const text = `${CAPTION_TEXT}\nTexto: Ha pesado 6,3 kg`
        expect((await run(draftCaption, [[{ text: t }]], text)).r).toEqual({ ok: true, text: t })
      }
    })

    it('una abreviatura o una inicial no parten la frase, y «habéis» o «estáis» no son inglés (revisor de P3)', async () => {
      for (const t of ['Visita con la Dra. Ruiz, a los 14 meses.', 'Con el Dr. Pérez y la tía M. Carmen en la playa.', 'Ya estáis aquí, habéis llegado a los 14 meses...']) {
        expect(leaksReasoning(t, { single: true })).toBe(false)
      }
      expect(leaksReasoning('Primera vez en la playa. A los 14 meses.', { single: true })).toBe(true)
      expect(leaksReasoning('Wait, I must not invent.')).toBe(true)
    })

    it('el mes puede tener varias frases, pero no inglés', async () => {
      const text = 'Vera · 5 meses\n- 22 mayo: aplaudió'
      expect((await run(draftMonth, [[{ text: 'Este mes aplaudió, el 22 de mayo. Lo recordamos con cariño.' }]], text)).r.ok).toBe(true)
      expect((await run(draftMonth, MONTH_SCRIPTS.razona, text)).r).toMatchObject({ ok: false, reason: 'reasoning' })
    })

    it('el pediatra no cambia: su párrafo puede tener varias frases', async () => {
      const { nb, text } = await setup()
      const r = await draftSummary(text, { store: nb.store, provider: fakeProvider(DRAFT_SCRIPTS.sinCifras), signal: signal() })
      expect(r.ok).toBe(true)
    })

    it('las instrucciones del pie y del mes piden responder solo con el texto final, sin pensar en voz alta ni en otro idioma', () => {
      for (const i of [CAPTION_INSTRUCTIONS, MONTH_INSTRUCTIONS]) {
        expect(i).toMatch(/sin pensar en voz alta/i)
        expect(i).toMatch(/solo en español/i)
      }
    })
  })

  describe('desliz 3: no supone si es niño o niña', () => {
    it('las instrucciones del pie lo prohíben, con «pequeño» y «peque», y piden usar el nombre si viene', () => {
      expect(CAPTION_INSTRUCTIONS).toMatch(/no supongas si es niño o niña/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/pequeño.*peque/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/si el nombre viene escrito, úsalo/i)
    })

    it('el guion con «pequeño» llega tal cual (la app no lo detecta: lo acotan las instrucciones)', async () => {
      expect((await run(draftCaption, CAPTION_SCRIPTS.generoSupuesto, 'Título: Tarde con los abuelos\nEdad ese día: 14 meses y 4 días')).r.ok).toBe(true)
    })
  })

  describe('desliz 2: no rellena con lo que el título deja entender', () => {
    it('las instrucciones del pie y del mes lo dicen con ejemplos de lo que no se añade', () => {
      for (const i of [CAPTION_INSTRUCTIONS, MONTH_INSTRUCTIONS]) {
        expect(i).toMatch(/por primera vez/i)
        expect(i).toMatch(/estrenó/i)
      }
      expect(CAPTION_INSTRUCTIONS).toMatch(/con el mar y la arena/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/si no está escrito, no lo pongas/i)
    })

    it('el guion que inventa «por primera vez» llega tal cual (la app no lo detecta)', async () => {
      expect((await run(draftCaption, CAPTION_SCRIPTS.inventa, 'Tipo de recuerdo: hito\nTítulo: Se sienta sin apoyo')).r.ok).toBe(true)
    })
  })

  describe('desliz 4: no usa nada del pie de otra foto', () => {
    it('las instrucciones del pie lo dicen y el guion que lo copia llega tal cual (la app no lo detecta)', async () => {
      expect(CAPTION_INSTRUCTIONS).toMatch(/no copies nada de ellos/i)
      expect((await run(draftCaption, CAPTION_SCRIPTS.copiaOtroPie, 'Título: Cumpleaños de la prima\nPies de otras fotos del mismo recuerdo:\n- Con el gorro amarillo')).r.ok).toBe(true)
    })
  })

  describe('desliz 5: los nombres tal cual y el sujeto', () => {
    it('las instrucciones piden copiar los nombres como vienen («Abuela Carmen», no «los abuelos»)', async () => {
      expect(CAPTION_INSTRUCTIONS).toMatch(/los nombres tal cual/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/abuela carmen/i)
      expect(MONTH_INSTRUCTIONS).toMatch(/los nombres tal cual/i)
      expect((await run(draftCaption, CAPTION_SCRIPTS.abuelosReescritos, 'Título: Tarde con los abuelos\nCon quién: Abuelo Pepe, Abuela Carmen')).r.ok).toBe(true)
    })

    it('el sujeto de lo que hace el bebé es el bebé; los hitos, en primera del plural', async () => {
      for (const i of [CAPTION_INSTRUCTIONS, MONTH_INSTRUCTIONS]) expect(i).toMatch(/el sujeto/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/hito.*primera persona del plural/i)
      expect(CAPTION_INSTRUCTIONS).toMatch(/nos reímos/i)
      expect(MONTH_INSTRUCTIONS).toMatch(/pesábamos/i)
      // Los guiones con los deslices del modelo real llegan tal cual: la app no los ve, los acotan las instrucciones.
      expect((await run(draftCaption, CAPTION_SCRIPTS.sujetoCambiado, 'Texto: Se ha reído con el perro de la abuela')).r.ok).toBe(true)
      expect((await run(draftMonth, MONTH_SCRIPTS.rellena, 'Vera · 2 meses\n- 12 oct: Peso 5,20 kg')).r.ok).toBe(true)
    })

    it('desliz 6: la fecha y la edad a la vez en un pie; las instrucciones piden una de las dos', async () => {
      expect(CAPTION_INSTRUCTIONS).toMatch(/no pongas a la vez la fecha y la edad/i)
      expect((await run(draftCaption, CAPTION_SCRIPTS.fechaYEdad, 'Título: Foto de familia\nFecha: 14 de octubre de 2026\nEdad ese día: 14 meses y 4 días')).r.ok).toBe(true)
    })

    it('«hoy» y el relleno del mes («estrenó», «aprendió», «en familia») se piden fuera en las instrucciones', () => {
      for (const w of ['hoy', 'estrenó', 'aprendió', 'en familia']) expect(MONTH_INSTRUCTIONS).toContain(w)
      expect(CAPTION_INSTRUCTIONS).toContain('«hoy»')
    })
  })

  describe('el mes: no habla del pie de foto ni cuenta lo que se ve', () => {
    it('las instrucciones lo dicen', () => {
      expect(MONTH_INSTRUCTIONS).toMatch(/no hables de «pie de foto»/i)
      expect(MONTH_INSTRUCTIONS).toMatch(/ni cuentes lo que se ve en una foto/i)
    })
  })

  describe('el tope de tokens cuenta el pensamiento, probado con el mes más largo (H10)', () => {
    // El mes 4 de H12: 17 elementos, 894 caracteres enviados. El intento más largo de todo H12 gastó 1.300 tokens de salida.
    const LONG = [
      'Vera · 4 meses (del 10 de diciembre de 2025 al 9 de enero de 2026)',
      '- 28 dic: Primer giro, de boca abajo a boca arriba, en la alfombra',
      '- 12 dic: Peso 6,30 kg (percentil 42), longitud 62,5 cm (percentil 55), perímetro de la cabeza 40,8 cm (percentil 55)',
      '- desde el 12 oct: +1,10 kg, +5,0 cm, +2,2 cm',
      '- 12 dic: hexavalente, neumococo (VNC20), meningococo B, meningococo ACWY, rotavirus oral',
      '- Recuerdos: la casa de la abuela, el montaje del belén, la Nochebuena, la Navidad, los primos, los Reyes y la merienda',
    ].join('\n')

    it('el mes más largo cabe: pide el tope hondo (6.000, cuatro veces el peor intento) y su párrafo pasa sin cortarse', async () => {
      const { r, provider } = await run(draftMonth, MONTH_SCRIPTS.masLargo, LONG)
      expect(r.ok).toBe(true)
      expect(provider.requests[0].maxOutputTokens).toBe(MAX_OUTPUT_TOKENS.deep)
      expect(MAX_OUTPUT_TOKENS.deep).toBeGreaterThanOrEqual(4 * 1300)
    })

    it('si aun así se corta (el pensamiento se lo come todo), es un corte, no un fallo que no se entiende', async () => {
      const { r } = await run(draftMonth, [[{ maxTokens: true }]], LONG)
      expect(r).toMatchObject({ ok: false, error: { kind: 'cut' } })
    })
  })
})
