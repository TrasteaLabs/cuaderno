// Convierte la investigación (docs/investigacion/*.json) en contenido de la app (src/content/*.json).
// Regla: lo marcado como «NO VERIFICADO» no entra en la app. Uso: node scripts/build-content.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'))
const write = (p, data) => writeFileSync(new URL(p, root), JSON.stringify(data, null, 1) + '\n')

const UNVERIFIED = /NO VERIFICADO/i

/** Quita frases que contienen «NO VERIFICADO» (separadas por punto o punto y coma). */
function stripUnverified(text) {
  if (!text || !UNVERIFIED.test(text)) return text
  return text
    .split(/(?<=[.;])\s+/)
    .filter((s) => !UNVERIFIED.test(s))
    .join(' ')
    .replace(/;\s*$/, '.')
    .trim()
}

function normStrength(s) {
  if (!s) return 'orientativo'
  if (/^consenso/i.test(s)) return 'consenso'
  if (/orientativo|poca evidencia/i.test(s)) return 'orientativo'
  if (/recomendaci/i.test(s)) return 'recomendacion'
  return 'orientativo'
}

function strengthBy(s) {
  const m = /recomendaci[oó]n de (.+)$/i.exec(s ?? '')
  return m ? m[1].trim() : undefined
}

function point(p) {
  if (UNVERIFIED.test(p.strength ?? '')) return null
  const text = stripUnverified(p.text)
  if (!text) return null
  return { text, sources: p.sourceIds ?? [], strength: normStrength(p.strength), by: strengthBy(p.strength) }
}

// ── Alimentación ───────────────────────────────────────────────────────────
{
  const a = read('docs/investigacion/alimentacion.json')
  const out = {
    reviewedAt: a.meta?.generated ?? '2026-10-08',
    sources: a.sources.map((s) => ({ id: s.id, org: s.org, title: s.title, url: s.url, date: s.date ?? null })),
    stages: a.stages.map((st) => ({
      id: st.id,
      fromMonths: st.fromMonths,
      toMonths: st.toMonths,
      title: st.title,
      points: st.points.map(point).filter(Boolean),
    })),
    avoid: a.avoid
      .filter((x) => !UNVERIFIED.test(x.strength ?? ''))
      .map((x) => ({
        food: x.food,
        untilMonths: x.untilMonths,
        reason: x.reason,
        note: stripUnverified(x.note) || undefined,
        sources: x.sourceIds,
        strength: normStrength(x.strength),
        by: strengthBy(x.strength),
      })),
    allergens: a.allergens.map((x) => ({ id: x.id, name: x.name })),
    foods: a.foodCatalog.map((f) => ({
      id: f.id,
      name: f.name,
      group: f.group,
      allergens: f.allergenIds ?? [],
      caution: stripUnverified(f.cautionNote) || undefined,
      cautionSources: f.cautionNote ? f.cautionSourceIds : undefined,
    })),
    reactions: {
      usualOnset: point(a.reactions.usualOnset),
      mildSigns: point(a.reactions.mildSigns),
      whatToDo: point(a.reactions.whatToDo),
      emergency: a.reactions.emergencyCall112.map(point).filter(Boolean),
    },
  }
  write('src/content/feeding.json', out)
  console.log('feeding.json', out.foods.length, 'alimentos,', out.stages.length, 'etapas')
}

// ── Alimentación: cómo ofrecer, preparar y conservar (A1) ─────────────────
{
  const a = read('docs/investigacion/alimentacion-ofrecer.json')
  const pt = (x) => (x && !UNVERIFIED.test(x.strength ?? '') ? { ...x, sources: x.sourceIds ?? [], sourceIds: undefined, strength: normStrength(x.strength), by: strengthBy(x.strength) } : null)
  const typeOf = {}
  for (const [type, ids] of Object.entries(a.foodTypes)) for (const id of ids) typeOf[id] = type
  const out = {
    reviewedAt: a.meta.generated,
    sources: a.sources.map((s) => ({ id: s.id, org: s.org, title: s.title, url: s.url, date: s.date ?? null })),
    forms: a.forms.map((f) => ({ id: f.id, label: f.label, ...pt(f) })),
    formNote: pt(a.formNote),
    types: Object.fromEntries(
      Object.entries(a.types).map(([id, t]) => [
        id,
        {
          label: t.label,
          prepare: pt(t.prepare),
          forms: Object.fromEntries(Object.entries(t.forms).map(([f, x]) => [f, { text: x.text, sources: x.sourceIds }])),
          pictos: t.pictos,
          storage: t.storage,
        },
      ]),
    ),
    typeOf,
    foodSafety: Object.fromEntries(Object.entries(a.foodSafety).map(([id, xs]) => [id, xs.map(pt).filter(Boolean)])),
    motives: Object.fromEntries(
      Object.entries(a.motives).map(([id, xs]) => [id, xs.map(([motive, text]) => ({ motive, text, ...(a.motivesCoveredByType.ids.includes(`${id}:${motive}`) ? { covered: true } : {}) }))]),
    ),
    storage: {
      cocinado: a.storage.cocinado.map(pt).filter(Boolean),
      arroz: a.storage.arroz.map(pt).filter(Boolean),
      raw: Object.fromEntries(Object.entries(a.storage.raw).map(([k, r]) => [k, { fridge: r.fridge, freezer: r.freezer, sources: r.sourceIds }])),
    },
    meal: a.meal.map(pt).filter(Boolean),
    allergens: { list: a.allergens.list, points: a.allergens.points.map(pt).filter(Boolean) },
    discrepancies: a.discrepancies.map((d) => ({ topic: d.topic, text: d.text, sources: d.sourceIds })),
  }
  write('src/content/feedingPrep.json', out)
  console.log('feedingPrep.json', Object.keys(out.typeOf).length, 'alimentos con tipo,', Object.keys(out.types).length, 'tipos')
}

// ── Sueño ──────────────────────────────────────────────────────────────────
{
  const s = read('docs/investigacion/sueno.json')
  const out = {
    reviewedAt: s.meta?.generated ?? '2026-10-08',
    sources: s.sources.map((x) => ({ id: x.id, org: x.org, title: x.title, url: x.url, date: x.date ?? null })),
    byAge: s.byAge.map((b) => ({
      fromMonths: b.fromMonths,
      toMonths: b.toMonths,
      label: b.label,
      totalHours: UNVERIFIED.test(b.totalHours?.strength ?? '') ? null : { min: b.totalHours.min, max: b.totalHours.max, sources: b.totalHours.sourceIds, strength: normStrength(b.totalHours.strength), note: stripUnverified(b.totalHours.note) || undefined },
      naps: b.naps ? point(b.naps) : null,
      nightWakings: b.nightWakings ? point(b.nightWakings) : null,
      notes: (b.notes ?? []).map(point).filter(Boolean),
    })),
    // Ninguna fuente oficial publica «ventanas de sueño»: se dice explícitamente y no se dan cifras.
    wakeWindowsNote: 'Las «ventanas de sueño» (cuánto tiempo despierta entre siestas) no aparecen en las guías de la AEP, la AAP, la AASM, la OMS, el NHS ni los CDC. Por eso la app no da cifras: muestra solo las de ella.',
    safeSleep: s.safeSleep.map(point).filter(Boolean),
    routines: s.routines.map(point).filter(Boolean),
    whenToConsult: s.whenToConsult.map(point).filter(Boolean),
  }
  write('src/content/sleep.json', out)
  console.log('sleep.json', out.byAge.length, 'tramos,', out.safeSleep.length, 'pautas de sueño seguro')
}

// ── Desarrollo: hitos por edad (D56) ───────────────────────────────────────
// Los indicadores de los CDC (lo que hace la mayoría, el 75 %, al llegar a cada edad), las ventanas
// motoras de la OMS y las sugerencias de hitos que son del desarrollo. Lo que no lo es (primer baño,
// primer viaje…) se queda fuera: son momentos. Tampoco el primer alimento (está en Alimentación).
{
  const d = read('docs/investigacion/desarrollo.json')
  const ok = (x) => !UNVERIFIED.test(x?.strength ?? '') && !UNVERIFIED.test(x?.text ?? '')
  const out = {
    reviewedAt: d.meta.verified ?? d.meta.generated,
    disclaimer: d.meta.disclaimer,
    // Sin la aclaración del inglés («by 2 months»), que sirve en la investigación y no en la pantalla.
    meaning: d.meta.checkpointMeaning.replace(/\s*\(en inglés[^)]*\)/, ''),
    areas: d.meta.areas,
    sources: d.sources.map((s) => ({ id: s.id, org: s.org, title: s.title, url: s.url, date: s.date ?? null })),
    checkpoints: d.checkpoints.filter(ok).map((c) => ({
      months: c.months,
      label: c.label,
      sources: c.sourceIds,
      strength: normStrength(c.strength),
      by: strengthBy(c.strength),
      items: c.items.filter((i) => !UNVERIFIED.test(i.text)).map((i) => ({ id: i.id, area: i.area, text: i.text })),
    })),
    motor: d.whoMotorWindows.filter(ok).map((w) => ({ id: w.id, name: w.name, p1: w.p1, median: w.median, p99: w.p99, sources: w.sourceIds })),
    suggestions: d.milestoneSuggestions
      .filter((m) => m.basis && m.id !== 'primer-alimento' && !UNVERIFIED.test(m.basis))
      .filter((m) => (m.checkpointIds ?? []).length || (m.whoMotorIds ?? []).length || m.typicalMonths != null || m.rangeMonths)
      .map((m) => ({ id: m.id, title: m.title, months: m.typicalMonths ?? null, range: m.rangeMonths ?? null, basis: m.basis, sources: m.sourceIds, checkpointIds: m.checkpointIds ?? [], motorIds: m.whoMotorIds ?? [] })),
    whenToConsult: ok(d.whenToConsult) ? { text: d.whenToConsult.text, sources: d.whenToConsult.sourceIds } : null,
  }
  write('src/content/development.json', out)
  console.log('development.json', out.checkpoints.length, 'edades,', out.checkpoints.reduce((n, c) => n + c.items.length, 0), 'indicadores,', out.suggestions.length, 'sugerencias')
}

// ── Juego: ideas por edad de 0 a 36 meses (010) ────────────────────────────
// Solo entran las ideas cuyas fuentes existen y que no llevan «NO VERIFICADO»; `unverified`, `where`,
// `accessed`, `primary` e `independent` se quedan en la investigación. Siempre salen los tramos de meta.bands.
{
  const j = read('docs/investigacion/juego.json')
  const known = new Set(j.sources.map((s) => s.id))
  const ok = (i) => !UNVERIFIED.test(i.text ?? '') && !UNVERIFIED.test(i.strength ?? '') && i.sourceIds.length > 0 && i.sourceIds.every((id) => known.has(id))
  const bands = j.meta.bands.map(([from, to]) => {
    const b = j.bands.find((x) => x.from === from && x.to === to)
    return { from, to, ideas: (b?.ideas ?? []).filter(ok).map((i) => ({ id: i.id, text: i.text, sources: i.sourceIds, strength: normStrength(i.strength) })) }
  })
  const used = new Set(bands.flatMap((b) => b.ideas.flatMap((i) => i.sources)))
  const out = {
    reviewedAt: j.meta.verified,
    sources: j.sources.filter((s) => used.has(s.id)).map((s) => ({ id: s.id, org: s.org, title: s.title, url: s.url, date: s.date ?? null })),
    bands,
  }
  write('src/content/play.json', out)
  console.log('play.json', out.bands.length, 'tramos,', out.bands.reduce((n, b) => n + b.ideas.length, 0), 'ideas,', out.sources.length, 'fuentes')
}
