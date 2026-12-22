import { describe, expect, it } from 'vitest'
import { AID_TERRITORIES, AIDS, aidAuthority, aidById, ESTADO, type AidGuide } from '../content/aids'
import { aidsFor, amountFor } from './aids'
import { homeOf, REGIONS, type Home } from './region'
import { templateFor } from './procedures'
import type { Entry } from './types'

/** Lo que ve cada familia en Ayudas (019): el Estado y lo suyo, nunca lo de otro territorio ni lo retirado. */
const home = (region: Home['region'], territory: Home['territory'] = null): Home => ({ region, territory })
const child = (vaccinePlan?: string, foralTerritory?: string) => ({ data: { vaccinePlan, foralTerritory } }) as Entry<'child'>
const ids = (aids: AidGuide[]) => aids.map((a) => a.id)

describe('Dónde vive, para las ayudas (019)', () => {
  it('homeOf: un cuaderno de antes es Andalucía; el territorio histórico solo cuenta en el País Vasco', () => {
    expect(homeOf(child())).toEqual(home('andalucia'))
    expect(homeOf(child('comun'))).toEqual(home(null))
    expect(homeOf(child('una-version-nueva'))).toEqual(home(null))
    expect(homeOf(child('pais-vasco', 'bizkaia'))).toEqual(home('pais-vasco', 'bizkaia'))
    expect(homeOf(child('pais-vasco', 'un-territorio-nuevo'))).toEqual(home('pais-vasco'))
    expect(homeOf(child('madrid', 'bizkaia'))).toEqual(home('madrid'))
  })
})

describe('Lo que ve cada familia (019)', () => {
  it('sin decir dónde vive: solo el Estado, y se le pide decirlo', () => {
    const f = aidsFor(home(null))
    expect(f.aids.every((a) => a.level === 'espana')).toBe(true)
    expect(f.askRegion).toBe(true)
    expect(f.askTerritory).toBe(false)
  })

  it.each(REGIONS.map((r) => [r] as const))('%s: el Estado y lo suyo, nada de otro territorio ni retirado', (r) => {
    const f = aidsFor(home(r))
    expect(f.askRegion).toBe(false)
    for (const a of f.aids) {
      expect(a.level === 'espana' || a.level === r, a.id).toBe(true)
      expect(a.retired, a.id).toBeUndefined()
    }
    for (const a of AID_TERRITORIES[r]?.aids ?? []) if (!a.territory && !a.retired) expect(ids(f.aids)).toContain(a.id)
  })

  it('las fichas fiscales del Estado con IRPF foral no salen en el País Vasco ni en Navarra', () => {
    const foral = ESTADO.aids.filter((a) => a.notForal)
    expect(foral.map((a) => a.id)).toEqual(expect.arrayContaining(['deduccion-maternidad', 'minimo-descendientes']))
    for (const r of ['pais-vasco', 'navarra'] as const) for (const a of foral) expect(ids(aidsFor(home(r)).aids)).not.toContain(a.id)
    for (const a of foral) expect(ids(aidsFor(home('madrid')).aids)).toContain(a.id)
  })

  it('País Vasco: sin territorio histórico, se pide; con uno, solo las de su Diputación', () => {
    expect(aidsFor(home('pais-vasco')).askTerritory).toBe(true)
    expect(aidsFor(home('pais-vasco')).aids.some((a) => a.territory)).toBe(false)
    for (const t of ['alava', 'bizkaia', 'gipuzkoa'] as const) {
      const f = aidsFor(home('pais-vasco', t))
      expect(f.askTerritory).toBe(false)
      expect(f.aids.filter((a) => a.territory).every((a) => a.territory === t)).toBe(true)
    }
  })

  it('una familia andaluza: lo de la Junta y nada de Córdoba; el Cheque Bebé sigue para pintar lo apuntado', () => {
    const f = aidsFor(home('andalucia'))
    expect(ids(f.aids)).toContain('andalucia-deduccion-nacimiento')
    expect(ids(f.aids)).not.toContain('cheque-bebe-cordoba')
    expect(f.aids.some((a) => /Córdoba/.test([a.title, a.what, ...a.requirements, ...a.how, a.when].join(' ')))).toBe(false)
    expect(aidById('cheque-bebe-cordoba')?.retired).toBeTruthy()
  })
})

describe('Los tres territorios patrón: País Vasco, Madrid y Murcia (019)', () => {
  const foral = (t: string) => (a: AidGuide) => a.territory === t

  it('País Vasco sin territorio histórico: lo del Gobierno Vasco y ninguna ficha de Diputación', () => {
    const f = aidsFor(home('pais-vasco'))
    expect(ids(f.aids)).toContain('pais-vasco-ayuda-hijos')
    expect(f.aids.filter((a) => a.level === 'pais-vasco' && a.territory)).toEqual([])
    expect(ids(f.aids).some((id) => /^(alava|bizkaia|gipuzkoa)-/.test(id))).toBe(false)
  })

  it('País Vasco con Bizkaia: las de Bizkaia y ninguna de Álava ni Gipuzkoa', () => {
    const f = aidsFor(home('pais-vasco', 'bizkaia'))
    expect(ids(f.aids)).toEqual(expect.arrayContaining(['bizkaia-deduccion-descendientes', 'bizkaia-deduccion-cuidado-menores', 'pais-vasco-ayuda-hijos']))
    expect(f.aids.some(foral('alava')) || f.aids.some(foral('gipuzkoa'))).toBe(false)
    expect(ids(f.aids).some((id) => /^(alava|gipuzkoa)-/.test(id))).toBe(false)
    // Cada ficha foral, con la Diputación de su territorio en la etiqueta.
    for (const a of f.aids.filter(foral('bizkaia'))) expect(aidAuthority(a), a.id).toBe('Diputación Foral de Bizkaia')
  })

  it('País Vasco: las tres Diputaciones tienen las mismas deducciones, con sus ids', () => {
    const suffixes = (t: string) => AID_TERRITORIES['pais-vasco']!.aids.filter(foral(t)).map((a) => a.id.slice(t.length + 1)).sort()
    expect(suffixes('alava')).toEqual(suffixes('bizkaia'))
    expect(suffixes('gipuzkoa')).toEqual(suffixes('bizkaia'))
    for (const a of AID_TERRITORIES['pais-vasco']!.aids.filter((x) => x.territory)) expect(a.id.startsWith(`${a.territory}-`), a.id).toBe(true)
  })

  it('Madrid ve su ayuda de 500 € al mes', () => {
    const a = aidsFor(home('madrid')).aids.find((x) => x.id === 'madrid-ayuda-natalidad')
    expect(a?.amount).toMatch(/500\s€ al mes/)
    expect(a?.group).toBe('mes')
  })

  it('Murcia: el Estado y, de la Región, solo fichas de la renta', () => {
    const f = aidsFor(home('murcia'))
    const own = f.aids.filter((a) => a.level === 'murcia')
    expect(own.length).toBeGreaterThan(0)
    expect(own.every((a) => a.group === 'renta')).toBe(true)
    expect(f.aids.every((a) => a.level === 'espana' || a.level === 'murcia')).toBe(true)
    expect(AID_TERRITORIES.murcia?.procedures).toBeUndefined()
  })
})

describe('El contenido de las ayudas (019)', () => {
  it('ids únicos entre todos los territorios, y los de antes siguen (hay trámites guardados con ellos)', () => {
    expect(new Set(ids(AIDS)).size).toBe(AIDS.length)
    for (const id of ['cheque-bebe-cordoba', 'prestacion-nacimiento-1', 'prestacion-nacimiento-2', 'deduccion-maternidad', 'capi', 'andalucia-deduccion-nacimiento', 'minimo-descendientes', 'guarderia-maternidad', 'andalucia-ayuda-domestica', 'permiso-lactancia', 'corresponsabilidad-lactante', 'reduccion-jornada', 'permiso-parental', 'excedencia-cuidado', 'riesgo-lactancia', 'medicinas-gratis', 'escuela-infantil', 'autonomos-cuota-permiso', 'autonomas-vuelta', 'andalucia-autonomos-conciliacion', 'pago-unico-1000', 'andalucia-tercer-hijo'])
      expect(aidById(id), id).toBeDefined()
  })

  it.each(AIDS.map((a) => [a.id, a] as const))('%s: fuente con URL, en su fichero y sin nada sin verificar', (_, a) => {
    expect(a.infoUrl).toMatch(/^https:\/\//)
    expect(a.sources.length).toBeGreaterThan(0)
    for (const s of a.sources) expect(s.url).toMatch(/^https:\/\//)
    const text = [a.title, a.amount, ...(a.amounts ?? []), a.what, ...a.requirements, ...a.how, ...(a.documents ?? []), a.when, ...(a.notes ?? []), a.closed].join(' ')
    // La app no valora (D89): nunca «os corresponde» (salvo «ver si os corresponde», el simulador oficial).
    const banned = /NO VERIFICADO|(?<!si )os corresponde|podéis cobrar/i
    expect(['Os corresponde 100 €', 'podéis cobrar 500 €'].every((x) => banned.test(x)) && !banned.test('ver si os corresponde')).toBe(true)
    expect(text).not.toMatch(banned)
    if (a.level !== 'andalucia') expect(text).not.toMatch(/Córdoba/)
    if (a.territory) expect(a.level).toBe('pais-vasco')
  })

  it('cada territorio con su fecha de revisión, y en su clave', () => {
    expect(ESTADO.aidsReviewedAt).toMatch(/^2026-\d{2}-\d{2}$/)
    for (const [k, t] of Object.entries(AID_TERRITORIES)) {
      expect(t!.level).toBe(k)
      expect(t!.aidsReviewedAt).toMatch(/^2026-\d{2}-\d{2}$/)
      expect(t!.proceduresReviewedAt).toMatch(/^2026-\d{2}-\d{2}$/)
      for (const a of t!.aids) expect(a.level, a.id).toBe(k)
    }
  })
})

describe('Los trámites donde vive la familia (019)', () => {
  it('sin decir dónde vive, la plantilla general; con un territorio, su versión si la tiene', () => {
    expect(templateFor('registro-civil', home(null))?.id).toBe('registro-civil')
    expect(templateFor('una-que-no-existe', home('andalucia'))).toBeUndefined()
    for (const r of REGIONS) {
      const own = AID_TERRITORIES[r]?.procedures ?? {}
      for (const [id, o] of Object.entries(own)) expect(templateFor(id, home(r))).toMatchObject(o)
    }
  })

  it('la tarjeta sanitaria: en Andalucía enlaza al SAS; sin decir dónde vive, no lo nombra ni pone plazos', () => {
    const and = templateFor('tarjeta-sanitaria-pediatra', home('andalucia'))!
    expect(and.url).toMatch(/^https:\/\/www\.sspa\.juntadeandalucia\.es\/servicioandaluzdesalud\//)
    expect(and.url).not.toMatch(/dsalmeria/)
    const general = templateFor('tarjeta-sanitaria-pediatra', home(null))!
    const nombra = /SAS|Servicio Andaluz|Andaluc|juntadeandalucia/
    expect('Tarjeta sanitaria (SAS)').toMatch(nombra)
    expect(JSON.stringify(general)).not.toMatch(nombra)
    expect(general.regional).toBe(true)
    for (const id of ['tarjeta-sanitaria-pediatra', 'cribados-neonatales', 'visita-puerperal']) {
      expect(JSON.stringify(templateFor(id, home(null))), id).not.toMatch(nombra)
      expect(templateFor(id, home(null))?.deadlineDays, id).toBeUndefined()
    }
  })
})

describe('El permiso por nacimiento, según la fecha de nacimiento (RDL 42/2026)', () => {
  it('19 semanas a un nacido el 2026-11-25 y 20 a uno del 2026-11-26', () => {
    for (const id of ['prestacion-nacimiento-1', 'prestacion-nacimiento-2']) {
      const aid = aidById(id)!
      expect(amountFor(aid, { birthDate: '2026-11-25' }), id).toMatch(/\b19 semanas/)
      expect(amountFor(aid, { birthDate: '2026-11-26' }), id).toMatch(/\b20 semanas/)
      expect(amountFor(aid, { birthDate: '2027-03-01' }), id).toMatch(/\b20 semanas/)
    }
  })
})
