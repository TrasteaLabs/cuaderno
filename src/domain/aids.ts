import { AID_TERRITORIES, ESTADO, FORAL_REGIONS, type AidGuide, type AidNote, type AidSet } from '../content/aids'
import type { Home } from './region'
import type { ChildData } from './types'

/** Lo que ve una familia en Ayudas (019): el Estado y su territorio, y qué le falta decir para ver más. */
export interface FamilyAids {
  /** Estado primero y después su territorio; nunca las retiradas ni las de otro territorio. */
  aids: AidGuide[]
  notes: AidNote[]
  /** Los niveles que se enseñan, para sus fechas de revisión y sus fuentes. */
  sets: AidSet[]
  /** No han dicho dónde viven: solo el Estado, con una línea que lleva a la Ficha. */
  askRegion: boolean
  /** País Vasco sin territorio histórico: las del Gobierno Vasco, y una línea que pide elegirlo para las forales. */
  askTerritory: boolean
}

export function aidsFor(home: Home): FamilyAids {
  const foral = !!home.region && FORAL_REGIONS.includes(home.region)
  const own = home.region ? AID_TERRITORIES[home.region] : undefined
  const state = ESTADO.aids.filter((a) => !a.retired && !(foral && a.notForal))
  const local = (own?.aids ?? []).filter((a) => !a.retired && (!a.territory || a.territory === home.territory))
  return {
    aids: [...state, ...local],
    notes: [...(ESTADO.notes ?? []), ...(own?.notes ?? [])],
    sets: own ? [ESTADO, own] : [ESTADO],
    askRegion: !home.region,
    askTerritory: home.region === 'pais-vasco' && !home.territory,
  }
}

/** La cifra para este niño: la de su fecha de nacimiento (la prevista, si no ha nacido) si cambia con ella. */
export function amountFor(aid: AidGuide, child: Pick<ChildData, 'birthDate'>): string {
  const b = child.birthDate
  const hit = aid.byBirth?.find((x) => (!x.from || b >= x.from) && (!x.to || b <= x.to))
  return keepMoney(hit?.amount ?? aid.amount)
}

/** Que un importe no se parta de línea entre la cifra y el euro («1.700 €»). */
export const keepMoney = (s: string) => s.replace(/(\d) €/g, '$1\u00a0€')
