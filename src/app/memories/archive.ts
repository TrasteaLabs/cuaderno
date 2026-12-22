import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { formatAge } from '../../domain/age'
import { formatLongDate, today } from '../../domain/dates'
import { chapterLabel, isLetter, isMemory, isSealed, memoryFields, memoryFiles, monthLabel, monthOf, ofAge, type MemoryEntry } from '../../domain/memories'
import { INTERVIEW_QUESTIONS } from '../../content/memoryPrompts'
import { dailyDays } from '../../domain/daily'
import type { AnyEntry, Entry, FileMeta } from '../../domain/types'
import { ofChild } from '../../domain/household'
import { mediaPath, type FileStore } from '../../store/files'
import type { Store } from '../../store/records'
import { isAudio, isImage, isVideo } from '../../store/media'

/**
 * «Su archivo» (D32, M7): una carpeta que se abre sin Cuaderno. Fotos, vídeos y grabaciones con la
 * fecha y la edad en el nombre, una página `index.html` con su libro y los datos en JSON. Todo en un
 * ZIP cifrado con AES-256 (se abre con 7-Zip) que crea el plugin nativo `Archive`.
 */

export interface ArchiveEntry {
  name: string
  /** Ruta dentro de la carpeta de la app (fotos, vídeos…). */
  src?: string
  /** Contenido de texto (la página, los datos). */
  text?: string
}

interface ArchivePlugin {
  create(o: { fileName: string; password: string; root: string; entries: ArchiveEntry[] }): Promise<{ uri: string; size: number }>
  addListener(event: 'progress', fn: (p: { done: number; total: number }) => void): Promise<PluginListenerHandle>
}

const Archive = registerPlugin<ArchivePlugin>('Archive')

/** Texto apto para un nombre de archivo y para enlazarlo desde la página («#» cortaría la dirección), cortado en una palabra entera. */
const clean = (s: string, max = 70) => {
  const t = s.replace(/[\\/:*?"<>|#\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > max / 2 ? cut.slice(0, space) : cut).replace(/[ ·,.]+$/, '')
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Qué entra en su archivo: lo suyo, salvo lo marcado «Solo para nosotros» y las cartas aún cerradas. */
function archiveRecords(records: AnyEntry[], day = today()): AnyEntry[] {
  return records.filter((r) => !(isMemory(r) && memoryFields(r).private) && !isSealed(r, day))
}

/** Título breve de un recuerdo para el nombre de su archivo. */
function titleOf(e: MemoryEntry): string {
  if (e.type === 'monthly') return 'foto del mes'
  if (e.type === 'milestone') return e.data.title
  if (e.type === 'interview') return `entrevista ${ofAge(e.data.age, 'de los')}`
  return e.data.title || (e.data.text ?? '').split('\n')[0] || (e.data.letter ? 'carta' : 'momento')
}

/** Lista de archivos del ZIP y la página índice. Pura: se prueba sin móvil. */
export function buildArchive(child: Entry<'child'>, records: AnyEntry[], files: FileMeta[], appVersion: string, day = today()): { entries: ArchiveEntry[]; media: number; bytes: number } {
  const birth = child.data.birthDate
  // Su archivo (017): lo suyo y lo de la casa (los contactos), nada de sus hermanos.
  const kept = archiveRecords(ofChild(records, child.id), day)
  const memories = kept.filter(isMemory).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.time ?? '').localeCompare(b.time ?? ''))
  const byId = new Map(files.map((f) => [f.id, f]))
  const used = new Set<string>()
  const pathOf = new Map<string, string>()
  const entries: ArchiveEntry[] = []
  let bytes = 0

  const folderOf = (date: string | null) => {
    if (!date || date < birth) return 'Antes de nacer'
    const y = Math.floor(monthOf(birth, date) / 12)
    return `Año ${String(y + 1).padStart(2, '0')} · ${chapterLabel(y).replace('Su ', 'su ')}`
  }

  for (const e of memories) {
    for (const id of memoryFiles(e)) {
      const f = byId.get(id)
      if (!f || pathOf.has(id) || !(isImage(f) || isVideo(f) || isAudio(f))) continue
      const date = e.date ?? '0000-00-00'
      // La foto del mes lleva su mes («3 meses»), aunque se hiciera unos días antes o después.
      const age = e.type === 'monthly' ? monthLabel(e.data.month) : e.date && e.date >= birth ? formatAge(birth, e.date) : 'antes de nacer'
      const base = clean(`${date} · ${age} · ${titleOf(e)}`)
      let name = `${folderOf(e.date)}/${base}.${f.ext}`
      for (let k = 2; used.has(name); k++) name = `${folderOf(e.date)}/${base} (${k}).${f.ext}`
      used.add(name)
      pathOf.set(id, name)
      entries.push({ name, src: mediaPath(f.id, f.ext) })
      bytes += f.size
    }
  }

  // Su primer mes, día a día (P-04): en su carpeta, con el día en el nombre.
  const dailies = [...dailyDays(kept.filter((r): r is Entry<'daily'> => r.type === 'daily' && !memoryFields(r).private))].sort((a, b) => a[0] - b[0])
  for (const [n, e] of dailies) {
    for (const id of e.data.files) {
      const f = byId.get(id)
      if (!f || pathOf.has(id) || !(isImage(f) || isVideo(f))) continue
      const folder = `${folderOf(e.date)}/Su primer mes`
      const base = clean(`${e.date ?? '0000-00-00'} · día ${n}`)
      let name = `${folder}/${base}.${f.ext}`
      for (let k = 2; used.has(name); k++) name = `${folder}/${base} (${k}).${f.ext}`
      used.add(name)
      pathOf.set(id, name)
      entries.push({ name, src: mediaPath(f.id, f.ext) })
      bytes += f.size
    }
  }

  const index = indexHtml(child, memories, byId, pathOf, day, dailies)
  const data = JSON.stringify({ app: 'Cuaderno', version: appVersion, exportedAt: new Date().toISOString(), child: child.data, records: kept, files: files.filter((f) => pathOf.has(f.id)).map((f) => ({ ...f, path: pathOf.get(f.id) })) }, null, 1)
  const readme = [
    `El archivo de ${child.data.name}`,
    '',
    `Creado con Cuaderno ${appVersion} el ${formatLongDate(day)}.`,
    '',
    '- Abrid «index.html» con cualquier navegador: es su libro, mes a mes.',
    '- Las fotos, los vídeos y las grabaciones están en las carpetas de cada año, con la fecha y su edad en el nombre.',
    '- «datos.json» tiene todo lo apuntado, por si algún día se pasa a otra aplicación.',
  ].join('\n')
  return { entries: [{ name: 'index.html', text: index }, { name: 'LEEME.txt', text: readme }, { name: 'datos.json', text: data }, ...entries], media: pathOf.size, bytes }
}

function indexHtml(child: Entry<'child'>, memories: MemoryEntry[], files: Map<string, FileMeta>, pathOf: Map<string, string>, day: string, dailies: [number, Entry<'daily'>][] = []): string {
  const birth = child.data.birthDate
  const groups: { key: string; title: string; items: MemoryEntry[] }[] = []
  for (const e of memories) {
    const n = e.date ? monthOf(birth, e.date) : -1
    const key = String(n)
    let g = groups.find((x) => x.key === key)
    if (!g) groups.push((g = { key, title: monthLabel(n), items: [] }))
    g.items.push(e)
  }
  const media = (e: MemoryEntry) =>
    memoryFiles(e)
      .map((id) => {
        const f = files.get(id)
        const p = pathOf.get(id)
        if (!f || !p) return ''
        const src = encodeURI(p)
        const caption = memoryFields(e).captions?.[id]
        const el = isImage(f) ? `<img src="${src}" alt="${esc(caption ?? titleOf(e))}" loading="lazy">` : isVideo(f) ? `<video src="${src}" controls preload="metadata"></video>` : `<audio src="${src}" controls preload="none"></audio>`
        return `<figure>${el}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`
      })
      .join('')
  const item = (e: MemoryEntry) => {
    const f = memoryFields(e)
    const when = [e.date ? formatLongDate(e.date) : '', e.date && e.date >= birth ? formatAge(birth, e.date) : '', f.author ?? ''].filter(Boolean).join(' · ')
    const title = e.type === 'monthly' ? 'Foto del mes' : titleOf(e)
    let body = ''
    if (e.type === 'interview') {
      body = `<dl>${INTERVIEW_QUESTIONS.map((q) => {
        const a = e.data.answers.find((x) => x.questionId === q.id)
        return a?.text ? `<dt>${esc(q.text)}</dt><dd>${esc(a.text)}</dd>` : ''
      }).join('')}</dl>`
    } else if (e.data.text) body = `<p class="text">${esc(e.data.text)}</p>`
    const people = f.people?.length ? `<p class="meta">Con ${esc(f.people.join(', '))}${f.place ? ` · ${esc(f.place)}` : ''}</p>` : f.place ? `<p class="meta">${esc(f.place)}</p>` : ''
    return `<article class="${e.type}${isLetter(e) ? ' letter' : ''}"><h3>${esc(title)}</h3><p class="meta">${esc(when)}</p>${people}${media(e)}${body}</article>`
  }
  // Su primer mes, día a día: una cuadrícula con la foto de cada día, detrás de su primer mes.
  const dayCells = dailies
    .map(([n, e]) => {
      const id = e.data.coverFileId && e.data.files.includes(e.data.coverFileId) ? e.data.coverFileId : e.data.files.find((x) => files.get(x) && isImage(files.get(x)!))
      const p = id ? pathOf.get(id) : undefined
      return p && isImage(files.get(id!)!) ? `<figure><img src="${encodeURI(p)}" alt="Día ${n}" loading="lazy"><figcaption>Día ${n}</figcaption></figure>` : ''
    })
    .join('')
  const dailySection = dayCells ? `<section><h2>Su primer mes, día a día</h2><div class="days">${dayCells}</div></section>` : ''
  const sections = groups.map((g) => `<section><h2>${esc(g.title)}</h2>${g.items.map(item).join('\n')}</section>`)
  const firstMonth = groups.findIndex((g) => g.key === '0')
  if (dailySection) sections.splice(firstMonth >= 0 ? firstMonth + 1 : 0, 0, dailySection)
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>El cuaderno de ${esc(child.data.name)}</title>
<style>
:root{--paper:#f3f5f4;--ink:#1f332a;--ink2:#4c5c54;--accent:#2f5a3d;--memory:#985033}
@media (prefers-color-scheme:dark){:root{--paper:#131917;--ink:#e6eee9;--ink2:#b3c1b9;--accent:#a8d0b3;--memory:#e3a184}}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 Georgia,'Times New Roman',serif}
main{max-width:760px;margin:0 auto;padding:32px 20px 80px}
h1{font-size:44px;line-height:1.1;margin:0 0 4px}h2{font-size:30px;margin:56px 0 4px;color:var(--accent)}
h3{font-size:22px;margin:0 0 2px}.meta{color:var(--ink2);font:14px/1.4 system-ui,sans-serif;margin:0 0 10px}
article{margin:28px 0;padding-top:20px;border-top:1px solid rgba(127,127,127,.25)}
figure{margin:12px 0}img,video{max-width:100%;border-radius:8px;display:block}audio{width:100%}
figcaption{font:14px/1.4 system-ui,sans-serif;color:var(--ink2);margin-top:6px}.text{white-space:pre-wrap}
.letter .text{font-style:italic}.milestone h3{color:var(--memory)}dt{font-weight:bold;margin-top:10px}dd{margin:0}
.days{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin-top:16px}.days figure{margin:0}.days img{aspect-ratio:1;object-fit:cover;width:100%}
</style></head><body><main>
<h1>${esc(child.data.name)}</h1>
<p class="meta">Nació el ${esc(formatLongDate(birth))}. Archivo creado el ${esc(formatLongDate(day))}.</p>
${sections.join('\n')}
</main></body></html>`
}

/** Nombre del ZIP: «archivo-leo-2027-10-26.zip». */
export function archiveFileName(name: string, d = new Date()): string {
  const slug = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cuaderno'
  return `archivo-${slug}-${d.toISOString().slice(0, 10)}.zip`
}

export const archiveAvailable = () => Capacitor.isNativePlatform()

/** Crea el ZIP en el móvil y abre «Compartir» para guardarlo (Drive, el ordenador…). */
export async function saveArchive(o: {
  store: Store
  files: Pick<FileStore, 'exists' | 'nativeUri'>
  child: Entry<'child'>
  password: string
  root: string
  appVersion: string
  onProgress: (done: number, total: number) => void
  /** Mientras se traen de Drive los originales que no están en el móvil (D40). */
  onFetch?: (done: number, total: number) => void
}): Promise<{ size: number }> {
  const records = await o.store.list({ includeDeleted: false })
  const files = await o.store.listFiles()
  const { entries } = buildArchive(o.child, records, files, o.appVersion)
  // El ZIP se escribe en Android leyendo cada archivo de la carpeta de la app: lo que solo está en
  // Drive se trae antes (y se vuelve a liberar en la siguiente sincronización).
  const missing: string[] = []
  for (const e of entries) if (e.src && !(await o.files.exists(e.src))) missing.push(e.src)
  for (let i = 0; i < missing.length; i++) {
    o.onFetch?.(i, missing.length)
    await o.files.nativeUri(missing[i])
  }
  const handle = await Archive.addListener('progress', (p) => o.onProgress(p.done, p.total))
  try {
    const res = await Archive.create({ fileName: archiveFileName(o.child.data.name), password: o.password, root: o.root, entries })
    const { Share } = await import('@capacitor/share')
    await Share.share({ title: `El archivo de ${o.child.data.name}`, files: [res.uri], dialogTitle: 'Guardar su archivo en…' })
    return { size: res.size }
  } finally {
    await handle.remove()
  }
}
