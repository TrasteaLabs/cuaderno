/**
 * Reloj lógico híbrido (HLC). Cada cambio recibe una marca que:
 * - sigue al reloj real cuando avanza,
 * - nunca retrocede aunque el reloj del móvil se atrase,
 * - se ordena igual comparando texto (para usarlo en SQL y en la fusión),
 * - desempata por dispositivo, así dos móviles nunca generan la misma marca.
 *
 * Formato: `<ms en base 36, 9 car.>-<contador base 36, 4 car.>-<dispositivo>`.
 */
export interface Hlc {
  ms: number
  counter: number
  device: string
}

const MS_LEN = 9
const COUNTER_LEN = 4
const MAX_COUNTER = 36 ** COUNTER_LEN - 1

export function formatHlc(h: Hlc): string {
  return `${h.ms.toString(36).padStart(MS_LEN, '0')}-${h.counter.toString(36).padStart(COUNTER_LEN, '0')}-${h.device}`
}

export function parseHlc(s: string): Hlc {
  const [ms, counter, ...device] = s.split('-')
  return { ms: parseInt(ms, 36), counter: parseInt(counter, 36), device: device.join('-') }
}

export class HlcClock {
  private last: Hlc
  readonly device: string
  private readonly now: () => number

  constructor(device: string, now: () => number = Date.now) {
    this.device = device
    this.now = now
    this.last = { ms: 0, counter: 0, device }
  }

  /** Marca para un cambio local. */
  tick(): string {
    const wall = this.now()
    if (wall > this.last.ms) {
      this.last = { ms: wall, counter: 0, device: this.device }
    } else {
      this.bump(this.last.ms)
    }
    return formatHlc(this.last)
  }

  /** Incorpora una marca recibida de otro dispositivo (la siguiente local será posterior). */
  observe(remote: string): void {
    const r = parseHlc(remote)
    const wall = this.now()
    const ms = Math.max(wall, r.ms, this.last.ms)
    if (ms === this.last.ms && ms === r.ms) this.bump(ms, Math.max(this.last.counter, r.counter))
    else if (ms === this.last.ms) this.bump(ms)
    else if (ms === r.ms) this.bump(ms, r.counter)
    else this.last = { ms, counter: 0, device: this.device }
  }

  private bump(ms: number, from = this.last.counter) {
    if (from >= MAX_COUNTER) {
      // Contador agotado en el mismo milisegundo: se avanza el milisegundo.
      this.last = { ms: ms + 1, counter: 0, device: this.device }
    } else {
      this.last = { ms, counter: from + 1, device: this.device }
    }
  }
}
