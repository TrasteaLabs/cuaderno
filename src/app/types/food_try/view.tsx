import { GuideBlock, GuideSource } from '../../guides/Guide'
import { useNav } from '../../router'
import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { SOURCES } from '../../../content/guides/model'
import { CATALOG } from '../../../domain/food'
import { foodGuide, PREP_REVIEWED_AT } from '../../../domain/foodPrep'
import { REACTION_LABEL } from '../../../domain/kinds'
import { to } from '../../../domain/paths'

export const foodTryView: TypeView<'food_try'> = {
  Body({ entry: e }) {
    const cat = CATALOG.find((f) => f.id === e.data.foodId)
    return (
      <>
        <Facts
          items={[
            ['Qué tal le sentó', e.data.reaction ? REACTION_LABEL[e.data.reaction] : 'Sin apuntar todavía'],
            ['¿Le gustó?', e.data.liked == null ? null : e.data.liked === 1 ? 'Sí' : e.data.liked === 0 ? 'Indiferente' : 'No'],
            ['Cómo lo tomó', e.data.form],
          ]}
        />
        <Text>{e.data.text}</Text>
        {cat && <FoodTryGuide foodId={cat.id} />}
      </>
    )
  },
}

/**
 * Nota de referencia en el detalle de un alimento probado (D29): la misma línea de seguridad que su
 * ficha, con sus fuentes y fecha, y el enlace a la ficha para lo demás. Antes era un texto antiguo
 * (`caution`) sin fuente.
 */
function FoodTryGuide({ foodId }: { foodId: string }) {
  const nav = useNav()
  const safety = foodGuide({ id: foodId }).safety
  const link = (
    <button className="link-btn" onClick={() => nav.push(to.food(foodId))}>
      Cómo ofrecérselo y prepararlo, en su ficha
    </button>
  )
  // Sin línea de seguridad propia no hay nada general que citar: basta el enlace a la ficha.
  if (!safety.length) return <div style={{ marginTop: 16 }}>{link}</div>
  return (
    <div style={{ marginTop: 16 }}>
      <GuideBlock
        footer={
          <GuideSource
            sources={[...new Set(safety.flatMap((l) => l.sources))].map((id) => SOURCES.get(id)).filter((s): s is NonNullable<typeof s> => !!s)}
            reviewedAt={PREP_REVIEWED_AT}
          />
        }
      >
        {safety.map((l) => (
          <p key={l.text} style={{ margin: '0 0 8px' }}>
            {l.text}
          </p>
        ))}
        {link}
      </GuideBlock>
    </div>
  )
}
