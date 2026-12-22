import { useId } from 'react'
import { Field } from '../ui/fields'
import { Icon } from '../ui/icons/Icon'
import { REGION_NAMES, REGIONS, TERRITORIES, type PlanId, type Territory } from '../domain/region'
import { TERRITORY_NAMES } from '../content/aids'

/**
 * Dónde vivís (018): la lista del alta y de la Ficha. Las comunidades por orden alfabético, Ceuta y Melilla, y
 * «Prefiero no decirlo», que deja el calendario común. Es el desplegable del sistema: veinte opciones no caben en chips.
 * `''`: sin elegir (en el alta se puede saltar, y entonces es el común).
 *
 * Con el País Vasco (019), y si se pasa `onTerritory`, debajo el territorio histórico: las deducciones son de cada
 * Diputación. Sin elegirlo se ven las del Gobierno Vasco.
 */
export function HomeField({
  value,
  onChange,
  label = '¿Dónde vivís?',
  hint,
  territory = '',
  onTerritory,
}: {
  value: PlanId | ''
  onChange: (v: PlanId) => void
  label?: string
  hint?: string
  territory?: Territory | ''
  onTerritory?: (t: Territory | '') => void
}) {
  const id = useId()
  return (
    <>
      <Field label={label} hint={hint} htmlFor={id}>
        <div className="select">
          <select id={id} className="input" data-empty={value === '' || undefined} value={value} onChange={(e) => onChange(e.target.value as PlanId)} aria-describedby={hint ? `${id}-hint` : undefined}>
            {value === '' && (
              <option value="" disabled>
                Elegid la comunidad
              </option>
            )}
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {REGION_NAMES[r]}
              </option>
            ))}
            <option value="comun">Prefiero no decirlo</option>
          </select>
          <Icon name="expand_more" size="md" className="select__icon" />
        </div>
      </Field>
      {value === 'pais-vasco' && onTerritory && (
        <Field label="Territorio histórico" hint="Para las deducciones forales." htmlFor={`${id}-t`}>
          <div className="select">
            <select id={`${id}-t`} className="input" data-empty={territory === '' || undefined} value={territory} onChange={(e) => onTerritory(e.target.value as Territory | '')}>
              <option value="">Sin indicar</option>
              {TERRITORIES.map((t) => (
                <option key={t} value={t}>
                  {TERRITORY_NAMES[t]}
                </option>
              ))}
            </select>
            <Icon name="expand_more" size="md" className="select__icon" />
          </div>
        </Field>
      )}
    </>
  )
}
