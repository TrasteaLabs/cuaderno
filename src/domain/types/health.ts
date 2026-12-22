import { visitKindLabel, visitKindNote } from '../labels'
import { hasMeasure, measurementFromStrings, sanityMeasurement } from './measurement'
import { medicationError } from './medication'
import type { TypeSpec } from './registry'

export const healthSpec: TypeSpec<'health'> = {
  type: 'health',
  label: 'Visita al médico',
  feminine: true,
  category: 'health',
  summarize: (e) => ({ title: e.data.title || visitKindLabel(e), subtitle: [visitKindNote(e), e.data.place].filter(Boolean).join(' · ') }),
  childTypes: ['measurement', 'vaccine', 'medication'],
  inTimeline: true,
  capture: [
    { kind: 'appointment', group: 'salud' },
    { kind: 'visit', group: 'salud' },
  ],
  validate(d) {
    const m = measurementFromStrings(d.measurement!)
    if (hasMeasure(m)) {
      const err = sanityMeasurement(m)
      if (err) return err
    }
    for (const line of (d.medications ?? []).filter((l) => l.data.name.trim())) {
      const err = medicationError(line.data, line.date, line.time)
      if (err) return `${line.data.name.trim()}: ${err.charAt(0).toLowerCase()}${err.slice(1)}`
    }
    return null
  },
}
