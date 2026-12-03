import { ProviderError, type Provider, type ProviderId } from '../provider'

/**
 * Qué proveedores se pueden elegir y cómo se cargan. Los adaptadores se cargan con `import()` al enviar la
 * primera pregunta: quien no activa el asistente no descarga nada suyo (plan del 005, «Carga perezosa»).
 */

/**
 * ChatGPT no se ofrece en la versión de la familia (P8, plan › «Riesgos»): desde la web, OpenAI responde al
 * preflight pero su 401 de `/v1/responses` llega sin `Access-Control-Allow-Origin`, así que una clave rechazada se
 * leería como «Sin conexión». Sigue en las herramientas de desarrollo («Cuaderno dev») para que H31 compruebe con
 * una clave de verdad si las respuestas buenas sí se pueden leer; volver a ofrecerlo es esta línea.
 */
const FAMILY: readonly ProviderId[] = ['anthropic', 'gemini']
const DEV: readonly ProviderId[] = ['anthropic', 'openai', 'gemini', 'fake']

/** Los de verdad que funcionan desde la web; con las herramientas de desarrollo (`DEV_TOOLS`), también ChatGPT y el de mentira (H30). */
export function providerChoices(devTools: boolean): ProviderId[] {
  return [...(devTools ? DEV : FAMILY)]
}

/** Lo mismo que `DEV_TOOLS` de `src/app/services.tsx` (aquí no se importa `src/app`); se lee al llamar. */
const devTools = () => import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1'

/**
 * Carga el adaptador. Solo los que se pueden elegir en esta compilación: en la de la familia, uno que llegara por
 * `meta` sin estar en la lista (el de mentira, ChatGPT) se porta como sin proveedor y no se carga (revisión de P1).
 */
export async function loadProvider(id: ProviderId): Promise<Provider> {
  if (!providerChoices(devTools()).includes(id)) throw new ProviderError('no_key')
  if (id === 'fake') return (await import('./fake')).fakeProvider()
  if (id === 'anthropic') return (await import('./anthropic')).anthropicProvider()
  if (id === 'openai') return (await import('./openai')).openaiProvider()
  if (id === 'gemini') return (await import('./gemini')).geminiProvider()
  throw new ProviderError('bad_response')
}
