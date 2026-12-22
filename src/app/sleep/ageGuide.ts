import sleepContent from '../../content/sleep.json'

/** La franja de edad que le toca: la última que ya ha empezado (a los 3 meses, aún la de 0-3). */
export function guideForAge(months: number) {
  const last = sleepContent.byAge[sleepContent.byAge.length - 1]
  if (months < 0 || months > last.toMonths) return null
  return [...sleepContent.byAge].reverse().find((b) => months >= b.fromMonths) ?? null
}

/** «OMS / WHO» → «OMS»; «AAP – HealthyChildren.org» → «AAP»; «National Sleep Foundation (EE. UU.)» → «NSF». */
export function shortOrg(org: string): string {
  const first = org.split(/ [/–] /)[0].replace(/\s*\(.*\)$/, '')
  return first.length <= 12 ? first : first.split(/\s+/).filter((w) => /^[A-ZÁÉÍÓÚ]/.test(w)).map((w) => w[0]).join('')
}
