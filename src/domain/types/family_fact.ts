import type { TypeSpec } from './registry'

/**
 * Un hecho de «Lo que sabe de vosotros» (005, H24): una línea que el asistente recibe con cada pregunta. Lo apunta el
 * asistente solo si la familia acepta su propuesta (`src/assistant/writes.ts`), y se edita en Ajustes › Asistente (P7).
 * No sale en el Diario, en Hoy, en el calendario ni en «+».
 */
export const familyFactSpec: TypeSpec<'family_fact'> = {
  type: 'family_fact',
  label: 'Lo que sabe de vosotros',
  category: 'other',
  summarize: (e) => ({ title: typeof e.data.text === 'string' && e.data.text.trim() ? e.data.text.trim() : 'Lo que sabe de vosotros' }),
}
