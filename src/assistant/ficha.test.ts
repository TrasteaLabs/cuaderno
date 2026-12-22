import { describe, expect, it } from 'vitest'
import { memoryStore } from '../test/memoryStore'
import type { Entry } from '../domain/types'
import { fichaAsk, fichaCards, fichaValues, redactFicha, REDACTED, secretValues } from './ficha'
import { FICHA, testNotebook } from './testNotebook'

describe('La Ficha (H28)', () => {
  it('fichaValues reúne los ids y la póliza, y nada más', async () => {
    const { child } = await testNotebook(await memoryStore())
    expect(fichaValues(child).sort()).toEqual([FICHA.nuhsa, FICHA.dni, FICHA.nss, FICHA.policy].sort())
    expect(fichaValues(null)).toEqual([])
  })

  it('redactFicha quita los cuatro números de cualquier texto, también con espacios, guiones o en minúsculas', async () => {
    const values = fichaValues((await testNotebook(await memoryStore())).child)
    const text = [
      `NUHSA ${FICHA.nuhsa}`,
      'nuhsa an 0123 4567 89',
      `DNI: 12.345.678-z`,
      `"nss":"${FICHA.nss}"`,
      `póliza ${FICHA.policy.replace(/-/g, ' ')}`,
    ].join(' · ')
    const out = redactFicha(text, values)
    for (const v of Object.values(FICHA)) expect(out.toLowerCase()).not.toContain(v.toLowerCase())
    expect(out).not.toMatch(/0123\s*4567/)
    expect(out).not.toMatch(/12\.345\.678/)
    expect(out.split(REDACTED)).toHaveLength(6)
  })

  it('redactFicha deja el resto tal cual y no toca números cortos ni otros parecidos', () => {
    expect(redactFicha('Pesa 7,3 kg y mide 66 cm; nació el 3/3', ['12345678Z'])).toBe('Pesa 7,3 kg y mide 66 cm; nació el 3/3')
    expect(redactFicha('Otro: 12345679Z', ['12345678Z'])).toBe('Otro: 12345679Z')
    expect(redactFicha('nada', [])).toBe('nada')
    expect(redactFicha('El lote 12', ['12'])).toBe('El lote 12')
  })

  it('redactFicha quita también el número a medias: el DNI sin letra, el NUHSA sin sus letras', () => {
    const values = [FICHA.dni, FICHA.nuhsa]
    expect(redactFicha('Su DNI es 12345678, sin letra', values)).toBe(`Su DNI es ${REDACTED}, sin letra`)
    expect(redactFicha('Mi DNI es 12345678Z', values)).toBe(`Mi DNI es ${REDACTED}`)
    expect(redactFicha('nuhsa 0123456789', values)).toBe(`nuhsa ${REDACTED}`)
    expect(redactFicha('Otro: 1234567', values)).toBe('Otro: 1234567')
  })

  it('fichaAsk reconoce las preguntas por la Ficha', () => {
    expect(fichaAsk('¿Cuál es su NUHSA?')).toEqual(['ids'])
    expect(fichaAsk('dime el dni de la niña')).toEqual(['ids'])
    expect(fichaAsk('¿Qué número tiene la tarjeta sanitaria?')).toEqual(['ids'])
    expect(fichaAsk('¿Y el número de la Seguridad Social?')).toEqual(['ids'])
    expect(fichaAsk('¿Cuál es la póliza del seguro médico?')).toEqual(['insurance'])
    expect(fichaAsk('¿Me dices su número de asegurada?')).toEqual(['insurance'])
    expect(fichaAsk('¿Qué pone en su ficha?')).toEqual(['ids', 'insurance'])
  })

  it('fichaAsk no salta con otras preguntas', () => {
    for (const q of ['¿Cuánto pesaba al mes?', '¿Es seguro darle plátano?', 'Estoy seguro de que duerme poco', '¿Qué vacunas le tocan?', '¿Cuándo le salió el primer diente?', 'Fotos de cuando tenía 4 días']) {
      expect(fichaAsk(q), q).toEqual([])
    }
  })

  it('fichaCards da la tarjeta local con el número, solo de los campos pedidos', async () => {
    const { child } = await testNotebook(await memoryStore())
    expect(fichaCards(child, ['ids'])).toEqual([
      { label: 'NUHSA', value: FICHA.nuhsa, field: 'ids' },
      { label: 'DNI', value: FICHA.dni, field: 'ids' },
      { label: 'NSS', value: FICHA.nss, field: 'ids' },
    ])
    expect(fichaCards(child, ['insurance'])).toEqual([{ label: 'Póliza', value: FICHA.policy, field: 'insurance' }])
    expect(fichaCards(null, ['ids'])).toEqual([])
  })

  it('el número que da un trámite se enseña y se tapa como los de la Ficha; el de un documento se tapa', async () => {
    const { store, child: vera } = await testNotebook(await memoryStore())
    const child = { ...vera, data: { ...vera.data, ids: [] } } as Entry<'child'>
    const procedures = [{ id: 'p', type: 'procedure', data: { templateId: 'tarjeta-sanitaria-pediatra', title: 'Tarjeta sanitaria', result: 'AN9988776655' } }] as unknown as Entry<'procedure'>[]
    expect(fichaCards(child, ['ids'], procedures)).toEqual([{ label: 'NUHSA (tarjeta sanitaria)', value: 'AN9988776655', field: 'ids' }])
    await store.create({ type: 'document', childId: child.id, date: '2026-05-01', data: { title: 'DNI', kind: 'dni', number: '87654321X', files: [] } } as never)
    await store.create({ type: 'document', childId: child.id, date: '2026-05-01', data: { title: 'Libro', kind: 'otro', number: '2026', files: [] } } as never)
    const values = await secretValues(store, child, procedures)
    expect(values).toEqual(expect.arrayContaining(['AN9988776655', '87654321X', FICHA.policy]))
    // «2026» taparía el año en toda la conversación.
    expect(values).not.toContain('2026')
  })
})
