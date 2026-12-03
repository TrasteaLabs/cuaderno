import { useEffect, useState } from 'react'
import { today } from '../domain/dates'
import type { IsoDate } from '../domain/types'

/**
 * La hora y el día de una pantalla, al día. Bajo `<Activity>` una pestaña oculta para sus efectos (y con ellos sus
 * relojes) y, al volver a enseñarse, no se repinta por nada más: sin ponerse al día al montarse, Hoy seguiría con la
 * hora de cuando se ocultó hasta el siguiente tic, y el expediente o el Diario con el día de ayer pasada la medianoche.
 * También al volver la app desde el fondo (`visibilitychange`).
 */
function useOnShow(check: () => void, deps: unknown[]) {
  useEffect(() => {
    const first = setTimeout(check, 0)
    const onShow = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      clearTimeout(first)
      document.removeEventListener('visibilitychange', onShow)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- check solo lee el reloj y llama a un setState estable
  }, deps)
}

/** La hora, que se repinta cada `ms` (el cronómetro, «toca ahora»). */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  // Si acaba de leerse (al montar por primera vez), no se repinta por nada.
  const tick = () => setNow((prev) => (Date.now() - prev.getTime() < 1000 ? prev : new Date()))
  useOnShow(tick, [])
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** El día de hoy, que cambia a medianoche: sin repintar nada mientras sigue siendo el mismo día. */
export function useToday(): IsoDate {
  const [day, setDay] = useState(today)
  // El mismo texto: React no repinta.
  const check = () => setDay(today())
  useOnShow(check, [])
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const arm = () => {
      const n = new Date()
      const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1)
      t = setTimeout(() => {
        setDay(today())
        arm()
      }, next.getTime() - n.getTime())
    }
    arm()
    return () => clearTimeout(t)
  }, [])
  return day
}
