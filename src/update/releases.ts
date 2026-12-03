/**
 * Las versiones de la app en GitHub (021, como el actualizador de Tiempo): qué release se ofrece y si es más nueva
 * que la instalada. Solo Android; la web se actualiza sola (D43).
 *
 * Cada versión sale primero como beta (`vX.Y.Z-beta.N`, «prerelease») con el APK `cuaderno-X.Y.Z-beta.N.apk`, y la
 * estable (`vX.Y.Z`) promociona ese mismo fichero sin compilar otra vez. Las betas de una misma versión comparten
 * `versionCode` (sale de `package.json`), así que el actualizador decide por la compilación que lleva cada APK en su
 * nombre, no por el código: «2.18.0-beta.3» es más nueva que «2.18.0-beta.2», y la estable que la promociona es la
 * misma compilación (al día, no se vuelve a instalar).
 */
export const UPDATE_REPO = { owner: 'TrasteaLabs', repo: 'cuaderno' } as const
export const REPO_URL = `https://github.com/${UPDATE_REPO.owner}/${UPDATE_REPO.repo}`
export const RELEASES_API_URL = `https://api.github.com/repos/${UPDATE_REPO.owner}/${UPDATE_REPO.repo}/releases?per_page=100`
export const APK_SLUG = 'cuaderno'

export interface GithubAsset {
  name?: string
  browser_download_url?: string
  size?: number
  /** `sha256:<hex>`; GitHub lo da en los ficheros subidos desde 2025. Puede faltar. */
  digest?: string | null
}

export interface GithubRelease {
  tag_name?: string
  name?: string | null
  body?: string | null
  draft?: boolean
  prerelease?: boolean
  html_url?: string
  assets?: GithubAsset[]
}

/** Una compilación: su versión y, si es beta, su número; `beta: null` es una compilación sin beta (la final). */
export interface Build {
  version: [number, number, number]
  beta: number | null
}

/** La versión que se puede ofrecer, ya elegida. Se guarda tal cual en el móvil. */
export interface AppRelease {
  /** La compilación del APK: `2.18.0-beta.3`. */
  build: string
  tag: string
  prerelease: boolean
  notes: string
  apkName: string
  apkUrl: string
  apkSize: number
  /** SHA-256 en hexadecimal (minúsculas) que da GitHub; null si no lo da (entonces no se baja). */
  sha256: string | null
  pageUrl: string
}

const BUILD = /^v?(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?(?:-(?:dev|perf))?$/

/** `2.18.0`, `v2.18.0`, `2.18.0-beta.3` (y los `-dev`/`-perf` de las compilaciones de prueba) → su compilación. */
export function parseBuild(text: string | null | undefined): Build | null {
  const m = BUILD.exec((text ?? '').trim())
  if (!m) return null
  return { version: [Number(m[1]), Number(m[2]), Number(m[3])], beta: m[4] === undefined ? null : Number(m[4]) }
}

/** Negativo si `a` es anterior a `b`. Una beta va antes que la compilación sin beta de su misma versión. */
export function compareBuild(a: Build, b: Build): number {
  for (let i = 0; i < 3; i++) if (a.version[i] !== b.version[i]) return a.version[i] - b.version[i]
  if (a.beta === b.beta) return 0
  if (a.beta === null) return 1
  if (b.beta === null) return -1
  return a.beta - b.beta
}

/** `2.18.0`, o `2.18.0 beta 3`: como se enseña. */
export function buildLabel(build: string): string {
  const b = parseBuild(build)
  if (!b) return build
  return `${b.version.join('.')}${b.beta === null ? '' : ` beta ${b.beta}`}`
}

/**
 * Cómo se llama una versión encontrada. La estable lleva el APK de la beta que promociona (`cuaderno-2.19.0-beta.2.apk`):
 * se llama por su etiqueta (2.19.0), y `build` queda para comparar y comprobar.
 */
export function releaseLabel(r: Pick<AppRelease, 'build' | 'tag' | 'prerelease'>): string {
  const tag = r.prerelease ? null : parseBuild(r.tag)
  return tag && tag.beta === null ? tag.version.join('.') : buildLabel(r.build)
}

const APK = new RegExp(`^${APK_SLUG}-(\\d+\\.\\d+\\.\\d+(?:-beta\\.\\d+)?)\\.apk$`)

/** `cuaderno-2.18.0-beta.3.apk` → `2.18.0-beta.3`; otro nombre → null. */
export function apkBuild(name: string | undefined): string | null {
  return APK.exec(name ?? '')?.[1] ?? null
}

/** `sha256:ABC…` → `abc…`; otro algoritmo o una longitud rara → null. */
export function sha256FromDigest(digest: string | null | undefined): string | null {
  const v = (digest ?? '').trim().toLowerCase()
  if (!v.startsWith('sha256:')) return null
  const hex = v.slice(7)
  return /^[0-9a-f]{64}$/.test(hex) ? hex : null
}

/** Las notas de GitHub pueden ser largas: se guardan y se enseñan hasta aquí. */
export const MAX_NOTES = 1500

/**
 * La release que se ofrecería con este canal, sin mirar la instalada: ni borradores, ni releases sin un APK con nombre
 * de la casa por https, ni betas salvo con `beta`. Si hay varias, la de compilación más nueva (con empate, la primera
 * de la lista, la más reciente: la estable que promociona una beta).
 */
export function newestEligible(releases: readonly GithubRelease[], beta: boolean, devServer = false): AppRelease | null {
  // Con la nube de desarrollo (`/__fakegithub`, solo con `npm run dev`), el APK de prueba llega por http del PC.
  const fetchable = (url: string) => url.startsWith('https://') || (devServer && url.startsWith('http://localhost:'))
  let best: { release: AppRelease; build: Build } | null = null
  for (const r of releases) {
    if (r.draft || (r.prerelease && !beta)) continue
    const asset = (r.assets ?? []).find((a) => apkBuild(a.name) && fetchable(a.browser_download_url ?? ''))
    const build = asset && apkBuild(asset.name)
    const parsed = build ? parseBuild(build) : null
    if (!asset || !build || !parsed) continue
    if (best && compareBuild(parsed, best.build) <= 0) continue
    best = {
      build: parsed,
      release: {
        build,
        tag: r.tag_name ?? '',
        prerelease: !!r.prerelease,
        notes: (r.body ?? '').trim().slice(0, MAX_NOTES),
        apkName: asset.name ?? '',
        apkUrl: asset.browser_download_url ?? '',
        apkSize: asset.size ?? 0,
        sha256: sha256FromDigest(asset.digest),
        pageUrl: r.html_url ?? REPO_URL,
      },
    }
  }
  return best?.release ?? null
}

/** La que se ofrece: la más nueva que la instalada; null si está al día o no se entiende la instalada. */
export function pickUpdate(releases: readonly GithubRelease[], beta: boolean, installed: string, devServer = false): AppRelease | null {
  const mine = parseBuild(installed)
  const next = newestEligible(releases, beta, devServer)
  if (!mine || !next) return null
  return compareBuild(parseBuild(next.build)!, mine) > 0 ? next : null
}

/** El `versionCode` de una compilación, como lo calcula `android/app/build.gradle`. */
export const versionCodeOf = (b: Build) => b.version[0] * 10000 + b.version[1] * 100 + b.version[2]
