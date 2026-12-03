import { createContext, useContext } from 'react'
import type { Notebook } from './services'

export interface NotebookControl {
  notebook: Notebook
  /** Cierra el cuaderno abierto y abre el otro (vuelve siempre a Hoy). */
  switchTo(n: Notebook): void
  /** Solo en el de prueba: lo vacía y lo vuelve a llenar con los datos de ejemplo. */
  resetDemo(stage?: DemoStage): Promise<void>
}

export const NotebookContext = createContext<NotebookControl | null>(null)

export function useNotebook(): NotebookControl {
  const c = useContext(NotebookContext)
  if (!c) throw new Error('Sin control de cuaderno')
  return c
}

/** Nombre y edad de la niña ficticia del cuaderno de prueba. */
export const DEMO = { name: 'Bebé de prueba', ageDays: 460 }

/**
 * Con qué empieza el cuaderno de prueba: una bebé de unos meses, una que aún no ha nacido o, para las pantallas
 * vacías (`__demo.empty`), uno recién creado: solo la niña, nacida hace tres días, sin nada apuntado. Para el sueño
 * de las primeras semanas (`__demo.newborn`, encargo 013), una recién nacida con una semana de sueño apuntada.
 * Con `hermanos` o `gemelos` (017), la de siempre y un hermano del otro sexo, más pequeño o del mismo día.
 */
export type DemoStage = 'nacida' | 'sin-nacer' | 'vacia' | 'recien-nacida' | 'hermanos' | 'gemelos'

/**
 * Versión de los datos de ejemplo. Se sube cuando cambian (p. ej., los dibujos de la 0.13): el cuaderno de
 * prueba creado antes avisa de que hay datos nuevos y ofrece empezar de cero.
 */
export const DEMO_DATA_VERSION = 7
export const META_DEMO_DATA = 'demo_data_version'
