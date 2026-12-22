import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { formatDuration, formatShortDate, toIsoDate, toIsoTime } from '../../../domain/dates'
import { FED } from '../../../domain/sleepEdit'
import { asleepMinutes, wakeCount } from '../../../domain/sleep'

/** «22 dic 2026, 08:41». */
const when = (iso: string) => `${formatShortDate(toIsoDate(new Date(iso)))}, ${toIsoTime(new Date(iso))}`

export const sleepView: TypeView<'sleep'> = {
  Body: ({ entry: e }) => (
    <>
      <Facts
        items={[
          ['Se durmió', when(e.data.start)],
          ['Se despertó', e.data.end ? when(e.data.end) : 'Sigue durmiendo'],
          [e.data.end ? 'Durmió' : 'Ha dormido', formatDuration(asleepMinutes([e.data]))],
          ['Despertares', wakeCount(e.data)],
          ['Cómo se durmió', e.data.fellAsleep ?? null],
          ['Qué tal', e.data.quality ? ['Mal', 'Regular', 'Bien'][e.data.quality - 1] : null],
        ]}
      />
      {(e.data.wakes?.length ?? 0) > 0 && (
        <ul className="wake-list">
          {e.data.wakes!.map((w) => (
            <li key={w.start}>
              <span>
                {new Date(w.start).toTimeString().slice(0, 5)} · {w.end ? `sin dormir ${formatDuration((new Date(w.end).getTime() - new Date(w.start).getTime()) / 60000)}` : 'sin dormir'}
              </span>
              <span className="muted">{(w.what ?? []).map((x) => (x === FED ? 'ha tomado' : x)).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
      <Text>{e.data.text}</Text>
    </>
  ),
}
