import { describe, expect, it } from 'vitest'
import { apkBuild, buildLabel, compareBuild, newestEligible, parseBuild, pickUpdate, releaseLabel, sha256FromDigest, versionCodeOf, type GithubRelease } from './releases'

const SHA = 'a'.repeat(64)
const rel = (tag: string, apk: string, o: Partial<GithubRelease> = {}): GithubRelease => ({
  tag_name: tag,
  prerelease: tag.includes('beta'),
  html_url: `https://github.com/TrasteaLabs/cuaderno/releases/tag/${tag}`,
  body: `Notas de ${tag}`,
  assets: [{ name: apk, browser_download_url: `https://github.com/TrasteaLabs/cuaderno/releases/download/${tag}/${apk}`, size: 9, digest: `sha256:${SHA}` }],
  ...o,
})
const beta = (v: string, n: number) => rel(`v${v}-beta.${n}`, `cuaderno-${v}-beta.${n}.apk`)
/** La estable promociona el APK de una beta: lleva su mismo fichero. */
const stable = (v: string, fromBeta: number) => rel(`v${v}`, `cuaderno-${v}-beta.${fromBeta}.apk`, { prerelease: false })

describe('Las versiones (021)', () => {
  it('lee la compilación de una etiqueta, un nombre de versión o un APK', () => {
    expect(parseBuild('v2.18.0')).toEqual({ version: [2, 18, 0], beta: null })
    expect(parseBuild('2.18.0-beta.3')).toEqual({ version: [2, 18, 0], beta: 3 })
    expect(parseBuild('2.18.0-dev')).toEqual({ version: [2, 18, 0], beta: null })
    expect(parseBuild('2.18')).toBeNull()
    expect(parseBuild('2.18.0-rc.1')).toBeNull()
    expect(apkBuild('cuaderno-2.18.0-beta.3.apk')).toBe('2.18.0-beta.3')
    expect(apkBuild('tiempo-2.18.0-3.apk')).toBeNull()
    expect(buildLabel('2.18.0-beta.3')).toBe('2.18.0 beta 3')
    expect(versionCodeOf(parseBuild('2.18.0-beta.3')!)).toBe(21800)
  })

  it('ordena: versión, y dentro de una versión la beta mayor; la final después de sus betas', () => {
    const order = ['2.9.9', '2.18.0-beta.1', '2.18.0-beta.2', '2.18.0-beta.10', '2.18.0', '2.18.1-beta.1', '3.0.0-beta.1']
    for (let i = 0; i < order.length - 1; i++) {
      expect(compareBuild(parseBuild(order[i])!, parseBuild(order[i + 1])!), `${order[i]} < ${order[i + 1]}`).toBeLessThan(0)
      expect(compareBuild(parseBuild(order[i + 1])!, parseBuild(order[i])!)).toBeGreaterThan(0)
    }
    expect(compareBuild(parseBuild('2.18.0-beta.2')!, parseBuild('v2.18.0-beta.2')!)).toBe(0)
  })

  it('el SHA-256 de GitHub, solo si es uno de verdad', () => {
    expect(sha256FromDigest(`sha256:${'AB'.repeat(32)}`)).toBe('ab'.repeat(32))
    expect(sha256FromDigest('sha512:abc')).toBeNull()
    expect(sha256FromDigest('sha256:abc')).toBeNull()
    expect(sha256FromDigest(null)).toBeNull()
  })
})

describe('Qué versión se ofrece (021)', () => {
  const list = [beta('2.19.0', 1), stable('2.18.0', 3), beta('2.18.0', 3), beta('2.18.0', 2)]

  it('sin betas: la estable más nueva, si es más nueva que la instalada', () => {
    expect(pickUpdate(list, false, '2.17.0-beta.4')?.tag).toBe('v2.18.0')
    expect(pickUpdate(list, false, '2.17.0-beta.4')?.build).toBe('2.18.0-beta.3')
    // La estable es la misma compilación que la beta 3: al día, no se vuelve a instalar.
    expect(pickUpdate(list, false, '2.18.0-beta.3')).toBeNull()
    // Desde una beta anterior de esa versión, la estable sí es más nueva.
    expect(pickUpdate(list, false, '2.18.0-beta.2')?.tag).toBe('v2.18.0')
  })

  it('con betas: la beta más nueva, también de la misma versión con otra beta', () => {
    expect(pickUpdate(list, true, '2.18.0-beta.3')?.tag).toBe('v2.19.0-beta.1')
    expect(pickUpdate([beta('2.18.0', 4), beta('2.18.0', 3)], true, '2.18.0-beta.3')?.build).toBe('2.18.0-beta.4')
    expect(pickUpdate([beta('2.18.0', 4)], true, '2.18.0-beta.4')).toBeNull()
    expect(pickUpdate([beta('2.18.0', 4)], false, '2.17.0-beta.1')).toBeNull()
  })

  it('una compilación sin beta instalada (hecha a mano) no se cambia por una beta de su versión', () => {
    expect(pickUpdate([beta('2.18.0', 5)], true, '2.18.0')).toBeNull()
    expect(pickUpdate([beta('2.18.1', 1)], true, '2.18.0')?.build).toBe('2.18.1-beta.1')
  })

  it('no ofrece borradores, releases sin APK de la casa, APK por http ni una versión instalada que no se entiende', () => {
    expect(newestEligible([rel('v3.0.0', 'cuaderno-3.0.0-beta.1.apk', { draft: true, prerelease: false })], false)).toBeNull()
    expect(newestEligible([rel('v3.0.0', 'otra-3.0.0.apk', { prerelease: false })], false)).toBeNull()
    const http = rel('v3.0.0', 'cuaderno-3.0.0-beta.1.apk', { prerelease: false })
    http.assets![0].browser_download_url = 'http://localhost:5174/__fakegithub/cuaderno-3.0.0-beta.1.apk'
    expect(newestEligible([http], false)).toBeNull()
    // Solo con el servidor de desarrollo.
    expect(newestEligible([http], false, true)?.build).toBe('3.0.0-beta.1')
    expect(pickUpdate(list, false, 'cualquiera')).toBeNull()
  })

  it('guarda lo justo de la release: notas recortadas y el SHA-256', () => {
    const long = stable('2.18.0', 3)
    long.body = 'x'.repeat(5000)
    const r = newestEligible([long], false)!
    expect(r.notes).toHaveLength(1500)
    expect(r.sha256).toBe(SHA)
    expect(r.apkUrl).toMatch(/^https:\/\/github\.com\/TrasteaLabs\/cuaderno\/releases\/download\//)
  })

  it('la estable se llama por su versión, aunque lleve el APK de la beta que promociona', () => {
    const found = pickUpdate([stable('2.19.0', 2)], false, '2.18.0', false)!
    expect(found.build).toBe('2.19.0-beta.2')
    expect(releaseLabel(found)).toBe('2.19.0')
    const beta2 = pickUpdate([beta('2.19.0', 2)], true, '2.18.0', false)!
    expect(releaseLabel(beta2)).toBe('2.19.0 beta 2')
  })
})
