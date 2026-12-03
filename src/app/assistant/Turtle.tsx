import { useId } from 'react'
import './assistant.css'

/**
 * La tortuga del asistente: el dibujo 1 · Asomada (005, diseno.md › «La tortuga»; maqueta
 * la maqueta de la tortuga apoyada del encargo 005, función `turtle1`). Se asoma por encima de un borde
 * horizontal (y = 58 en su caja de 84 × 62): por encima, la diana; por debajo solo asoman las aletas
 * (`--turtle-sink`). Cada pieza que se mueve va en su grupo, con su punto de giro en `assistant.css`; los estados son
 * transformaciones de esas piezas (solo `transform` y `opacity`), sin fotogramas ni librerías. Los colores, todos
 * `--turtle-*`. Es un dibujo: no se lee; el nombre lo pone quien la usa (`TurtlePerch`).
 */
export type TurtleState = 'idle' | 'thinking' | 'speaking' | 'resting' | 'listening' | 'celebrating'
export const TURTLE_STATES: readonly TurtleState[] = ['idle', 'thinking', 'speaking', 'resting', 'listening', 'celebrating']

export function Turtle({ state = 'idle', size = 1, mirror = false }: { state?: TurtleState; size?: 1 | 0.75; mirror?: boolean }) {
  // Cada tortuga con sus degradados y su recorte: dos en la misma página no se pisan.
  const u = useId().replace(/:/g, '')
  const sk = `t-sk-${u}`
  const sh = `t-sh-${u}`
  const clip = `t-ab-${u}`
  return (
    <span className="turtle" data-state={state} data-size={size === 1 ? undefined : String(size)} data-mirror={mirror ? '' : undefined}>
      <svg className="turtle__svg" viewBox="0 0 84 62" width={84 * size} height={62 * size} aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={sk} cx=".36" cy=".3" r=".8">
            <stop offset="0" style={{ stopColor: 'var(--turtle-skin-hi)' }} />
            <stop offset=".55" style={{ stopColor: 'var(--turtle-skin)' }} />
            <stop offset="1" style={{ stopColor: 'var(--turtle-skin-lo)' }} />
          </radialGradient>
          <radialGradient id={sh} cx=".34" cy=".22" r=".9">
            <stop offset="0" style={{ stopColor: 'var(--turtle-shell-hi)' }} />
            <stop offset=".6" style={{ stopColor: 'var(--turtle-shell)' }} />
            <stop offset="1" style={{ stopColor: 'var(--turtle-shell-lo)' }} />
          </radialGradient>
          {/* Lo de debajo del borde se recorta: sobre el cristal de una tarjeta no se transparenta la parte de abajo. */}
          <clipPath id={clip}>
            <rect x="-20" y="-20" width="124" height="78" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <g className="t-shellg">
            <ellipse className="t-rim" cx="58" cy="42" rx="24" ry="21" />
            <ellipse cx="58" cy="42.5" rx="21.2" ry="18.4" fill={`url(#${sh})`} />
            <path className="t-plate" d="M53 33 59 29 65 33 65 40 59 44 53 40Z M59 29V24.5 M65 33 70.5 30 M65 40 71 43 M59 44V49" />
          </g>
          <ellipse cx="44" cy="52" rx="13" ry="9" fill={`url(#${sk})`} />
          <g className="t-head">
            <ellipse className="t-edge" cx="33" cy="31" rx="19" ry="17.5" fill={`url(#${sk})`} />
            <ellipse className="t-freckle" cx="37" cy="17.5" rx="2" ry="1.3" />
            <ellipse className="t-freckle" cx="42.5" cy="20.5" rx="1.4" ry="1" />
            <ellipse className="t-cream" cx="31.5" cy="39.8" rx="11.5" ry="7.2" />
            <ellipse className="t-cheek" cx="20.2" cy="37.6" rx="3.4" ry="2.2" />
            <ellipse className="t-cheek" cx="43.2" cy="37.6" rx="3.4" ry="2.2" />
            <g className="t-eyes-open">
              <g className="t-pupils">
                <ellipse className="t-eye" cx="25" cy="30.5" rx="2.5" ry="3" />
                <ellipse className="t-eye" cx="39" cy="30.5" rx="2.5" ry="3" />
                <circle className="t-shine" cx="25.9" cy="29.3" r=".85" />
                <circle className="t-shine" cx="39.9" cy="29.3" r=".85" />
              </g>
            </g>
            <g className="t-eyes-closed">
              <path className="t-line" d="M22.4 31.2q2.6 2 5.2 0M36.4 31.2q2.6 2 5.2 0" />
            </g>
            <path className="t-line t-mouth" d="M28.7 40.4q2.8 2.1 5.6 0" />
            <ellipse className="t-eye t-talk" cx="31.5" cy="41.2" rx="2.5" ry="1.9" />
          </g>
        </g>
        {/* La sombra de contacto y las aletas, que pisan el borde y no se mueven. */}
        <ellipse className="t-shade" cx="36" cy="58.6" rx="25" ry="2" />
        <ellipse className="t-edge" cx="23" cy="57.2" rx="8.6" ry="4.4" transform="rotate(-10 23 57.2)" fill={`url(#${sk})`} />
        <ellipse className="t-edge" cx="45" cy="57.4" rx="8.6" ry="4.4" transform="rotate(8 45 57.4)" fill={`url(#${sk})`} />
      </svg>
    </span>
  )
}
