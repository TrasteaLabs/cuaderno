import { useToday } from '../../ui/clock'
import { useChild, useSiblings } from '../child'
import { useNav } from '../router'
import { Row } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import { Icon } from '../../ui/icons/Icon'
import { to } from '../../domain/paths'
import { DailySection, useDailyData } from './DailySection'
import { ExpedienteHead, IdsCard, useHeadData } from './ExpedienteHead'
import { HealthSection, useHealthData } from './HealthSection'
import { NowSection, useNowData } from './NowSection'
import './expediente.css'
import { READ_FAILED } from '../../ui/text'

const loaded = <T,>(x: T | 'error' | null): T | null => (x && x !== 'error' ? x : null)

/**
 * Esta pantalla es su expediente, no un menú (N1, D68): arriba, lo que se pregunta en un mostrador (su foto, su
 * número para copiar, sus alergias); después, lo de ahora, su salud con contenido en cada fila (Salud ya no es
 * una pantalla intermedia) y su día a día. Ajustes, en el engranaje.
 *
 * Cada sección tiene su consulta, suscrita solo a sus tipos (03 §5): un cambio en el sueño no relee las
 * vacunas. Mientras alguna carga, solo la cabecera; después, todo de golpe, sin que nada empuje lo de abajo.
 */
export function ExpedienteScreen() {
  const child = useChild()
  const nav = useNav()
  const only = useSiblings().children.length <= 1
  const day = useToday()
  const head = useHeadData(child)
  const now = useNowData(child, day)
  const health = useHealthData(child, day)
  const daily = useDailyData(child, day)
  const failed = [head, now, health, daily].includes('error')
  const h = loaded(head)
  const n = loaded(now)
  const s = loaded(health)
  const d = loaded(daily)
  const ready = h && n && s && d

  return (
    <div className="expediente">
      <ExpedienteHead child={child} day={day} />
      <div className="screen__body expediente__body" aria-busy={(!ready && !failed) || undefined}>
        {failed ? (
          <p className="muted expediente__error" role="alert">
            No se ha podido leer su expediente. {READ_FAILED}
          </p>
        ) : (
          h &&
          n &&
          s &&
          d && (
            <>
              <IdsCard ids={h.ids} allergies={h.allergies} />
              <NowSection data={n} day={day} />
              <HealthSection data={s} child={child} day={day} />
              <DailySection data={d} child={child} day={day} />
              {/* Con un solo hijo, aquí se añade otro (017); con hermanos, desde la hoja de la foto. */}
              {only && (
                <Section kicker="La familia">
                  <ul className="list group">
                    <Row icon={<Icon name="add" size="md" />} title="Añadir otro hijo" onClick={() => nav.push(to.addChild)} />
                  </ul>
                </Section>
              )}
            </>
          )
        )}
      </div>
    </div>
  )
}
