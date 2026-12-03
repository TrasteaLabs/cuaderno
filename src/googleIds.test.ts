import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Nada del proyecto de Google de casa en el repo (020): ni un identificador de cliente real ni el secreto de antes,
 * en el código, los scripts, la web pública y la guía de sincronización. Los identificadores llegan al compilar
 * (`google.env.ejemplo`); la web ya no usa secreto (D106).
 */
// Un identificador de cliente de Google: el número del proyecto, un guion y 32 letras y cifras. Los marcadores
// (`TU-ID.apps.googleusercontent.com`, `…apps.googleusercontent.com`) no lo son.
const CLIENT_ID = /\d{6,}-[a-z0-9]{20,}\.apps\.googleusercontent\.com/
// El secreto de un cliente de Google empieza por GOCSPX-; y la variable de antes, por su nombre.
const SECRET = new RegExp(['GOCSPX-', 'CLIENT' + '_SECRET', 'client' + '_secret'].join('|'))

const ROOTS = ['src', 'scripts', 'public', 'docs/sincronizacion.md', 'google.env.ejemplo']
const SELF = 'src/googleIds.test.ts'

function files(p: string, out: string[] = []): string[] {
  if (statSync(p).isDirectory()) for (const n of readdirSync(p)) files(join(p, n), out)
  else if (!/\.(png|jpe?g|webp|woff2?|ttf|otf|ico|pdf|bin)$/i.test(p)) out.push(p.split('\\').join('/'))
  return out
}

const leaks = (file: string, text: string) =>
  text
    .split('\n')
    .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
    .filter(({ line }) => CLIENT_ID.test(line) || SECRET.test(line))
    .map(({ at }) => at)

describe('Google de casa fuera del repo (020)', { timeout: 30_000 }, () => {
  it('caza lo que promete', () => {
    const id = ['123456789012', 'abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com'].join('-')
    const sample = [`client_id: '${id}'`, 'VITE_GOOGLE_WEB_' + 'CLIENT_SECRET=x', 'secret: "GOCSPX-' + 'abc"', 'TU-ID.apps.googleusercontent.com', '…apps.googleusercontent.com', 'VITE_GOOGLE_WEB_CLIENT_ID='].join('\n')
    expect(leaks('x', sample)).toEqual(['x:1', 'x:2', 'x:3'])
  })

  it('ni identificadores de cliente reales ni el secreto en el código, los scripts, la web y la guía', () => {
    const all = ROOTS.flatMap((r) => files(r)).filter((f) => f !== SELF)
    expect(all.length).toBeGreaterThan(100)
    expect(all.flatMap((f) => leaks(f, readFileSync(f, 'utf8')))).toEqual([])
  })
})
