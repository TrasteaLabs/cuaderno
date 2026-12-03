import type { IconName } from '../../ui/icons/names'
import { Icon } from '../../ui/icons/Icon'
import { Fragment, useEffect, useId, useState } from 'react'
import { Sheet } from '../../ui/Sheet'
import { Row } from '../../ui/rows'
import { useNav } from '../router'
import { useChild } from '../child'
import { useLive } from '../services'
import { lastSleeps } from '../../domain/sleep'
import { sleepFeatured } from '../../domain/today'
import { sleepActions, useSleepSheet } from '../sleep/SleepSheet'
import { addDays, diffDays, today } from '../../domain/dates'
import { ageAt } from '../../domain/age'
import { captureRows, captureTiles, FOOD_FROM_MONTHS, TILE_OF_TYPE, type CaptureKind } from '../../domain/capture'
import type { RecordType } from '../../domain/types'
import type { Path } from '../../domain/paths'
import { CAPTURE_ACTIONS, captureSub, sleepTileLabel, type CaptureCtx } from './actions'
import { readLastTiles, writeLastTiles } from './lastTiles'
import './capture.css'

type Tiles = ReturnType<typeof captureTiles>

/**
 * Una palabra de tantas letras ya no cabe entera en una loseta a 360 dp («despertado»): esa loseta se parte con sus
 * guiones antes que las demás (capture.css, .capture-tile--long). Las otras siguen enteras («momento»).
 */
const LONG_WORD = 9
const isLongLabel = (label: string) => label.split(/\s+/).some((w) => w.length >= LONG_WORD)

/** Los tipos que se cuentan para elegir losetas (la foto sale siempre y no se cuenta). */
const COUNTED: RecordType[] = ['milestone', 'sleep', 'food_try', 'health', 'measurement']
/** Cuántos días atrás mira «lo más apuntado». */
const COUNT_DAYS = 30

/**
 * «Apuntar»: el punto de entrada para registrar cualquier cosa (N3). Arriba, tres losetas con lo más
 * apuntado en el último mes, siempre en el mismo orden (`TILE_ORDER`); debajo, todo lo demás que tiene
 * sentido a su edad, agrupado. Vive siempre montada en `Shell`: solo cuenta con la hoja abierta, y las
 * losetas no se mueven mientras está abierta aunque llegue una sincronización.
 */
export function CaptureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNav()
  const child = useChild()
  const born = child.data.born !== false
  const day = today()
  const ctx: CaptureCtx = { born, ageMonths: born ? ageAt(child.data.birthDate, day).months : 0, day }
  // El cronómetro y el último sueño se miran siempre (es una consulta corta): así la loseta del sueño no cambia de
  // nombre al abrir, y se sabe si el sueño sigue vivo (la regla de Hoy) para el desempate de las losetas.
  const { data: last } = useLive(
    async ({ store }) => {
      const sleeps = await lastSleeps(store, child.id)
      return { running: sleeps.find((x) => !x.data.end) ?? null, lastDate: sleeps[0]?.date ?? null }
    },
    [child.id],
    ['sleep'],
  )
  const running = last?.running
  // El sueño «se fue» solo para quien lo apuntaba y dejó de hacerlo (la regla de Hoy, sleepFeatured): sin ningún sueño
  // apuntado, a cualquier edad, sigue en su loseta de siempre.
  const sleepAlive = born && last?.lastDate ? sleepFeatured({ ageDays: diffDays(child.data.birthDate, day), day, lastSleepDate: last.lastDate, sleepRunning: !!last.running }) : true

  // Antes de nacer las losetas no dependen de nada; el alimento, solo desde que tiene sentido apuntarlo.
  const counted = born ? COUNTED.filter((t) => t !== 'food_try' || ctx.ageMonths >= FOOD_FROM_MONTHS) : []
  const { data: counts, loading: counting } = useLive(
    async ({ store }) => {
      if (!open) return null
      const from = addDays(day, -COUNT_DAYS)
      const ns = await Promise.all(counted.map((t) => store.count({ types: [t], childId: child.id, from, to: day })))
      return Object.fromEntries(counted.map((t, i) => [TILE_OF_TYPE[t], ns[i]])) as Partial<Record<CaptureKind, number>>
    },
    [open, child.id, day, counted.join()],
    // Cerrada no escucha nada: una siesta apuntada desde el widget no la despierta.
    open ? counted : [],
  )

  // Las losetas se fijan con la primera cuenta tras abrir y no se mueven hasta cerrar. Mientras llega
  // (un instante, durante la subida de la hoja), las de la última vez, también si la app se cerró.
  const [shown, setShown] = useState<{ tiles: Tiles; fresh: boolean }>(() => ({
    tiles: (born && readLastTiles(child.id)) || captureTiles({}, { born, sleepRunning: false }),
    fresh: false,
  }))
  if (open && !shown.fresh && counts && !counting && running !== undefined) {
    setShown({ tiles: captureTiles(counts, { born, sleepRunning: !!running, sleepAlive, ageMonths: ctx.ageMonths }), fresh: true })
  } else if (!open && shown.fresh) {
    setShown({ tiles: shown.tiles, fresh: false })
  }
  useEffect(() => {
    if (shown.fresh && born) writeLastTiles(child.id, shown.tiles)
  }, [shown, born, child.id])

  const go = (path: Path) => {
    onClose()
    // Se deja cerrar la hoja antes de apilar la pantalla (el «atrás» queda limpio).
    setTimeout(() => nav.push(path), 0)
  }

  const groupId = useId()
  const sleepSheet = useSleepSheet()
  function run(kind: CaptureKind) {
    const target = CAPTURE_ACTIONS[kind].target(ctx)
    if (typeof target === 'string') return go(target)
    onClose()
    sleepSheet.open(target.sleep === 'past' ? { step: 'past' } : sleep.req)
  }

  // El interruptor del sueño dice y hace lo mismo que Hoy: de noche, «Se ha despertado» abre
  // un despertar y, despierta a mitad de la noche, vuelve a ser «Se ha dormido». Pulsado mientras duerme.
  const sleep = sleepActions(running ?? null).main
  const asleep = sleep.req.step === 'wake' || sleep.req.step === 'end'
  const sleepIcon: IconName = sleep.req.step === 'start' ? 'bed' : sleep.req.step === 'back' ? 'bedtime' : 'wb_twilight'

  /** La acción tal como se pinta. */
  const view = (kind: CaptureKind) => {
    const action = CAPTURE_ACTIONS[kind]
    if (kind !== 'sleep') return { ...action, sub: captureSub(action, ctx), pressed: undefined }
    // Con el cronómetro en marcha el sueño siempre es loseta, que no lleva subtítulo.
    return { ...action, icon: sleepIcon, label: sleep.label, tileLabel: sleepTileLabel(sleep.label), sub: running ? undefined : captureSub(action, ctx), pressed: asleep }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Apuntar" className="capture-sheet">
      <div className="capture-tiles" role="group" aria-label="Lo más a mano">
        {shown.tiles.map((kind) => {
          const { icon, label, tileLabel, cat, pressed } = view(kind)
          return (
            // El nombre, sin los guiones blandos de la loseta.
            <button key={kind} className={`capture-tile cat-${cat}${isLongLabel(label) ? ' capture-tile--long' : ''}`} onClick={() => run(kind)} aria-pressed={pressed} aria-label={tileLabel ? label : undefined}>
              <span className="cat-icon capture-tile__icon" aria-hidden>
                <Icon name={icon} size="lg" />
              </span>
              {/* Entero mientras quepa; con la letra grande, el de los guiones blandos (capture.css). */}
              <span className="capture-tile__label">
                {tileLabel ? (
                  <>
                    <span className="capture-tile__whole">{label}</span>
                    <span className="capture-tile__split">{tileLabel}</span>
                  </>
                ) : (
                  label
                )}
              </span>
            </button>
          )
        })}
      </div>

      {captureRows(ctx.ageMonths, born, shown.tiles).map((group, i) => (
        <Fragment key={group.label}>
          <p className="section__kicker capture-group" id={`${groupId}-${i}`}>
            {group.label}
          </p>
          <ul className="list" aria-labelledby={`${groupId}-${i}`}>
            {group.kinds.map((kind) => {
              const { icon, label, sub, cat, pressed } = view(kind)
              return <Row key={kind} chevron={false} icon={<Icon name={icon} size="lg" />} cat={cat} title={label} sub={sub} pressed={pressed} onClick={() => run(kind)} />
            })}
          </ul>
        </Fragment>
      ))}
    </Sheet>
  )
}
