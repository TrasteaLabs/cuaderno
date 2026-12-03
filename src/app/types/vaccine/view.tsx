import type { TypeView } from '../registry'
import { Facts, Text } from '../view'

export const vaccineView: TypeView<'vaccine'> = {
  Body: ({ entry: e }) => (
    <>
      <Facts items={[['Lote', e.data.lot], ['Dónde', e.data.place]]} />
      <Text>{e.data.text}</Text>
    </>
  ),
}
