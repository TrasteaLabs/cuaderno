import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { Facts } from '../view'
import { familyFactSpec } from '../../../domain/types/family_fact'

/**
 * Un hecho de «Lo que sabe de vosotros» (005, H24). Se añade y se edita en Ajustes › Asistente (P7), no con el
 * formulario común; desde su hoja solo se lee y se elimina con «Deshacer».
 */
export const familyFactModule: TypeModule<'family_fact'> = {
  spec: familyFactSpec,
  icon,
  view: {
    addedOn: true,
    editable: () => false,
    Body: ({ entry: e }) => <Facts items={[['Lo apuntó', e.data.author]]} />,
  },
}
