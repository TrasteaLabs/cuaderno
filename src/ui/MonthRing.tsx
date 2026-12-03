import type { ReactNode } from 'react'

/**
 * El anillo de su foto (encargo 001, «Arranque»): se llena hasta el próximo cumplemés (`monthProgress`) y, al abrir
 * en frío, avanza con la edad que cuenta. Va encima del aro de su foto, del mismo grosor; es decoración: lo dice
 * con palabras la línea de su edad. Estilos en base.css («Anillo del mes»).
 */
export function MonthRing({ progress, children }: { progress: number; children: ReactNode }) {
  const p = Math.min(1, Math.max(0, progress))
  return (
    <span className="month-ring">
      {children}
      <svg className="month-ring__arc" viewBox="0 0 72 72" aria-hidden focusable="false">
        {p > 0 && <circle cx="36" cy="36" r="35" pathLength="1" style={{ strokeDasharray: `${p} 1` }} />}
      </svg>
    </span>
  )
}
