import { PROCEDURE_TEMPLATES, PROCEDURES_REVIEWED_AT, RETIRED_TEMPLATE_IDS, templateById, type ProcedureTemplate } from '../content/procedures'
import { AID_TERRITORIES, aidById } from '../content/aids'
import { homeOf, type Home } from './region'
import { monthBirthday } from './age'
import { addDays } from './dates'
import type { ChildData, Entry, IsoDate, ProcedureData, ProcedureStatus } from './types'

/**
 * Una plantilla tal como se hace donde vive la familia (019): la general con lo que cambia en su territorio
 * (`procedures` de su fichero). Un trámite de salud `regional` sin versión propia enlaza a su servicio de salud, si
 * está verificado, sin inventar plazos. Sin decir dónde viven, la general.
 */
export function templateFor(id: string | null | undefined, home: Home): ProcedureTemplate | undefined {
  const base = templateById(id)
  if (!base || !home.region) return base
  const t = AID_TERRITORIES[home.region]
  const own = t?.procedures?.[base.id]
  if (own) return { ...base, ...own }
  if (base.regional && t?.healthService) return { ...base, url: t.healthService.url, source: t.healthService.title }
  return base
}

/** La fecha de revisión de lo que se enseña: la de su territorio si tiene versión propia; si no, la general. */
export function procedureReviewedAt(id: string | null | undefined, home: Home): string {
  const t = home.region ? AID_TERRITORIES[home.region] : undefined
  return t && id && (t.procedures?.[id] || (templateById(id)?.regional && t.healthService)) ? t.proceduresReviewedAt : PROCEDURES_REVIEWED_AT
}

/** Plazo efectivo: el escrito a mano o, si no hay, el de la plantilla (o la ayuda) contado desde el nacimiento. */
export function effectiveDue(p: ProcedureData, child: ChildData): IsoDate | null {
  if (p.dueDate) return p.dueDate
  const aid = aidById(p.templateId)
  if (aid?.deadline) return aid.deadline
  const days = templateFor(p.templateId, homeOf({ data: child }))?.deadlineDays ?? aid?.deadlineDays
  if (days != null && child.born !== false) return addDays(child.birthDate, days)
  return null
}

/** Desde cuándo se puede pedir una ayuda que tiene edad mínima (la corresponsabilidad, a los 9 meses). */
export function aidOpensOn(aidId: string, child: ChildData): IsoDate | null {
  const aid = aidById(aidId)
  if (!aid?.fromMonths || child.born === false) return null
  return monthBirthday(child.birthDate, aid.fromMonths)
}

/** Si nació dentro del periodo de una convocatoria; `null` si la ayuda no tiene periodo o aún no ha nacido. */
export function bornInWindow(aidId: string, child: ChildData): boolean | null {
  const w = aidById(aidId)?.birthWindow
  if (!w || child.born === false) return null
  return child.birthDate >= w.from && child.birthDate <= w.to
}

/** Un trámite que sigue una ayuda (D48): sale en Papeles → Ayudas, no en Trámites. */
export const isAidProcedure = (p: Entry<'procedure'>) => !!aidById(p.data.templateId)

/** Trámites de plantillas retiradas (el VRS): se conservan, pero no se muestran ni avisan. */
export const isRetired = (p: Entry<'procedure'>) => !!p.data.templateId && RETIRED_TEMPLATE_IDS.includes(p.data.templateId)

export const STATUS_ORDER: ProcedureStatus[] = ['en_curso', 'pendiente', 'hecho', 'no_aplica']

/** Datos de un trámite nuevo creado desde una plantilla o desde una ayuda. */
export function procedureFromTemplate(templateId: string, status: ProcedureStatus = 'pendiente', home: Home = { region: null, territory: null }): ProcedureData {
  // El título, como se llama donde viven (019): «Tarjeta sanitaria y pediatra (SAS)» en Andalucía.
  const t = templateFor(templateId, home)
  const aid = t ? undefined : aidById(templateId)
  if (!t && !aid) throw new Error(`Plantilla desconocida: ${templateId}`)
  return {
    title: t?.title ?? aid!.title,
    category: t?.category ?? 'prestaciones',
    status,
    dueDate: null,
    templateId,
    documentIds: [],
    files: [],
    history: [{ status, at: new Date().toISOString() }],
  }
}

/** Plantillas de la fase «al nacer» y «primeros meses» que aún no se han añadido. */
export function missingStarterTemplates(existing: Entry<'procedure'>[]) {
  const have = new Set(existing.map((p) => p.data.templateId).filter(Boolean))
  // Los opcionales (seguro, mutualidad) no se insisten: aparecen en «Si os aplica».
  return PROCEDURE_TEMPLATES.filter((t) => t.phase !== 'cuando-haga-falta' && !t.optional && !have.has(t.id))
}

/** Un trámite está bloqueado si depende de otro de la lista que no está hecho. */
export function blockedBy(p: Entry<'procedure'>, all: Entry<'procedure'>[]): Entry<'procedure'>[] {
  const t = templateById(p.data.templateId)
  if (!t?.dependsOn?.length) return []
  return all.filter((o) => o.data.templateId && t.dependsOn!.includes(o.data.templateId) && o.data.status !== 'hecho' && o.data.status !== 'no_aplica')
}

/** Números de la Ficha (D57): cómo se llaman, y de qué trámite sale cada uno cuando se apunta su resultado. */
export const ID_LABELS = ['NUHSA (tarjeta sanitaria)', 'NUSS (Seguridad Social)', 'DNI', 'Pasaporte', 'Nº de inscripción del Registro Civil'] as const
const ID_FROM_TEMPLATE: Record<string, (typeof ID_LABELS)[number]> = {
  'tarjeta-sanitaria-pediatra': 'NUHSA (tarjeta sanitaria)',
  'alta-beneficiaria-ss': 'NUSS (Seguridad Social)',
  dni: 'DNI',
  pasaporte: 'Pasaporte',
  'registro-civil': 'Nº de inscripción del Registro Civil',
}

export interface FichaId {
  label: string
  value: string
  /** Si sale del resultado de un trámite (no está escrito en la Ficha). */
  procedureId?: string
}

/**
 * Los números de la Ficha (D57): los escritos en ella y, detrás, los resultados de los trámites que
 * dan uno (la tarjeta sanitaria, el NUSS, el DNI…), salvo que la Ficha ya tenga ese número. No se
 * copia nada: si se corrige el resultado del trámite, la Ficha lo enseña corregido.
 */
export function fichaIds(child: ChildData, procedures: Entry<'procedure'>[]): FichaId[] {
  const own: FichaId[] = child.ids.map((i) => ({ label: i.label, value: i.value }))
  const norm = (s: string) => s.trim().toLowerCase()
  const fromProcs: FichaId[] = []
  for (const p of procedures) {
    const label = p.data.templateId ? ID_FROM_TEMPLATE[p.data.templateId] : undefined
    const value = p.data.result?.trim()
    if (!label || !value || p.data.status === 'no_aplica') continue
    if (own.some((i) => norm(i.label) === norm(label) || norm(i.value) === norm(value))) continue
    if (fromProcs.some((i) => i.label === label)) continue
    fromProcs.push({ label, value, procedureId: p.id })
  }
  return [...own, ...fromProcs]
}
