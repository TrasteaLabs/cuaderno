import { parseWeight } from '../editor/save'
import { parseDecimal } from '../../ui/fields'
import { isBirthMeasurement } from '../timeline/buildTimeline'
import type { ChildData, Entry } from '../../domain/types'
import type { Store } from '../../store/records'

/** La foto al nacer. En los cuadernos anteriores a tenerla aparte, era la de perfil. */
export function birthPhotoOf(c: ChildData): string | null {
  return c.birthPhotoFileId !== undefined ? c.birthPhotoFileId : (c.photoFileId ?? null)
}

export interface BirthForm {
  date: string
  time: string
  weight: string
  length: string
  head: string
  place: string
  photo: string[]
}

/**
 * Registra el nacimiento: fecha real, datos al nacer y foto. Las medidas al nacer se guardan
 * también como medida (para las curvas de crecimiento).
 */
export async function saveBirth(store: Store, child: Entry<'child'>, f: BirthForm): Promise<void> {
  const weightKg = parseWeight(f.weight)
  const lengthCm = parseDecimal(f.length)
  const headCm = parseDecimal(f.head)
  await store.batch(async (tx) => {
    await store.update<'child'>(
      child.id,
      {
        date: f.date,
        time: f.time || null,
        data: {
          ...child.data,
          born: true,
          birthDate: f.date,
          birthTime: f.time || null,
          birthPlace: f.place.trim() || undefined,
          birthWeightKg: weightKg,
          birthLengthCm: lengthCm,
          birthHeadCm: headCm,
          // La primera foto es la del nacimiento y, de entrada, también la de perfil.
          photoFileId: f.photo[0] ?? child.data.photoFileId ?? null,
          birthPhotoFileId: f.photo[0] ?? null,
        },
      },
      tx,
    )
    const existing = (await store.list<'measurement'>({ types: ['measurement'], childId: child.id }, tx)).find((m) => isBirthMeasurement(m, child))
    if (existing) await store.markDeleted(existing.id, tx)
    if (weightKg != null || lengthCm != null || headCm != null) {
      await store.create({ type: 'measurement', childId: child.id, date: f.date, time: f.time || null, data: { weightKg, lengthCm, headCm, position: 'lying', note: 'Al nacer' } }, tx)
    }
  }, ['child', 'measurement'])
}
