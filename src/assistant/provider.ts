/**
 * La interfaz común de los proveedores de IA (encargo 005, D87). Cada adaptador (`providers/`) traduce su API a
 * esto; el resto del asistente no sabe con quién habla. Los nombres y tipos son el contrato de `plan.md`.
 */

export type ProviderId = 'anthropic' | 'openai' | 'gemini' | 'fake'
export type Tier = 'fast' | 'deep'

export const PROVIDER_IDS: readonly ProviderId[] = ['anthropic', 'openai', 'gemini', 'fake']
export const isProviderId = (v: unknown): v is ProviderId => typeof v === 'string' && (PROVIDER_IDS as readonly string[]).includes(v)

/** Subconjunto de JSON Schema que entienden los tres proveedores: object, string, number, integer, boolean, enum, array. */
export interface JsonSchema {
  type?: 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array'
  description?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: (string | number)[]
  minimum?: number
  maximum?: number
  maxLength?: number
}

export interface ToolDef {
  name: string
  description: string
  parameters: JsonSchema
}
/** `args` ya leído del JSON; si no se puede leer, `{ _raw: string }`. */
export interface ToolCall {
  id: string
  name: string
  args: unknown
}
/** `content`: JSON en texto. */
export interface ToolResult {
  callId: string
  name: string
  content: string
  isError?: boolean
}

export type ChatMessage =
  | { role: 'user'; text: string }
  /** `raw`: lo que el adaptador necesita devolver tal cual (firmas de razonamiento de Claude y Gemini, ítems de razonamiento de OpenAI). */
  | { role: 'assistant'; text: string; toolCalls: ToolCall[]; raw?: unknown }
  | { role: 'tool'; results: ToolResult[] }

export interface ChatRequest {
  model: string
  system: string
  messages: ChatMessage[]
  tools: ToolDef[]
  maxOutputTokens: number
  apiKey: string
  signal: AbortSignal
}

export type StreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; call: ToolCall }
  /** `refused`: el modelo no ha querido responder (un rechazo de Claude, un bloqueo de seguridad de Gemini). */
  | { type: 'done'; stop: 'end' | 'tool_use' | 'max_tokens' | 'refused'; raw?: unknown }

export type ProviderErrorKind = 'no_key' | 'auth' | 'quota' | 'offline' | 'unavailable' | 'cut' | 'too_many_rounds' | 'bad_response' | 'refused' | 'aborted'

/**
 * Mensaje fijo por tipo: nunca lleva texto del proveedor ni la clave (H4). Lo que ve la familia lo escribe la
 * pantalla (P6) a partir de `kind`; esto es para registros y tests.
 */
const MESSAGES: Record<ProviderErrorKind, string> = {
  no_key: 'Falta la clave del proveedor o el asistente está apagado',
  auth: 'El proveedor ha rechazado la clave',
  quota: 'Sin saldo o con el tope de gasto alcanzado',
  offline: 'Sin conexión',
  unavailable: 'El proveedor no responde ahora',
  cut: 'La respuesta se ha cortado',
  too_many_rounds: 'Demasiadas vueltas para una sola pregunta',
  bad_response: 'Respuesta que no se entiende',
  refused: 'El modelo no ha dado respuesta (rechazo o respuesta vacía)',
  aborted: 'Parada',
}

export class ProviderError extends Error {
  // Sin propiedades en el constructor: el proyecto compila con `erasableSyntaxOnly`.
  readonly kind: ProviderErrorKind
  readonly status?: number
  constructor(kind: ProviderErrorKind, status?: number) {
    super(MESSAGES[kind])
    this.name = 'ProviderError'
    this.kind = kind
    this.status = status
  }
}

export interface Provider {
  id: ProviderId
  stream(req: ChatRequest): AsyncIterable<StreamEvent>
}

/**
 * `max_output_tokens` de cada nivel. El pensamiento del modelo gasta el mismo tope que el texto (Claude y Gemini): con
 * 1500, una lista de 30 alimentos se cortaba hacia el 13 (h23-oppo.md, 2.6.0). Es un techo, no un gasto: solo se paga
 * lo que el modelo escribe.
 */
export const MAX_OUTPUT_TOKENS: Record<Tier, number> = { fast: 4000, deep: 6000 }

/**
 * Cualquier fallo, como `ProviderError`, sin conservar su texto (puede llevar la clave o datos): `AbortError` →
 * `aborted`; `TypeError` de `fetch` → `offline`; lo demás → `bad_response`.
 */
export function toProviderError(e: unknown): ProviderError {
  if (e instanceof ProviderError) return e
  if (e instanceof Error && e.name === 'AbortError') return new ProviderError('aborted')
  if (e instanceof TypeError) return new ProviderError('offline')
  return new ProviderError('bad_response')
}

/**
 * Del estado HTTP al tipo de error (plan del 005). `quotaHint`: el adaptador dice si el cuerpo de un 429 habla
 * de saldo o de tope (cada proveedor lo escribe a su manera); sin pista, un 429 es de ritmo.
 */
export function statusKind(status: number, quotaHint = false): ProviderErrorKind {
  if (status === 401 || status === 403) return 'auth'
  if (status === 402) return 'quota'
  if (status === 429) return quotaHint ? 'quota' : 'unavailable'
  if (status >= 500) return 'unavailable'
  return 'bad_response'
}
