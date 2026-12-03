import type { ProviderId, Tier } from './provider'

/**
 * Los modelos de cada proveedor, uno por línea: si uno se retira, se cambia aquí y nada más. Comprobados en la
 * documentación oficial el 12/11/2026 (tabla, fuentes y precios en el plan del encargo 005).
 * `fast` es el de por defecto; `deep`, el de «Pensar más» (H5).
 */
export const MODELS = {
  anthropic: { fast: 'claude-haiku-5-5', deep: 'claude-sonnet-5-5' },
  openai: { fast: 'gpt-6-luna', deep: 'gpt-6.1-sol' },
  gemini: { fast: 'gemini-3.5-flash-lite', deep: 'gemini-3.8-flash' },
  fake: { fast: 'fake-fast', deep: 'fake-deep' },
} as const satisfies Record<ProviderId, Record<Tier, string>>

/** Los orígenes de las API (para la CSP de P8 y para el test de H1). */
export const PROVIDER_HOSTS = ['https://api.anthropic.com', 'https://api.openai.com', 'https://generativelanguage.googleapis.com'] as const
