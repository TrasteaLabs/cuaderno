import { describe, expect, it } from 'vitest'
import { AIDS } from '../content/aids'
import { PROCEDURE_TEMPLATES } from '../content/procedures'
import { plannedItems } from './calendar'
import { aidOpensOn, bornInWindow, effectiveDue, fichaIds, idLabels, isAidProcedure, isRetired, missingStarterTemplates, procedureFromTemplate } from './procedures'
import { procedureItems } from './upcoming'
import type { ChildData, Entry } from './types'

const child = { name: 'Lucía', birthDate: '2026-10-14', born: true } as ChildData
const entry = (id: string, templateId: string, status: Entry<'procedure'>['data']['status'] = 'pendiente') =>
  ({ id, type: 'procedure', data: procedureFromTemplate(templateId, status) }) as unknown as Entry<'procedure'>

describe('Ayudas (D48)', () => {
  it('cada ayuda tiene lo necesario para valorarla y pedirla', () => {
    const ids = new Set<string>()
    for (const a of AIDS) {
      expect(ids.has(a.id), a.id).toBe(false)
      ids.add(a.id)
      expect(a.requirements.length, a.id).toBeGreaterThan(0)
      expect(a.how.length, a.id).toBeGreaterThan(0)
      expect(a.sources.length, a.id).toBeGreaterThan(0)
      expect(a.infoUrl, a.id).toMatch(/^https:\/\//)
      if (a.applyUrl) expect(a.applyUrl, a.id).toMatch(/^https:\/\//)
    }
  })

  it('no comparte ids con los trámites', () => {
    const tramites = new Set(PROCEDURE_TEMPLATES.map((t) => t.id))
    expect(AIDS.filter((a) => tramites.has(a.id))).toEqual([])
  })

  it('las antiguas plantillas de prestaciones siguen funcionando como ayudas', () => {
    for (const id of ['prestacion-nacimiento-1', 'prestacion-nacimiento-2', 'deduccion-maternidad', 'andalucia-deduccion-nacimiento', 'escuela-infantil']) {
      const p = entry(id, id)
      expect(isAidProcedure(p), id).toBe(true)
      expect(p.data.category).toBe('prestaciones')
    }
  })

  it('el Cheque Bebé tiene su plazo fijo y comprueba la fecha de nacimiento', () => {
    expect(effectiveDue(procedureFromTemplate('cheque-bebe-cordoba'), child)).toBe('2026-11-16')
    expect(bornInWindow('cheque-bebe-cordoba', child)).toBe(true)
    expect(bornInWindow('cheque-bebe-cordoba', { ...child, birthDate: '2026-11-02' })).toBe(false)
    expect(bornInWindow('cheque-bebe-cordoba', { ...child, born: false })).toBeNull()
    expect(bornInWindow('capi', child)).toBeNull()
  })

  it('un plazo escrito a mano manda sobre el de la ayuda', () => {
    expect(effectiveDue({ ...procedureFromTemplate('cheque-bebe-cordoba'), dueDate: '2026-11-01' }, child)).toBe('2026-11-01')
  })

  it('el plazo en días cuenta desde el nacimiento', () => {
    expect(effectiveDue(procedureFromTemplate('andalucia-tercer-hijo'), child)).toBe('2027-10-14')
  })

  it('la corresponsabilidad se puede pedir desde los 9 meses', () => {
    expect(aidOpensOn('corresponsabilidad-lactante', child)).toBe('2027-07-14')
    expect(aidOpensOn('capi', child)).toBeNull()
  })

  it('una ayuda con plazo avisa como un trámite', () => {
    const items = procedureItems([entry('c', 'cheque-bebe-cordoba')], '2026-10-17', child)
    expect(items.map((i) => [i.date, i.detail])).toEqual([['2026-11-16', 'Plazo en 30 días']])
  })

  it('un día antes o después, sin «1 días»', () => {
    const detail = (at: string) => procedureItems([entry('c', 'cheque-bebe-cordoba')], at, child)[0].detail
    expect(detail('2026-11-15')).toBe('El plazo acaba mañana')
    expect(detail('2026-11-17')).toBe('Plazo vencido ayer')
    expect(detail('2026-11-18')).toBe('Plazo vencido hace 2 días')
  })
})

describe('Trámites retirados (D48)', () => {
  const vrs = {
    id: 'v',
    type: 'procedure',
    data: { title: 'Anticuerpo frente al VRS', category: 'salud', status: 'pendiente', dueDate: '2026-10-20', templateId: 'vrs-nirsevimab', documentIds: [], files: [], history: [] },
  } as unknown as Entry<'procedure'>

  it('el VRS ya no es un trámite: está en Vacunas', () => {
    expect(PROCEDURE_TEMPLATES.some((t) => t.id === 'vrs-nirsevimab')).toBe(false)
    expect(missingStarterTemplates([]).some((t) => t.id === 'vrs-nirsevimab')).toBe(false)
  })

  it('el trámite ya creado se conserva, pero no sale en Hoy ni en el calendario', () => {
    expect(isRetired(vrs)).toBe(true)
    expect(procedureItems([vrs], '2026-10-17', child)).toEqual([])
    expect(plannedItems(child, '2026-10-20', '2026-10-20', '2026-10-17', [], [vrs]).filter((i) => i.id === 'v')).toEqual([])
  })
})

describe('Los trámites alimentan la Ficha (D57)', () => {
  const done = (id: string, templateId: string, result: string, status: Entry<'procedure'>['data']['status'] = 'hecho') => {
    const e = entry(id, templateId, status)
    return { ...e, data: { ...e.data, result } } as Entry<'procedure'>
  }
  const withIds = (ids: { label: string; value: string }[]) => ({ ...child, ids }) as ChildData

  it('el resultado de un trámite que da un número sale en la Ficha, con su trámite', () => {
    expect(fichaIds(withIds([]), [done('a', 'alta-beneficiaria-ss', ' 14/123 ')])).toEqual([{ label: 'NUSS (Seguridad Social)', value: '14/123', procedureId: 'a' }])
  })

  it('lo escrito en la Ficha manda: mismo número o mismo nombre, no se repite', () => {
    expect(fichaIds(withIds([{ label: 'NUSS (Seguridad Social)', value: '999' }]), [done('a', 'alta-beneficiaria-ss', '14/123')])).toHaveLength(1)
    expect(fichaIds(withIds([{ label: 'Seguridad Social', value: '14/123' }]), [done('a', 'alta-beneficiaria-ss', '14/123')])).toHaveLength(1)
  })

  it('sin resultado, sin plantilla que dé un número o «no aplica», no sale', () => {
    expect(fichaIds(withIds([]), [done('a', 'dni', ''), done('b', 'empadronamiento', 'X'), done('c', 'pasaporte', 'P1', 'no_aplica')])).toEqual([])
  })

  it('los nombres son los que ofrece la Ficha al editarla', () => {
    expect(fichaIds(withIds([]), [done('a', 'tarjeta-sanitaria-pediatra', '1'), done('b', 'dni', '2'), done('c', 'pasaporte', '3'), done('d', 'registro-civil', '4'), done('e', 'alta-beneficiaria-ss', '5')]).map((i) => i.label).sort()).toEqual(idLabels('andalucia').sort())
  })
})

describe('La escuela infantil, una sola vez (tarea 12)', () => {
  it('ninguna plantilla de trámite comparte id con una ayuda', () => {
    const aids = new Set(AIDS.map((a) => a.id))
    expect(PROCEDURE_TEMPLATES.filter((t) => aids.has(t.id)).map((t) => t.id)).toEqual([])
  })

  it('con la ayuda ya seguida, Papeles no propone otro trámite de escuela', () => {
    const have = [entry('e', 'escuela-infantil')]
    const offered = [...missingStarterTemplates(have), ...PROCEDURE_TEMPLATES.filter((t) => !have.some((p) => p.data.templateId === t.id))]
    expect(offered.filter((t) => /escuela|guarder/i.test(`${t.id} ${t.title}`))).toEqual([])
  })

  it('la ayuda cuenta el periodo de adaptación con la norma de la Junta y sin fecha de 2027 inventada', () => {
    const a = AIDS.find((x) => x.id === 'escuela-infantil')!
    expect(a.how.join(' ')).toMatch(/adaptación/)
    expect(a.sources.map((s) => s.url)).toContain('https://www.juntadeandalucia.es/boja/2025/45/1')
    expect(JSON.stringify(a)).not.toMatch(/abril de 2027/)
    expect(JSON.stringify(a)).not.toMatch(/bonificaci/i)
  })
})

describe('El número de la tarjeta sanitaria según dónde viven', () => {
  const card = { ...entry('a', 'tarjeta-sanitaria-pediatra', 'hecho') }
  card.data = { ...card.data, result: '123' }
  const at = (vaccinePlan: string, ids: { label: string; value: string }[] = []) => fichaIds({ ...child, vaccinePlan, ids } as ChildData, [card])

  it('NUHSA solo en Andalucía; fuera, el CIP; sin decirlo, sin siglas', () => {
    expect(at('andalucia')[0].label).toBe('NUHSA (tarjeta sanitaria)')
    expect(at('madrid')[0].label).toBe('Tarjeta sanitaria (CIP)')
    expect(at('comun')[0].label).toBe('Tarjeta sanitaria')
    expect(idLabels('galicia').join()).not.toContain('NUHSA')
  })

  it('si la Ficha ya tiene su tarjeta con otro nombre, no se repite', () => {
    expect(at('madrid', [{ label: 'NUHSA (tarjeta sanitaria)', value: '999' }])).toHaveLength(1)
  })

  it('la europea es otra tarjeta: no esconde la suya', () => {
    expect(at('madrid', [{ label: 'Tarjeta sanitaria europea', value: '999' }]).map((i) => i.value)).toEqual(['999', '123'])
  })
})
