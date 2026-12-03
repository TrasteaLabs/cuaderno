import type { TypeView } from '../registry'
import { Text } from '../view'

export const dailyView: TypeView<'daily'> = { Body: ({ entry: e }) => <Text>{e.data.text}</Text> }
