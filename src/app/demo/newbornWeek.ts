import { classifySleep } from '../../domain/sleep'
import type { SleepData, SleepWake } from '../../domain/types'

/**
 * Una semana de recién nacida (encargo 013, bloque 1), para ver en «Cuaderno dev» lo que hacía que el sueño no
 * cuadrara: noches apuntadas en varios trozos, una noche entera con tres tomas de 40 min como despertares, el mismo
 * sueño apuntado en los dos móviles y un cronómetro de siesta parado tarde (9 h). Horas fijas, sin azar: los mismos
 * datos cada vez. Lo que aún no ha pasado no se apunta, y lo que está pasando queda en marcha.
 */

export const NEWBORN_AGE_DAYS = 21

/** Los días que se apuntan, hacia atrás desde hoy (la noche del primero termina el segundo). */
const DAYS = 7

const NAPS: [number, number, number, number][] = [
  [9, 0, 10, 30],
  [12, 0, 14, 0],
  [15, 30, 17, 0],
  [18, 30, 19, 15],
]
/** La noche en tres trozos (hora de empezar y de terminar, de la tarde a la mañana siguiente). */
const NIGHT_PIECES: [number, number, number, number][] = [
  [21, 50, 24 + 0, 40],
  [24 + 1, 20, 24 + 3, 50],
  [24 + 4, 30, 24 + 7, 20],
]

/** Día (hacia atrás) con la noche entera y sus tres tomas; con el sueño duplicado; con la siesta de 9 h. */
export const NEWBORN_FED_NIGHT = 1
export const NEWBORN_DUPLICATE = 2
export const NEWBORN_LONG_NAP = 3

export function newbornWeekSleeps(now: Date): SleepData[] {
  const out: SleepData[] = []
  const nowMs = now.getTime()
  const at = (back: number, h: number, m: number) => {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - back)
    d.setHours(h, m, 0, 0)
    return d
  }
  const add = (start: Date, end: Date, wakes?: SleepWake[]) => {
    if (start.getTime() > nowMs) return
    const running = end.getTime() > nowMs
    out.push({
      start: start.toISOString(),
      end: running ? null : end.toISOString(),
      kind: classifySleep(start, running ? null : end),
      wakes: running ? [] : (wakes ?? []),
    })
  }
  for (let back = DAYS; back >= 0; back--) {
    if (back < DAYS) {
      if (back === NEWBORN_LONG_NAP) {
        // El cronómetro de la siesta de mediodía se paró a las 21:00, sin corregir la hora.
        add(at(back, 9, 0), at(back, 10, 30))
        add(at(back, 12, 0), at(back, 21, 0))
      } else {
        for (const [h1, m1, h2, m2] of NAPS) add(at(back, h1, m1), at(back, h2, m2))
      }
      if (back === NEWBORN_DUPLICATE) add(at(back, 12, 5), at(back, 13, 55))
    }
    if (back === NEWBORN_FED_NIGHT) {
      // La noche en un solo registro, con tres tomas de 40 min apuntadas como despertares.
      const feed = (h: number): SleepWake => ({ start: at(back, h, 0).toISOString(), end: at(back, h, 40).toISOString(), what: ['toma'] })
      add(at(back, 22, 0), at(back, 24 + 7, 0), [feed(24 + 1), feed(24 + 3), feed(24 + 5)])
    } else if (back > 0) {
      for (const [h1, m1, h2, m2] of NIGHT_PIECES) add(at(back, h1, m1), at(back, h2, m2))
    } else {
      // Esta noche, solo lo que ya haya empezado.
      for (const [h1, m1, h2, m2] of NIGHT_PIECES) add(at(0, h1, m1), at(0, h2, m2))
    }
  }
  return out
}
