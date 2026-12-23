import { useEffect, useState } from 'react'
import { reducedMotion } from '../presence'
import { tokenMs } from '../motion'
import { tokenCurve, type Curve } from './curve'

/**
 * Arranque (encargo 001, H6; DISENO.md, «Movimiento y las clases de superficie»): al abrir la app en frío y a la vista, su
 * edad cuenta desde el último valor visto hasta el de hoy. El último valor se guarda en localStorage
 * (`cuaderno.boot.<clave>`), como el tema.
 *
 * - Sin valor anterior: `fade` (quien lo pinta lo funde).
 * - Igual que la última vez: `still`.
 * - Distinto: `count`, desde el anterior hasta el de ahora en `--dur-travel` (500 ms) con `--ease-out` tras 80 ms,
 *   como mucho 40 pasos (la cifra que viaja de Cristal 1.6, D27; encargo 012).
 * - Con «menos animaciones»: si ha cambiado (o no hay anterior), `fade`, que con ese ajuste dura `--dur-reduced`
 *   (150 ms); si no, `still`.
 * - Si no es un arranque en frío (volver de segundo plano, lo que se monta después): el valor y `still`.
 */

/** ms antes de empezar a contar: que la pantalla esté pintada y quieta. */
const DELAY = 80
const MAX_STEPS = 40
const PREFIX = 'cuaderno.boot.'

// El proceso acaba de arrancar. Es en frío si arrancó a la vista y no se ha ido a segundo plano desde entonces.
let startedVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden'
let leftOnce = false
let consumed = false

function onVisibility() {
  if (document.visibilityState === 'hidden') leftOnce = true
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)

/** Si estamos en la primera pintura tras arrancar el proceso, con la app a la vista. */
export function isColdStart(): boolean {
  return startedVisible && !leftOnce && !consumed
}

/** Solo para tests: como si el proceso acabara de arrancar. */
export function resetBootForTests({ visible }: { visible: boolean }) {
  startedVisible = visible
  leftOnce = false
  consumed = false
}

/** Los valores por los que pasa al contar (sin el de partida, con el final). Uno por unidad si caben; si no, 40. */
export function bootSteps(from: number, to: number, max = MAX_STEPS): number[] {
  const diff = to - from
  if (diff === 0) return []
  const n = Math.min(max, Math.abs(diff))
  const out: number[] = []
  // Repartidos por igual: la curva la ponen los tiempos (`bootTimes`), más seguidos al principio.
  for (let i = 1; i <= n; i++) out.push(i === n ? to : from + Math.round((diff * i) / n))
  return out
}

/**
 * Cuándo se enseña cada uno de `n` pasos para que la cifra recorra su camino en `ms` con `curve`: el paso i llega
 * cuando la curva ha hecho i/n del recorrido (el último, al acabar).
 */
export function bootTimes(n: number, ms: number, curve: Curve): number[] {
  const out: number[] = []
  for (let i = 1; i <= n; i++) {
    const goal = i / n
    let lo = 0
    let hi = 1
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2
      if (curve(mid) < goal) lo = mid
      else hi = mid
    }
    out.push(i === n ? ms : Math.round(hi * ms))
  }
  return out
}

function read(key: string): number | null {
  try {
    const v = localStorage.getItem(PREFIX + key)
    if (v == null) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

function write(key: string, value: number) {
  try {
    localStorage.setItem(PREFIX + key, String(value))
  } catch {
    // Sin almacenamiento (modo privado): la próxima vez será un fundido.
  }
}

type Mode = 'count' | 'fade' | 'still'

export function useBootCount(key: string, target: number): { value: number; mode: Mode } {
  const [start] = useState<{ mode: Mode; from: number }>(() => {
    const prev = read(key)
    if (!isColdStart()) return { mode: 'still', from: target }
    if (reducedMotion()) return prev === target ? { mode: 'still', from: target } : { mode: 'fade', from: target }
    if (prev == null) return { mode: 'fade', from: target }
    if (prev === target) return { mode: 'still', from: target }
    return { mode: 'count', from: prev }
  })
  const [shown, setShown] = useState(start.from)
  const [counting, setCounting] = useState(start.mode === 'count')

  // Lo pintado ya no es la primera vez: lo que se monte después no cuenta. Y se guarda lo que se ve.
  useEffect(() => {
    const t = window.setTimeout(() => (consumed = true), 0)
    return () => window.clearTimeout(t)
  }, [])
  useEffect(() => {
    write(key, target)
  }, [key, target])

  useEffect(() => {
    if (start.mode !== 'count') return
    const steps = bootSteps(start.from, target)
    const at = bootTimes(steps.length, tokenMs('--dur-travel'), tokenCurve('--ease-out'))
    const timers: number[] = []
    timers.push(
      window.setTimeout(() => {
        steps.forEach((v, i) =>
          timers.push(
            window.setTimeout(() => {
              setShown(v)
              if (i === steps.length - 1) setCounting(false)
            }, at[i]),
          ),
        )
      }, DELAY),
    )
    return () => timers.forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cuenta una vez, al arrancar; si el valor cambia luego, se enseña tal cual
  }, [])

  // Al terminar de contar, o si el valor cambia después (medianoche), manda el de ahora.
  return { value: counting ? shown : target, mode: start.mode }
}
