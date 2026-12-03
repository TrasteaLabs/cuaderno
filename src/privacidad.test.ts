import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PROVIDER_IDS } from './assistant/provider'

/**
 * La política de privacidad dice lo mismo en el repo (`PRIVACY.md`) y en la web (`public/privacidad.html`, la que
 * enlaza Google en la pantalla de permiso) (022). Se comparan como texto llano, párrafo a párrafo.
 */
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

function fromMarkdown(md: string): string[] {
  return md
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('# '))
    .map((l) =>
      l
        .replace(/^## |^- /, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim(),
    )
}

function fromHtml(html: string): string[] {
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'))
  return [...main.matchAll(/<(h2|p|li)>([\s\S]*?)<\/\1>/g)].map((m) =>
    m[2]
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

describe('La privacidad, igual en el repo y en la web (022)', () => {
  it('los mismos párrafos, en el mismo orden', () => {
    const md = fromMarkdown(read('PRIVACY.md'))
    expect(md.length).toBeGreaterThan(20)
    expect(fromHtml(read('public/privacidad.html'))).toEqual(md)
  })

  it('caza una diferencia (un proveedor de menos en la web)', () => {
    const html = read('public/privacidad.html').replace(', ChatGPT (OpenAI)', '')
    expect(fromHtml(html)).not.toEqual(fromMarkdown(read('PRIVACY.md')))
  })

  it('nombra a cada proveedor del asistente que la app deja elegir', () => {
    const names: Record<string, string> = { anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)', gemini: 'Gemini (Google)' }
    const md = read('PRIVACY.md')
    for (const id of PROVIDER_IDS.filter((p) => p !== 'fake')) expect(md, id).toContain(names[id])
  })

  it('dice lo que Google pide para el permiso de Drive: drive.file y el uso limitado', () => {
    const md = read('PRIVACY.md')
    expect(md).toContain('drive.file')
    expect(md).toContain('requisitos de uso limitado')
    expect(md).toContain('https://developers.google.com/terms/api-services-user-data-policy')
  })
})
