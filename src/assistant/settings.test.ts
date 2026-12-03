import { describe, expect, it } from 'vitest'
import { changesSince } from '../store/merge'
import { memoryStore } from '../test/memoryStore'
import { activate, readKey, readSettings, removeKey, saveKey, setEnabled, setProvider, setSpeak, setTurtle } from './settings'

const KEY = 'sk-inventada-1111-2222-ABCD'

describe('Ajustes del asistente', () => {
  it('de fábrica: apagado, sin proveedor, tortuga a la vista y sin clave (H1)', async () => {
    const s = await memoryStore()
    expect(await readSettings(s)).toEqual({ enabled: false, provider: null, turtle: true, speak: true, noticeAccepted: [], keyTail: null })
  })

  it('activate guarda el aviso aceptado de ese proveedor y activa', async () => {
    const s = await memoryStore()
    await activate(s, 'anthropic')
    const st = await readSettings(s)
    expect(st.enabled).toBe(true)
    expect(st.provider).toBe('anthropic')
    expect(st.noticeAccepted).toEqual(['anthropic'])
    await activate(s, 'openai')
    expect((await readSettings(s)).noticeAccepted).toEqual(['anthropic', 'openai'])
  })

  it('sin aceptar el aviso no se activa (H2)', async () => {
    const s = await memoryStore()
    await expect(setEnabled(s, true)).rejects.toThrow()
    expect((await readSettings(s)).enabled).toBe(false)
  })

  it('cambiar a un proveedor sin su aviso no cambia nada: sigue con el anterior', async () => {
    const s = await memoryStore()
    await activate(s, 'anthropic')
    expect(await setProvider(s, 'gemini')).toBe(false)
    expect((await readSettings(s)).provider).toBe('anthropic')
    await activate(s, 'gemini')
    expect(await setProvider(s, 'anthropic')).toBe(true)
    expect((await readSettings(s)).provider).toBe('anthropic')
  })

  it('apagar y volver a encender no pide otra vez el aviso', async () => {
    const s = await memoryStore()
    await activate(s, 'anthropic')
    await setEnabled(s, false)
    expect((await readSettings(s)).enabled).toBe(false)
    await setEnabled(s, true)
    expect((await readSettings(s)).enabled).toBe(true)
  })

  it('la tortuga se esconde y se vuelve a enseñar', async () => {
    const s = await memoryStore()
    await setTurtle(s, false)
    expect((await readSettings(s)).turtle).toBe(false)
    await setTurtle(s, true)
    expect((await readSettings(s)).turtle).toBe(true)
  })

  // 006 P8 (H15): «Leer en voz alta» está encendido si hay voz; apagarlo es `assistant_speak` = '0' en `meta` (no viaja).
  it('leer en voz alta: encendido de fábrica, se apaga con «0» en assistant_speak y se vuelve a encender sin clave', async () => {
    const s = await memoryStore()
    expect((await readSettings(s)).speak).toBe(true)
    await setSpeak(s, false)
    expect(await s.getMeta('assistant_speak')).toBe('0')
    expect((await readSettings(s)).speak).toBe(false)
    await setSpeak(s, true)
    expect(await s.getMeta('assistant_speak')).toBeNull()
    expect((await readSettings(s)).speak).toBe(true)
  })

  it('saveKey, keyTail y removeKey (H4)', async () => {
    const s = await memoryStore()
    await activate(s, 'anthropic')
    await saveKey(s, 'anthropic', `  ${KEY}\n`)
    expect(await readKey(s, 'anthropic')).toBe(KEY)
    const st = await readSettings(s)
    expect(st.keyTail).toBe('ABCD')
    expect(JSON.stringify(st)).not.toContain(KEY)
    // La clave es de su proveedor: otro no la ve.
    expect(await readKey(s, 'openai')).toBeNull()
    await removeKey(s, 'anthropic')
    expect(await readKey(s, 'anthropic')).toBeNull()
    expect((await readSettings(s)).keyTail).toBeNull()
  })

  it('una clave vacía no se guarda', async () => {
    const s = await memoryStore()
    await expect(saveKey(s, 'anthropic', '   ')).rejects.toThrow()
    expect(await readKey(s, 'anthropic')).toBeNull()
  })

  it('un valor raro en meta no rompe la lectura', async () => {
    const s = await memoryStore()
    await s.setMeta('assistant_provider', 'skynet')
    await s.setMeta('assistant_notice', '{no es json')
    expect(await readSettings(s)).toMatchObject({ provider: null, noticeAccepted: [] })
    await s.setMeta('assistant_notice', '["openai","skynet",3]')
    expect((await readSettings(s)).noticeAccepted).toEqual(['openai'])
  })

  it('nada del asistente sale en lo que viaja por Drive (H3)', async () => {
    const s = await memoryStore()
    await s.create({ type: 'note', date: '2026-11-01', data: { text: 'algo', files: [] } })
    await activate(s, 'anthropic')
    await saveKey(s, 'anthropic', KEY)
    await setTurtle(s, false)
    await setSpeak(s, false)
    const dump = JSON.stringify(await changesSince(s))
    expect(dump).not.toContain('assistant')
    expect(dump).not.toContain(KEY)
    expect(dump).not.toContain('ABCD')
  })
})
