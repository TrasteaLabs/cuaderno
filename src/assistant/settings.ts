import type { Store } from '../store/records'
import { keyTail } from './key'
import { isProviderId, type ProviderId } from './provider'

/**
 * Los ajustes del asistente, de cada aparato (H3): viven en la tabla `meta`, que no viaja por Drive, igual que la
 * frase de paso de las copias. La clave también (plan del 005, «La clave»: por aparato, no viaja). Este archivo
 * lo leen `Shell` y Ajustes, así que no carga proveedores, herramientas ni `ask.ts` (`layers.test.ts`).
 */

export type MetaStore = Pick<Store, 'getMeta' | 'setMeta'>

export interface AssistantSettings {
  enabled: boolean
  provider: ProviderId | null
  /** La tortuga a la vista (de fábrica) o escondida. */
  turtle: boolean
  /** Leer en voz alta las respuestas (006 P8, H15): encendido de fábrica; solo cuenta si el móvil tiene voz local. */
  speak: boolean
  /** Proveedores cuyo aviso se ha aceptado en este móvil. */
  noticeAccepted: ProviderId[]
  /** Los 4 últimos de la clave del proveedor elegido. */
  keyTail: string | null
}

const K = {
  enabled: 'assistant_enabled',
  provider: 'assistant_provider',
  turtle: 'assistant_turtle',
  speak: 'assistant_speak',
  notice: 'assistant_notice',
} as const
const keyName = (p: ProviderId) => `assistant_key_${p}`

async function readNotice(store: MetaStore): Promise<ProviderId[]> {
  const raw = await store.getMeta(K.notice)
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    return Array.isArray(list) ? [...new Set(list.filter(isProviderId))] : []
  } catch {
    return []
  }
}

export async function readSettings(store: MetaStore): Promise<AssistantSettings> {
  const rawProvider = await store.getMeta(K.provider)
  const provider = isProviderId(rawProvider) ? rawProvider : null
  const key = provider ? await readKey(store, provider) : null
  return {
    enabled: (await store.getMeta(K.enabled)) === '1',
    provider,
    turtle: (await store.getMeta(K.turtle)) !== 'hidden',
    speak: (await store.getMeta(K.speak)) !== '0',
    noticeAccepted: await readNotice(store),
    keyTail: key ? keyTail(key) : null,
  }
}

/** Acepta el aviso de ese proveedor, lo elige y enciende el asistente (H2: solo se llega aquí desde el aviso). */
export async function activate(store: MetaStore, provider: ProviderId): Promise<void> {
  const notice = await readNotice(store)
  if (!notice.includes(provider)) await store.setMeta(K.notice, JSON.stringify([...notice, provider]))
  await store.setMeta(K.provider, provider)
  await store.setMeta(K.enabled, '1')
}

/** Encender exige un proveedor con su aviso aceptado en este móvil (H2); apagar, nada. */
export async function setEnabled(store: MetaStore, on: boolean): Promise<void> {
  if (!on) return store.setMeta(K.enabled, null)
  const { provider, noticeAccepted } = await readSettings(store)
  if (!provider || !noticeAccepted.includes(provider)) throw new Error('Antes de activar el asistente hay que aceptar el aviso')
  await store.setMeta(K.enabled, '1')
}

/**
 * Cambia de proveedor si su aviso ya se aceptó en este móvil. Si no, no cambia nada y devuelve `false`: la
 * pantalla lleva al aviso, y hasta aceptarlo el asistente sigue con el anterior.
 */
export async function setProvider(store: MetaStore, provider: ProviderId): Promise<boolean> {
  if (!(await readNotice(store)).includes(provider)) return false
  await store.setMeta(K.provider, provider)
  return true
}

export async function setTurtle(store: MetaStore, visible: boolean): Promise<void> {
  await store.setMeta(K.turtle, visible ? null : 'hidden')
}

/** Leer en voz alta (H15): sin clave está encendido (si hay voz); apagado, `'0'`. */
export async function setSpeak(store: MetaStore, on: boolean): Promise<void> {
  await store.setMeta(K.speak, on ? null : '0')
}

export async function saveKey(store: MetaStore, provider: ProviderId, key: string): Promise<void> {
  const clean = key.trim()
  if (!clean) throw new Error('La clave está vacía')
  await store.setMeta(keyName(provider), clean)
}

export async function removeKey(store: MetaStore, provider: ProviderId): Promise<void> {
  await store.setMeta(keyName(provider), null)
}

/** La clave entera. Solo la usa `ask.ts`, para pasársela al adaptador. */
export async function readKey(store: MetaStore, provider: ProviderId): Promise<string | null> {
  return (await store.getMeta(keyName(provider))) || null
}
