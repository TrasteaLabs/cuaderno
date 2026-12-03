import type { ReactElement } from 'react'
import type { Picto } from '../domain/foodPrep'

/**
 * Pictogramas propios de cómo cortar o presentar un alimento (D23, D24). Dibujados a mano en SVG,
 * con los colores de los tokens (claro y oscuro), sin licencias de terceros y sin conexión. Cada uno
 * representa una instrucción verificada de feedingPrep.json; si cambia la instrucción, se revisa el
 * dibujo. La mano da la escala: la tira asoma del puño (NHS, AEP).
 */
const food = { fill: 'var(--c-food-soft)', stroke: 'var(--c-food)' }
const ink = { fill: 'none', stroke: 'var(--ink-2)' }
const base = { strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export function FoodPicto({ picto, size = 96, label }: { picto: Picto; size?: number; label?: string }) {
  return (
    <svg className="food-picto" width={size} height={size} viewBox="0 0 96 96" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g {...base}>{DRAW[picto]}</g>
    </svg>
  )
}

const DRAW: Record<Picto, ReactElement> = {
  // Una tira del tamaño de un dedo, inclinada, que asoma del puño (agarre palmar).
  tira: (
    <>
      <g transform="rotate(-32 48 52)">
        <rect x="38" y="6" width="22" height="56" rx="9" {...food} />
        <path d="M43 18h12M43 29h12" stroke="var(--c-food)" />
      </g>
      <path d="M20 62c0-7 5-12 12-12h30c7 0 12 5 12 12v8c0 9-7 16-16 16H36c-9 0-16-7-16-16z" fill="var(--paper-sunk)" stroke="var(--ink-2)" />
      <path d="M33 51v7M44 50v8M55 50v8M66 52v6" {...ink} />
      <path d="M22 70c10-3 22-2 32 4" {...ink} />
    </>
  ),
  // Fruta pequeña y redonda: cortada a lo largo, en cuartos.
  cuartos: (
    <>
      <ellipse cx="22" cy="48" rx="11" ry="16" {...food} />
      <path d="M22 30v36" stroke="var(--ink-2)" strokeDasharray="3 4" />
      <path d="M38 48h10M44 43l5 5-5 5" {...ink} />
      <path d="M62 30c-7 6-7 30 0 36z" {...food} />
      <path d="M66 30c7 6 7 30 0 36z" {...food} />
      <path d="M80 30c-7 6-7 30 0 36z" {...food} />
      <path d="M84 30c7 6 7 30 0 36z" {...food} />
    </>
  ),
  // Chafado con tenedor en un cuenco.
  chafado: (
    <>
      <path d="M14 50h62c-2 16-15 26-31 26S16 66 14 50z" fill="var(--surface)" stroke="var(--ink-2)" />
      <path d="M20 50c4-6 9-6 13-1 4-5 9-5 13 0 4-5 9-5 13 0 4-5 9-5 12 1z" {...food} />
      <path d="M84 12 64 44" {...ink} />
      <path d="M58 40l8 6M61 36l8 6M64 32l8 6" {...ink} />
    </>
  ),
  // Desmigado: lascas pequeñas.
  desmigado: (
    <>
      <path d="M20 40l12-6 6 9-11 5z" {...food} />
      <path d="M44 30l13 2-2 11-12-3z" {...food} />
      <path d="M66 38l12 4-4 10-11-4z" {...food} />
      <path d="M26 60l11-3 4 10-12 3z" {...food} />
      <path d="M50 54l12 1-1 11-12-2z" {...food} />
      <path d="M70 64l10 5-6 9-9-6z" {...food} />
    </>
  ),
  // Trocitos pequeños, con la medida.
  trocitos: (
    <>
      {[18, 38, 58].map((x) => (
        <rect key={`a${x}`} x={x} y="26" width="14" height="14" rx="4" {...food} />
      ))}
      {[28, 48, 68].map((x) => (
        <rect key={`b${x}`} x={x} y="46" width="14" height="14" rx="4" {...food} />
      ))}
      <path d="M28 72v6M42 72v6M28 75h14" {...ink} />
      <text x="48" y="79" fontSize="10" fill="var(--ink-3)" fontFamily="var(--font-ui)" fontWeight="700">
        ≤1,3 cm
      </text>
    </>
  ),
  // Molido muy fino.
  molido: (
    <>
      <path d="M14 72c10-26 24-36 34-36s24 10 34 36z" {...food} />
      {[
        [34, 60],
        [44, 52],
        [54, 62],
        [62, 54],
        [48, 66],
        [40, 66],
        [58, 46],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.6" fill="var(--c-food)" stroke="none" />
      ))}
    </>
  ),
  // Crema untada fina sobre otro alimento.
  untado: (
    <>
      <rect x="12" y="50" width="62" height="16" rx="6" fill="var(--paper-sunk)" stroke="var(--ink-2)" />
      <path d="M16 50c6-4 12 2 18-2s12 2 18-2 12 2 18 0" {...food} strokeWidth="4" fill="none" />
      <path d="M58 22l24 18" {...ink} />
      <path d="M58 22l-6 6 22 16" {...ink} />
    </>
  ),
  // A cucharadas: puré o gachas.
  cuchara: (
    <>
      <ellipse cx="34" cy="40" rx="20" ry="14" fill="var(--surface)" stroke="var(--ink-2)" />
      <path d="M22 40c4-6 20-6 24 0-4 5-20 5-24 0z" {...food} />
      <path d="M53 46l30 24" {...ink} strokeWidth="5" />
    </>
  ),
}
