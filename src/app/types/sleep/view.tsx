import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { formatDuration } from '../../../domain/dates'
import { sleepMinutes, wakeCount } from '../../../domain/sleep'

export const sleepView: TypeView<'sleep'> = {
  Body: ({ entry: e }) => (
    <>
      <Facts
        items={[
          ['Se durmió', new Date(e.data.start).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })],
          ['Se despertó', e.data.end ? new Date(e.data.end).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'Sigue durmiendo'],
          ['Duración', formatDuration(sleepMinutes(e.data))],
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
              <span className="muted">{(w.what ?? []).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
      <Text>{e.data.text}</Text>
    </>
  ),
}
