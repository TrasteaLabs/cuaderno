import { Icon } from '../../ui/icons/Icon'
import { useEffect, useState } from 'react'
import { formatAge, formatAgeOrExpected, monthProgress } from '../../domain/age'
import { addDays, diffDays, formatLongDate, today, weekday } from '../../domain/dates'
import { to } from '../../domain/paths'
import { sleepFeatured, todayBlocks, type TodayBlock, type TodayFacts } from '../../domain/today'
import type { Entry, IsoDate } from '../../domain/types'
import { Section } from '../../ui/Screen'
import { TabHeader } from '../../ui/TabHeader'
import { isColdStart, useBootCount } from '../../ui/motion/boot'
import { reducedMotion } from '../../ui/presence'
import { tokenMs } from '../../ui/motion'
import { useNow } from '../../ui/clock'
import { keep } from '../../ui/text'
import { useChild } from '../child'
import { ProfilePhoto } from '../ProfilePhoto'
import { syncFoodReminders } from '../food/foodReminders'
import { MedicationRows } from '../health/MedicationNow'
import { useNav } from '../router'
import { useServices } from '../services'
import { SyncBadge, useSyncStatus } from '../settings/SyncScreen'
import { DevelopmentBlock } from './DevelopmentBlock'
import { ExpectingCard } from './ExpectingCard'
import { FirstSteps } from './FirstSteps'
import { IdeasBlock } from './IdeasBlock'
import { PastBlock } from './PastBlock'
import { SleepBlock } from './SleepBlock'
import { SleepRow } from './SleepRow'
import { PendingBlock, UpcomingBlock } from './UpcomingBlocks'
import { useTodayFacts, type TodayData } from './useTodayFacts'
import { WeekBlock } from './WeekBlock'
import { TurtlePerch } from '../assistant/TurtlePerch'
import './hoy.css'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** El estado de la sincronización junto a la fecha. Sin red lo dice entero: nada se pierde, queda en este móvil. */
function HoySync() {
  const status = useSyncStatus()
  const nav = useNav()
  if (status?.backend && status.error?.code === 'red') {
    return (
      <button className="sync-badge sync-badge--warn" onClick={() => nav.push(to.sync)} aria-label="Sincronización: sin conexión, lo apuntado se guarda aquí">
        <Icon name="cloud_off" size="sm" /> Sin conexión · lo apuntado se guarda aquí
      </button>
    )
  }
  return <SyncBadge />
}

/** Mientras carga: la forma de lo que viene (sueño, agenda, fotos), quieta y sin texto de espera. */
function HoySkeletons() {
  return (
    <div className="hoy__skeletons">
      {/* La tortuga (005) ya se apoya en el esqueleto del primero: al llegar los datos no salta. Ella se lee; las
          formas, no (por eso el aria-hidden va en cada una y no en el conjunto). */}
      <TurtlePerch screen="hoy" gap="var(--s-8)">
        <div className="hoy__skeleton hoy__skeleton--sleep glass" aria-hidden="true">
          <span className="skeleton hoy__skeleton-arc" />
          <span className="hoy__skeleton-lines">
            <span className="skeleton" />
            <span className="skeleton" />
          </span>
        </div>
      </TurtlePerch>
      <div className="hoy__skeleton hoy__skeleton--agenda glass" aria-hidden="true">
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
      </div>
      <div className="hoy__skeleton hoy__skeleton--photos" aria-hidden="true">
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
      </div>
    </div>
  )
}

/**
 * Hoy por etapas (H, D68): la cabecera con su foto y el engranaje de Ajustes y, debajo, los bloques que
 * tienen razón de estar a su edad (`todayBlocks`). Con dos meses manda el sueño; con dos años, sin siestas
 * que apuntar, su semana en fotos, y el sueño queda en una fila.
 */
export function HoyScreen() {
  const child = useChild()
  const nav = useNav()
  const now = useNow()
  const day = today(now)
  const { store } = useServices()
  const result = useTodayFacts(child, day)
  const ready = result && result !== 'error' ? result : null

  // Arranque (encargo 001, H6): al abrir en frío, su edad cuenta los días desde la última vez y el anillo de su
  // foto avanza con ella. Antes de nacer, la cuenta atrás de siempre, quieta.
  const birth = child.data.birthDate
  const born = child.data.born !== false
  // Por niña: el cuaderno de prueba y el real (o dos niñas en el mismo navegador) no se cuentan el uno desde el otro.
  const boot = useBootCount(`age-days.${child.id}`, born ? Math.max(0, diffDays(birth, day)) : 0)
  const shownDay = born ? addDays(birth, boot.value) : day
  const age = born ? formatAge(birth, shownDay) : formatAgeOrExpected(child.data, day)
  // Mientras cuenta, la edad de verdad reserva su sitio: si no, al pasar los días a dos cifras la línea salta a dos
  // renglones y lo de debajo baja y sube.
  const counting = born && boot.value !== Math.max(0, diffDays(birth, day))
  const finalAge = counting ? formatAge(birth, day) : null

  // El arranque de los demás: en frío, lo de Hoy sube 8 px, uno tras otro. La escena se queda quieta (Cristal 1.3,
  // D24 de la casa; 011). Solo la primera vez que se pinta Hoy tras arrancar, con la app a la vista y sin «menos
  // animaciones».
  const [rise, setRise] = useState(() => isColdStart() && !reducedMotion())
  useEffect(() => {
    if (!rise) return
    // Acabado el arranque, lo que aparezca después (un aviso, un bloque nuevo) ya no sube.
    const t = window.setTimeout(() => setRise(false), tokenMs('--dur-scene') + 100)
    return () => window.clearTimeout(t)
  }, [rise])

  // Los avisos de alimentación se recalculan al abrir Hoy y con cada cambio de lo que los decide, haya o no
  // una idea que enseñar.
  const syncKey = ready?.data.foodRemindersKey ?? ''
  useEffect(() => {
    if (syncKey) void syncFoodReminders(store, child)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- syncKey resume todo lo que decide los avisos de alimentación
  }, [syncKey])

  return (
    <div className="hoy">
      <TabHeader
        hero
        className="hoy__head"
        kicker={
          <>
            {capitalize(weekday(day))}, {formatLongDate(day).replace(/ de \d{4}$/, '')}
            <HoySync />
          </>
        }
        title={child.data.name}
        sub={
          <span className="hoy__age">
            {finalAge && (
              <span className="hoy__age-reserve" aria-hidden="true">
                {keep(finalAge)}
              </span>
            )}
            {/* Lo que se ve (y cuenta al abrir) no lo lee el lector; lee la región de al lado, que solo cambia una vez:
                vacía mientras cuenta y con la edad de verdad al acabar (Cristal 1.4 §12; 011). */}
            <span aria-hidden="true">{born && boot.mode === 'fade' ? <span className="boot-fade">{keep(age)}</span> : keep(age)}</span>
            <span className="visually-hidden" aria-live="polite" data-testid="hoy-age-live">
              {counting ? '' : age}
            </span>
          </span>
        }
        actions={
          <button className="icon-btn" aria-label="Ajustes" onClick={() => nav.push(to.settings)}>
            <Icon name="settings" size="lg" />
          </button>
        }
        aside={<ProfilePhoto progress={born ? monthProgress(birth, shownDay) : undefined} />}
      />

      {/* Mientras carga, la cabecera y la forma de lo que viene: las consultas son cortas y van a la vez, así que los bloques llegan juntos. */}
      <div className={`screen__body hoy__body${rise ? ' hoy__body--rise' : ''}`} aria-busy={!result || undefined}>
        {result === 'error' ? (
          <div className="hoy__error glass" role="alert">
            <Icon name="error" size="lg" />
            <p>No se ha podido leer lo de hoy. Vuestros datos no se han tocado: reabrid la app.</p>
          </div>
        ) : !ready ? (
          <HoySkeletons />
        ) : (
          shownBlocks(ready).map((block, i) => {
            const el = <Block key={block} block={block} facts={ready.facts} data={ready.data} child={child} day={day} />
            // La tortuga (005) se apoya en el primero, sea cual sea: no va ligada al sueño.
            return i === 0 ? (
              <TurtlePerch key={block} screen="hoy">
                {el}
              </TurtlePerch>
            ) : (
              el
            )
          })
        )}
      </div>
    </div>
  )
}

/** Los bloques que se pintan: los de `todayBlocks`, sin los que se quedarían vacíos (así el primero es de verdad el primero). */
function shownBlocks({ facts, data }: { facts: TodayFacts; data: TodayData }): TodayBlock[] {
  return todayBlocks(facts).filter((b) => (b !== 'past' || !!data.past) && (b !== 'development' || !!data.development))
}

/** Cada bloque con su trozo de datos: ninguno consulta por su cuenta. */
function Block({ block, facts, data, child, day }: { block: TodayBlock; facts: TodayFacts; data: TodayData; child: Entry<'child'>; day: IsoDate }) {
  const birth = child.data.birthDate
  switch (block) {
    case 'expecting':
      return <ExpectingCard due={birth} />
    case 'medication':
      // Mientras toma algo (D45), qué toca y «Dada», a mano.
      return (
        <Section kicker="Medicación">
          <MedicationRows items={data.meds} />
        </Section>
      )
    case 'sleep':
      return <SleepBlock sessions={data.sleeps} day={day} ageDays={facts.ageDays} />
    case 'sleep-row':
      return <SleepRow lastDate={facts.lastSleepDate} />
    case 'pending':
      return <PendingBlock upcoming={data.upcoming} day={day} />
    case 'upcoming':
      return <UpcomingBlock upcoming={data.upcoming} day={day} />
    case 'week':
      return <WeekBlock week={data.week} birth={birth} day={day} featured={!sleepFeatured(facts)} />
    case 'past':
      return data.past && <PastBlock past={data.past} birth={birth} />
    case 'development':
      return data.development && <DevelopmentBlock idea={data.development} />
    case 'ideas':
      return <IdeasBlock ideas={data.ideas} day={day} />
    case 'first-steps':
      return <FirstSteps expecting={!facts.born} />
  }
}
