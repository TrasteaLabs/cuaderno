import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Lo que importa cada archivo al cargarse, para los tests que vigilan las capas y los ciclos. */

export const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Los `.ts` y `.tsx` de una carpeta, sin los tests. */
export function sources(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? sources(join(dir, d.name)) : /\.tsx?$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [join(dir, d.name)] : [],
  )
}

/** Las rutas (sin extensión) de lo que importa de verdad al cargarse: los `import type` se borran al compilar. */
export function runtimeImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const specs = [...text.matchAll(/^\s*(?:import|export)\s+(?!type\s)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1])
  return specs.filter((s) => s.startsWith('.')).map((s) => resolve(dirname(file), s).replace(/\.tsx?$/, ''))
}

/** El archivo de una ruta importada, si es de código. */
export const fileOf = (path: string) => [`${path}.ts`, `${path}.tsx`, join(path, 'index.ts'), join(path, 'index.tsx')].find(existsSync)

export const inside = (path: string, dir: string) => !relative(dir, path).startsWith('..')

export const short = (path: string) => relative(SRC, path).replace(/\\/g, '/')

/** Lo que carga `start` al cargarse, siguiendo los imports mientras `follow` diga que sí. */
export function reachable(start: string, follow: (file: string) => boolean = () => true): Set<string> {
  const seen = new Set<string>()
  const queue = [start]
  while (queue.length) {
    for (const p of runtimeImports(queue.shift()!)) {
      const next = fileOf(p)
      if (next && follow(next) && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen
}
