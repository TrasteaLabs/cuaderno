import { render, type RenderResult } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { memoryStore } from './memoryStore'
import { memoryFileStore } from '../store/files'
import { ServicesProvider, useLive, type Services } from '../app/services'
import { ChildProvider, listChildren } from '../app/child'
import { RouterProvider, ScreenContext } from '../app/router'
import { ResumingRouter } from '../app/App'
import { NotebookContext } from '../app/notebook'
import { SleepSheetProvider } from '../app/sleep/SleepSheet'
import { CaptureContext } from '../app/capture/context'
import { FeedbackProvider } from '../ui/feedback'
import { seedDemo } from '../app/demo/demoData'
import { addDays, today } from '../domain/dates'
import type { Entry } from '../domain/types'

/**
 * Un cuaderno en memoria con su niña, para montar pantallas en tests. `ageDays` cuenta desde hoy (la fecha
 * que haya fijado el test con `vi.setSystemTime`); con `born: false`, un `ageDays` negativo es lo que falta
 * para la fecha prevista. Con `demo`, el cuaderno de ejemplo de esa edad (`seedDemo`, sin fotos).
 */
export async function testServices(opts: { ageDays?: number; name?: string; born?: boolean; demo?: boolean; sex?: 'f' | 'm' | null } = {}): Promise<{ services: Services; child: Entry<'child'> }> {
  const { ageDays = 69, name = 'Lucía', born = true, sex = 'f' } = opts
  const store = await memoryStore()
  const mem = memoryFileStore()
  const files = Object.assign(mem, { clearAll: async () => mem.files.clear() })
  const services: Services = { notebook: 'prueba', store, files, sync: null }
  if (opts.demo) {
    const id = await seedDemo(store, { name, ageDays, sex, unborn: !born })
    return { services, child: (await store.get<'child'>(id))! }
  }
  const id = crypto.randomUUID()
  const birthDate = addDays(today(), -ageDays)
  const child = await store.create({ id, type: 'child', childId: id, date: birthDate, data: { name, sex, born, birthDate, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
  return { services, child }
}

/** La niña en vivo, como en la app: si un test la cambia («Ha nacido»), la pantalla se entera. */
function LiveChild({ fallback, children }: { fallback: Entry<'child'>; children: ReactNode }) {
  // El niño que se pasa, al día (017: con hermanos, no «el primero»).
  const { data } = useLive(async ({ store }) => ({ child: (await store.get<'child'>(fallback.id)) ?? null, all: await listChildren(store) }), [fallback.id], ['child'])
  const siblings = { children: data?.all ?? [fallback], switchTo: () => undefined }
  return (
    <ChildProvider child={data?.child ?? fallback} siblings={siblings}>
      {children}
    </ChildProvider>
  )
}

/**
 * Monta con todos los proveedores que una pestaña necesita (servicios, niña, enrutador, avisos, hoja del sueño,
 * Apuntar, cuaderno). Con `params`, como una pantalla apilada con los suyos (`/registro/:id` → `{ id }`). Con
 * `resume`, el enrutador de la app, que vuelve donde se estaba y lo guarda (`resume.ts`). Con `strict`, dentro de
 * `StrictMode`, como en `main.tsx` (los efectos se montan dos veces).
 */
export function renderScreen(ui: ReactNode, ctx: { services: Services; child: Entry<'child'> }, opts: { params?: Record<string, string>; resume?: boolean; strict?: boolean } = {}): RenderResult & { nav: () => string } {
  const Router = opts.resume ? ResumingRouter : RouterProvider
  const screen = opts.params ? <ScreenContext.Provider value={{ params: opts.params, active: true }}>{ui}</ScreenContext.Provider> : ui
  const tree = (
    <NotebookContext.Provider value={{ notebook: ctx.services.notebook, switchTo: () => undefined, resetDemo: async () => undefined }}>
      <ServicesProvider value={ctx.services}>
        <FeedbackProvider>
          <LiveChild fallback={ctx.child}>
            <Router>
              <SleepSheetProvider>
                <CaptureContext.Provider value={{ open: () => undefined }}>{screen}</CaptureContext.Provider>
              </SleepSheetProvider>
            </Router>
          </LiveChild>
        </FeedbackProvider>
      </ServicesProvider>
    </NotebookContext.Provider>
  )
  const result = render(opts.strict ? <StrictMode>{tree}</StrictMode> : tree)
  return Object.assign(result, { nav: () => window.location.hash })
}
