import { MedicationEntry } from '../../health/MedicationEntry'
import type { TypeView } from '../registry'

/** Su pauta, sus tomas y «Dada»: la hoja de la medicina, con sus hijas (las tomas). */
export const medicationView: TypeView<'medication'> = { Body: ({ entry, children }) => <MedicationEntry e={entry} children={children} /> }
