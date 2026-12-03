import { describe, expect, it } from 'vitest'
import { readSse, type SseEvent } from './sse'

/** Un cuerpo de red que llega en los trozos que se le digan (bytes partidos donde caiga). */
function body(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder()
  return new ReadableStream({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch))
      c.close()
    },
  })
}

async function all(stream: ReadableStream<Uint8Array>): Promise<SseEvent[]> {
  const out: SseEvent[] = []
  for await (const e of readSse(stream)) out.push(e)
  return out
}

const TEXT = 'event: text\ndata: {"delta":"Hola"}\n\nevent: done\ndata: {"stop":"end"}\n\n'

describe('El lector de SSE', () => {
  it('lee eventos enteros', async () => {
    expect(await all(body([TEXT]))).toEqual([
      { event: 'text', data: '{"delta":"Hola"}' },
      { event: 'done', data: '{"stop":"end"}' },
    ])
  })

  it('da lo mismo partido en trozos arbitrarios, uno por carácter incluido', async () => {
    const whole = await all(body([TEXT]))
    expect(await all(body(TEXT.split('')))).toEqual(whole)
    expect(await all(body([TEXT.slice(0, 7), TEXT.slice(7, 30), TEXT.slice(30)]))).toEqual(whole)
  })

  it('admite \\r\\n y \\r como fin de línea, también partidos entre trozos', async () => {
    const crlf = TEXT.replace(/\n/g, '\r\n')
    expect(await all(body([crlf]))).toEqual(await all(body([TEXT])))
    const cut = crlf.indexOf('\r\n')
    expect(await all(body([crlf.slice(0, cut + 1), crlf.slice(cut + 1)]))).toEqual(await all(body([TEXT])))
    expect(await all(body([TEXT.replace(/\n/g, '\r')]))).toEqual(await all(body([TEXT])))
  })

  it('salta los comentarios y junta las líneas data de un evento', async () => {
    const src = ': ping\n\nevent: text\ndata: uno\ndata: dos\n: otro comentario\n\n'
    expect(await all(body([src]))).toEqual([{ event: 'text', data: 'uno\ndos' }])
  })

  it('sin event: es «message»; con un solo espacio tras los dos puntos, se quita solo ese', async () => {
    expect(await all(body(['data:  dos espacios\n\n']))).toEqual([{ event: 'message', data: ' dos espacios' }])
    expect(await all(body(['data:pegado\n\n']))).toEqual([{ event: 'message', data: 'pegado' }])
  })

  it('un evento sin línea en blanco al final no se da (flujo cortado)', async () => {
    expect(await all(body(['event: text\ndata: {"delta":"a"}\n\nevent: done\ndata: {"stop":"end"}']))).toEqual([{ event: 'text', data: '{"delta":"a"}' }])
  })

  it('las letras de varios bytes partidas entre trozos llegan bien', async () => {
    const bytes = new TextEncoder().encode('data: ñandú 🐢\n\n')
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (const b of bytes) c.enqueue(new Uint8Array([b]))
        c.close()
      },
    })
    expect(await all(stream)).toEqual([{ event: 'message', data: 'ñandú 🐢' }])
  })
})
