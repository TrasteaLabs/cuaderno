// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Path } from '../domain/paths'
import { RouterProvider, useNav, useNavState } from './router'

const VACUNAS = '/vacunas' as Path

const wrapper = ({ children }: { children: ReactNode }) => createElement(RouterProvider, null, children)
const useBoth = () => ({ nav: useNav(), state: useNavState() })

beforeEach(() => {
  window.history.replaceState(null, '', '#/hoy')
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('navegar (D83: lo que se abre sube desde abajo; ya no nace de lo que se toca)', () => {
  it('push abre la pantalla sin guardar de dónde se tocó', async () => {
    const { result } = renderHook(useBoth, { wrapper })
    act(() => result.current.nav.push(VACUNAS))
    await waitFor(() => expect(result.current.state.stack).toHaveLength(1))
    expect(result.current.state.stack[0]).not.toHaveProperty('from')
    expect(result.current.state.change).toEqual({ kind: 'push' })
  })

  it('atrás cierra la de arriba', async () => {
    const { result } = renderHook(useBoth, { wrapper })
    act(() => result.current.nav.push(VACUNAS))
    await waitFor(() => expect(result.current.state.stack).toHaveLength(1))
    act(() => result.current.nav.back())
    await waitFor(() => expect(result.current.state.stack).toHaveLength(0))
    expect(result.current.state.change).toEqual({ kind: 'back' })
  })

  it('cambiar de pestaña es un fundido', async () => {
    const { result } = renderHook(useBoth, { wrapper })
    act(() => result.current.nav.setTab('diario'))
    expect(result.current.state.tab).toBe('diario')
    expect(result.current.state.change).toEqual({ kind: 'tab' })
  })
})
