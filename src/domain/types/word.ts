import { wordShown } from '../words'
import type { TypeSpec } from './registry'

/** Desde qué edad se ofrece apuntar una palabra («+», Su desarrollo y Su voz). */
export const WORD_FROM_MONTHS = 9

export const wordSpec: TypeSpec<'word'> = {
  type: 'word',
  label: 'Palabra',
  feminine: true,
  category: 'memory',
  // «Palabra nueva: agua» · «la dice «aba» · Señalando el vaso».
  summarize: (e) => {
    const shown = wordShown(e.data)
    const said = shown !== e.data.word.trim() ? `la dice «${e.data.word.trim()}»` : null
    const subtitle = [said, e.data.context?.trim()].filter(Boolean).join(' · ')
    return { title: `Palabra nueva: ${shown}`, ...(subtitle ? { subtitle } : {}) }
  },
  inTimeline: true,
  capture: [{ kind: 'word', group: 'recuerdos', bornOnly: true, fromMonths: WORD_FROM_MONTHS }],
  validate: (d) => (d.data.word?.trim() ? null : 'Escribid la palabra'),
}
