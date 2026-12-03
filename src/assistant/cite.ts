/**
 * Las citas de registros (H16): las instrucciones piden al modelo que, al hablar de un registro, ponga
 * `[registro:<id>]` justo detrás. La app las quita del texto que ve la familia y se queda con los ids; `ask.ts` pone la
 * tarjeta solo si el id lo dio una herramienta y el registro sigue existiendo. El texto llega a trozos y una marca puede
 * venir partida, así que se retiene lo justo: el final que aún podría ser el principio de una marca y el espacio de
 * delante (que se va con ella). Un modelo a veces se olvida del `registro:` y pone el id suelto (`[<uuid>]`, H31
 * pregunta 11): también se quita y cuenta como cita, pero solo si es un id de registro entero (un UUID), para no
 * comerse un «[1]» o un «[nota]».
 */

const MARK = /\[registro:/i
// Con lo que un modelo cambia a veces: mayúsculas, espacios y varios ids separados por comas; o el id suelto (un UUID).
const CITE =
  /[ \t]*\[(?:registro:[ \t]*([A-Za-z0-9_-]+(?:[ \t]*,[ \t]*[A-Za-z0-9_-]+)*)|([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:[ \t]*,[ \t]*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})*))[ \t]*\]/gi
/**
 * Lo que, al final del texto, podría acabar siendo una marca: espacios y un principio de marca a medias, o un corchete
 * con lo que puede ser el principio de un id suelto.
 */
const OPEN_TAIL = /[ \t]*(\[(?:r(?:e(?:g(?:i(?:s(?:t(?:r(?:o(?::[A-Za-z0-9_, \t-]*)?)?)?)?)?)?)?)?)?|\[[0-9a-f-]+(?:[ \t]*,[ \t]*[0-9a-f-]*)*)?$/i

export const stripCites = (text: string): string => text.replace(CITE, '')

export class CiteFilter {
  readonly ids = new Set<string>()
  private held = ''

  /** Un trozo del modelo; devuelve lo que ya se puede enseñar. */
  push(delta: string): string {
    const text = this.held + delta
    const tail = text.match(OPEN_TAIL)![0]
    this.held = tail
    return this.clean(text.slice(0, text.length - tail.length))
  }

  /** Al acabar la vuelta: lo retenido, sin una marca a medias. */
  flush(): string {
    const rest = this.held
    this.held = ''
    const at = rest.search(MARK)
    return this.clean(at >= 0 ? rest.slice(0, at).trimEnd() : rest)
  }

  private clean(text: string): string {
    return text.replace(CITE, (_, marked: string | undefined, bare: string | undefined) => {
      for (const id of (marked ?? bare ?? '').split(',')) this.ids.add(id.trim())
      return ''
    })
  }
}
