// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Scene, SCENE_DEMO_EVENT } from './Scene'
import { DEFAULT_SCENE_COLORS, sceneBackground, sceneFromColors, type SceneColors } from './sceneColors'

const SUNSET: SceneColors = ['#f2a36f', '#f5c9a0', '#d6a9c4']
const css = readFileSync(join(process.cwd(), 'src/ui/scene/scene.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const photoLayer = () => document.querySelector<HTMLElement>('.scene__photo')!

describe('Scene', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('--scene-photo')
  })

  it('una sola, sin lector de pantalla y nunca de noche', () => {
    render(<Scene kind="photo" colors={DEFAULT_SCENE_COLORS} />)
    const scene = document.querySelectorAll('.scene')
    expect(scene).toHaveLength(1)
    expect(scene[0]).toHaveAttribute('aria-hidden', 'true')
    expect(scene[0].closest('[data-night]')).toBeNull()
    expect(scene[0]).not.toHaveAttribute('data-night')
  })

  it('kind foto: la luz de los colores en el tema del momento, también para las pantallas apiladas', () => {
    render(<Scene kind="photo" colors={SUNSET} />)
    expect(document.querySelector('.scene')).toHaveAttribute('data-kind', 'photo')
    const bg = sceneBackground(sceneFromColors(SUNSET, 'light'))
    expect(document.documentElement.style.getPropertyValue('--scene-photo')).toBe(bg)
  })

  it('en oscuro, la banda del oscuro', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    render(<Scene kind="photo" colors={SUNSET} />)
    expect(document.documentElement.style.getPropertyValue('--scene-photo')).toBe(sceneBackground(sceneFromColors(SUNSET, 'dark')))
  })

  it('cambia sola si cambia el tema', async () => {
    render(<Scene kind="photo" colors={SUNSET} />)
    await act(async () => document.documentElement.setAttribute('data-theme', 'dark'))
    expect(document.documentElement.style.getPropertyValue('--scene-photo')).toBe(sceneBackground(sceneFromColors(SUNSET, 'dark')))
  })

  it('kind trabajo: la luz de la foto se apaga y queda la nube', () => {
    render(<Scene kind="work" colors={SUNSET} />)
    expect(document.querySelector('.scene')).toHaveAttribute('data-kind', 'work')
    expect(css).toMatch(/\.scene\[data-kind='work'\] \.scene__photo\s*\{[^}]*opacity:\s*0/)
  })

  it('las herramientas de prueba la pintan con otros colores (__demo.scene)', async () => {
    render(<Scene kind="photo" colors={DEFAULT_SCENE_COLORS} />)
    await act(async () => window.dispatchEvent(new CustomEvent(SCENE_DEMO_EVENT, { detail: { colors: SUNSET } })))
    expect(document.documentElement.style.getPropertyValue('--scene-photo')).toBe(sceneBackground(sceneFromColors(SUNSET, 'light')))
  })

  it('sin animación en reposo: nada de keyframes y solo un fundido de opacidad al cambiar', () => {
    expect(css).not.toMatch(/@keyframes|animation/)
    const transitions = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1])
    for (const t of transitions) expect(t).toMatch(/^opacity var\(--dur-wide\) var\(--ease-house\)$/)
    render(<Scene kind="photo" colors={SUNSET} />)
    const before = photoLayer().getAttribute('style')
    render(<Scene kind="photo" colors={SUNSET} />)
    expect(photoLayer().getAttribute('style')).toBe(before)
  })
})
