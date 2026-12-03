import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Para que algo salga como entró (D61): sigue montado mientras dura su animación de salida.
 * `mounted` dice si pintarlo y `leaving`, si ya se está yendo (para ponerle la clase de salida).
 * Se desmonta cuando terminan de verdad las transiciones de `refs` (ver `onExitEnd`), no a un tiempo
 * fijo; `onGone` avisa entonces a quien lo necesite (p. ej., para desmontar lo de fuera).
 */
export function usePresence(open: boolean, refs: RefObject<Element | null>[] = [], onGone?: () => void): { mounted: boolean; leaving: boolean } {
  const [mounted, setMounted] = useState(open)
  const gone = useRef(onGone)
  gone.current = onGone
  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    if (!mounted) return
    return onExitEnd(
      refs.map((r) => r.current),
      () => {
        setMounted(false)
        gone.current?.()
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir o cerrar; mounted, refs y onExitEnd se leen tal como están
  }, [open])
  return { mounted: open || mounted, leaving: !open && mounted }
}

/** «Menos animaciones»: la del sistema o la forzada en `<html data-motion="reduced">` (`__demo.motion`, encargo 001). */
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && (document.documentElement.dataset.motion === 'reduced' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * Llama a `done` cuando terminan las transiciones y animaciones que tienen ahora estos elementos (no
 * las de dentro: un esqueleto o un latido que se repite no acabaría nunca). Si no tienen ninguna
 * (también con «menos animaciones», con todas las duraciones a 0), enseguida. Las duraciones salen
 * del CSS: ningún número de aquí tiene que coincidir con los tokens. Devuelve cómo cancelarlo.
 */
export function onExitEnd(els: (Element | null | undefined)[], done: () => void): () => void {
  const live = els.filter((e): e is Element => !!e)
  let over = false
  const finish = () => {
    if (over) return
    over = true
    window.clearTimeout(net)
    done()
  }
  // `getAnimations` pone el estilo al día, así que ya incluye la salida recién puesta (también la de `nace.ts`).
  const running = live.every((e) => typeof e.getAnimations === 'function')
    ? live.flatMap((e) => e.getAnimations()).filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)))
    : null
  // Red de seguridad por si el navegador no avisa: lo que dice el CSS o lo que dura lo animado desde JS (con «menos
  // animaciones» el CSS dice 0, pero el fundido de `nace.ts` dura --dur-reduced), con un poco de margen.
  const css = Math.max(0, ...live.map(cssDuration), ...(running ?? []).map((a) => Number(a.effect?.getComputedTiming().endTime) - Number(a.currentTime ?? 0)))
  const net = window.setTimeout(finish, css > 0 ? css + 100 : 0)
  if (running) void Promise.allSettled(running.map((a) => a.finished)).then(finish)
  return () => {
    over = true
    window.clearTimeout(net)
  }
}

/** Lo más largo que dura una transición o animación de este elemento según su CSS, en ms (sin contar las infinitas). */
function cssDuration(el: Element): number {
  const s = getComputedStyle(el)
  const list = (v: string) => v.split(',').map((x) => (x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000) || 0)
  const longest = (dur: string, delay: string, skip: boolean[] = []) => {
    const d = list(dur)
    const w = list(delay)
    return Math.max(0, ...d.map((x, i) => (skip[i] ? 0 : x + w[i % w.length])))
  }
  const infinite = s.animationIterationCount.split(',').map((x) => x.trim() === 'infinite')
  const named = s.animationName.split(',').map((x) => x.trim() === 'none')
  return Math.max(
    longest(s.transitionDuration, s.transitionDelay),
    longest(
      s.animationDuration,
      s.animationDelay,
      named.map((none, i) => none || infinite[i % infinite.length]),
    ),
  )
}
