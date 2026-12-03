import { MeasurementPercentiles } from '../../growth/MeasurementPercentiles'
import type { TypeView } from '../registry'
import { Text } from '../view'

export const measurementView: TypeView<'measurement'> = {
  Body: ({ entry: e }) => (
    <>
      <MeasurementPercentiles m={e} />
      <Text>{e.data.note}</Text>
    </>
  ),
}
