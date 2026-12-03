/**
 * Lector de eventos SSE (Server-Sent Events) común a los adaptadores y al proveedor de mentira. Sigue la norma de
 * WHATWG: fin de línea `\n`, `\r\n` o `\r`; las líneas que empiezan por `:` son comentarios; las `data` de un
 * evento se juntan con `\n`; un evento se da al llegar la línea en blanco, así que el que queda a medias al
 * cerrarse el flujo se descarta (lo nota el adaptador como respuesta cortada).
 */

export interface SseEvent {
  event: string
  data: string
}

export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let event = ''
  let data: string[] = []
  let hasData = false
  let finished = false
  // Un `\r` al final de un trozo puede ser la mitad de un `\r\n`: se espera al siguiente trozo para saberlo.
  try {
    for (;;) {
      const { value, done } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      for (;;) {
        const m = /\r\n|\r|\n/.exec(buffer)
        if (!m) break
        if (m[0] === '\r' && m.index === buffer.length - 1 && !done) break
        const line = buffer.slice(0, m.index)
        buffer = buffer.slice(m.index + m[0].length)
        if (line === '') {
          if (hasData) yield { event: event || 'message', data: data.join('\n') }
          event = ''
          data = []
          hasData = false
          continue
        }
        if (line.startsWith(':')) continue
        const colon = line.indexOf(':')
        const field = colon < 0 ? line : line.slice(0, colon)
        let val = colon < 0 ? '' : line.slice(colon + 1)
        if (val.startsWith(' ')) val = val.slice(1)
        if (field === 'event') event = val
        else if (field === 'data') {
          data.push(val)
          hasData = true
        }
      }
      if (done) {
        finished = true
        return
      }
    }
  } finally {
    // Si quien lee lo deja a medias (o falla), se cierra la conexión en vez de dejarla abierta.
    if (!finished) reader.cancel().catch(() => {})
    else reader.releaseLock()
  }
}
