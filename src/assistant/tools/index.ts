import type { Proposal } from '../../domain/spoken'
import type { Entry } from '../../domain/types'
import type { Card, Origin, ReadStore } from '../ask'
import { redactFicha } from '../ficha'
import type { ToolCall, ToolDef, ToolResult } from '../provider'
import { ArgsError, EMPTY, readArgs } from './args'
import { suggestActivityTool } from './activities'
import { proposeEntriesTool } from './entries'
import { foodsTool, suggestFoodTool } from './food'
import { guidesTool } from './guides'
import { growthTool } from './growth'
import { fichaCardTool, proposeFactTool } from './local'
import { photosTool } from './photos'
import { openPediatricianTool } from './pediatrician'
import { listRecordsTool, searchRecordsTool } from './records'
import { sleepDayTool, sleepPeriodTool } from './sleep'
import { vaccinesTool } from './vaccines'

/**
 * Las herramientas de solo lectura del cuaderno (plan del 005 › «Las herramientas», H13). Reciben un `ReadStore`,
 * así que escribir no compila; las cifras salen hechas de `src/domain/` (H14), y ninguna lee `ids` ni `insurance`
 * de la ficha (H28): además, `runTool` pasa su resultado por `redactFicha`. `guides`, `suggest_food` y
 * `suggest_activity` (P3) dan las guías de la app con su fuente. `propose_entries` (006 P2) tampoco escribe: prepara
 * una propuesta que la familia confirma en la tarjeta. `open_pediatrician` (P6) solo pide la fila que lleva al
 * resumen para el pediatra.
 */

export type ChildRecord = Entry<'child'>

export interface ToolContext {
  store: ReadStore
  child: ChildRecord
  now: Date
  fichaValues: string[]
}
/**
 * `origin`: de dónde sale lo que devuelve; `null` cuando no da datos: `propose_fact` (en el plan, «—») y una
 * herramienta del cuaderno que no encuentra nada («No hay nada apuntado»). Una búsqueda sin resultados no es «Del
 * cuaderno» (arreglos tras H31, pregunta 12): si nada más da datos, la respuesta es «Respuesta de IA, sin revisar».
 * `status`: lo que ve la familia mientras se ejecuta («Mirando sus medidas»). `proposal`: lo que propone apuntar
 * `propose_entries` (006 P2), que va a la app y no al modelo.
 */
export interface ToolOutput {
  content: unknown
  cards?: Card[]
  proposal?: Proposal
  origin: Origin | null
  status: string
}
export interface Tool {
  def: ToolDef
  /** `args` llega ya validado con `def.parameters` por `runTool` (solo las propiedades del esquema). */
  run(args: unknown, ctx: ToolContext): Promise<ToolOutput>
}

export const TOOLS: Tool[] = [
  listRecordsTool,
  searchRecordsTool,
  growthTool,
  vaccinesTool,
  sleepDayTool,
  sleepPeriodTool,
  foodsTool,
  photosTool,
  guidesTool,
  suggestFoodTool,
  suggestActivityTool,
  fichaCardTool,
  proposeFactTool,
  proposeEntriesTool,
  openPediatricianTool,
]

/** Lo que se enseña mientras se ejecuta cada una (antes de tener su salida). */
export const TOOL_STATUS: Record<string, string> = {
  list_records: 'Mirando el cuaderno',
  search_records: 'Buscando en el cuaderno',
  growth: 'Mirando sus medidas',
  vaccines: 'Mirando sus vacunas',
  sleep_day: 'Mirando su sueño',
  sleep_period: 'Mirando su sueño',
  foods: 'Mirando lo que ha probado',
  photos: 'Buscando sus fotos',
  guides: 'Mirando las guías',
  suggest_food: 'Buscando una idea de alimento',
  suggest_activity: 'Buscando ideas por edad',
  show_ficha_card: 'Abriendo la Ficha',
  propose_fact: 'Apuntando la propuesta',
  propose_entries: 'Preparando lo que habéis dicho',
  open_pediatrician: 'Preparando lo del pediatra',
}
export const statusOf = (name: string) => TOOL_STATUS[name] ?? 'Mirando el cuaderno'

const fail = (call: ToolCall, error: string): ToolResult => ({ callId: call.id, name: call.name, content: JSON.stringify({ error }), isError: true })

/** Valida los argumentos, ejecuta y devuelve el resultado ya sin números de la Ficha. Un fallo vuelve como error. */
export async function runTool(call: ToolCall, ctx: ToolContext): Promise<ToolResult & { output?: ToolOutput }> {
  const tool = TOOLS.find((t) => t.def.name === call.name)
  if (!tool) return fail(call, 'Esa herramienta no existe')
  const args = readArgs(tool.def.parameters, call.args)
  if (!args.ok) return fail(call, args.error)
  let output: ToolOutput
  try {
    output = await tool.run(args.value, ctx)
  } catch (e) {
    if (e instanceof ArgsError) return fail(call, e.message)
    throw e
  }
  return { callId: call.id, name: call.name, content: redactFicha(JSON.stringify(output.content), ctx.fichaValues), output }
}

/** Sin la ficha de la niña no hay nada que mirar: todas dicen «No hay nada apuntado» (sin ejecutarse). */
export function runWithoutChild(call: ToolCall): ToolResult & { output?: ToolOutput } {
  const tool = TOOLS.find((t) => t.def.name === call.name)
  if (!tool) return fail(call, 'Esa herramienta no existe')
  return { callId: call.id, name: call.name, content: JSON.stringify(EMPTY), output: { content: EMPTY, origin: null, status: statusOf(call.name) } }
}
