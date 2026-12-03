/**
 * Los estados de Ajustes › Actualizaciones para `__demo.update(…)` (021), con una versión de mentira. Solo para pintar:
 * los botones llaman al actualizador de verdad, que en la web no hace nada.
 */
import type { AppRelease } from './releases'
import { DEFAULT_PREFS, type UpdateView } from './updater'

export const DEMO_UPDATES = ['sin-comprobar', 'apagado', 'al-dia', 'buscando', 'hay-nueva', 'beta', 'bajando', 'lista', 'permiso', 'instalando', 'sin-conexion', 'no-comprobado', 'fallo-bajada', 'fallo-instalar', 'fallo-fichero', 'desarrollo'] as const
export type DemoUpdate = (typeof DEMO_UPDATES)[number]

const RELEASE: AppRelease = {
  build: '2.19.0',
  tag: 'v2.19.0',
  prerelease: false,
  notes: 'Ajustes › Actualizaciones: versiones nuevas desde GitHub, sin salir de la app.\nArreglado: el widget del sueño con la letra grande.',
  apkName: 'cuaderno-2.19.0-beta.2.apk',
  apkUrl: 'https://github.com/TrasteaLabs/cuaderno/releases/download/v2.19.0/cuaderno-2.19.0-beta.2.apk',
  apkSize: 14_600_000,
  sha256: 'a'.repeat(64),
  pageUrl: 'https://github.com/TrasteaLabs/cuaderno/releases/tag/v2.19.0',
}

export function demoUpdateView(state: DemoUpdate, now = Date.now()): UpdateView {
  const base: UpdateView = { ...DEFAULT_PREFS, enabled: true, installed: '2.18.0-beta.3', installedLabel: '2.18.0 beta 3', canInstall: false, checking: false, phase: { kind: 'idle' } }
  const hourAgo = now - 3 * 60 * 60 * 1000
  const found = { ...base, lastCheck: hourAgo, found: RELEASE }
  switch (state) {
    case 'sin-comprobar':
      return base
    case 'apagado':
      return { ...base, auto: false }
    case 'al-dia':
      return { ...base, lastCheck: hourAgo }
    case 'buscando':
      return { ...base, checking: true }
    case 'hay-nueva':
      return found
    case 'beta':
      return { ...found, beta: true, found: { ...RELEASE, build: '2.19.0-beta.2', tag: 'v2.19.0-beta.2', prerelease: true } }
    case 'bajando':
      return { ...found, phase: { kind: 'downloading', done: 5_200_000, total: RELEASE.apkSize } }
    case 'lista':
      return { ...found, phase: { kind: 'ready', path: '/demo.apk' } }
    case 'permiso':
      return { ...found, phase: { kind: 'permission', path: '/demo.apk' } }
    case 'instalando':
      return { ...found, canInstall: true, phase: { kind: 'installing', path: '/demo.apk' } }
    case 'sin-conexion':
      return { ...base, lastCheck: hourAgo, lastFailure: 'offline' }
    case 'no-comprobado':
      return { ...base, lastCheck: hourAgo, lastFailure: 'not-found' }
    case 'fallo-bajada':
      return { ...found, phase: { kind: 'failed', problem: 'download' } }
    case 'fallo-instalar':
      return { ...found, phase: { kind: 'failed', problem: 'install' } }
    case 'fallo-fichero':
      return { ...found, phase: { kind: 'failed', problem: 'signature' } }
    case 'desarrollo':
      return { ...base, enabled: false }
  }
}
