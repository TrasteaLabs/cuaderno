// El juez del inventario de transiciones (encargo 014): qué fotogramas enseñan algo que no debe verse. Puro, sin
// navegador: lo usa `transiciones.mjs` y lo prueba `transiciones-juez.test.mjs`.
//
// Cada fotograma es la lista de capas que muestrea la página (`SAMPLER` de abajo): { id, label, kind, seen, empty,
// notFound, text }. `seen` es cuánto se ve de esa capa (su opacidad por lo que dejan pasar las de encima).
//
// La regla (plan del 014, «Movimiento»): en ningún fotograma se ve algo que no sea la pantalla que se va, la que
// llega o el fondo de la escena. «La que se va» y «la que llega» son lo que se veía en reposo antes y después.

/** Por debajo de esto, una capa no se ve (un 3 % de opacidad no se distingue sobre la escena). */
export const SEEN = 0.03

/** Lo que se ve en reposo: los id de las capas con `seen` por encima del umbral. */
export function restingIds(frame) {
  return new Set(frame.filter((l) => l.seen > SEEN).map((l) => l.id))
}

/**
 * Los problemas de una transición: `before` y `after`, las capas en reposo antes y después; `frames`, los fotogramas
 * entre medias ({ t, layers }). Devuelve [{ kind, t, label, detail }], el primero de cada clase y capa.
 */
export function judge(before, frames, after) {
  const allowed = new Set([...restingIds(before), ...restingIds(after)])
  // Y la de arriba de cada fotograma: la que llega o se va aunque no se quede (atrás a medio entrar).
  for (const f of frames) {
    // La más alta, se vea o no: en el hueco del eje X la de arriba no se ve y lo que asoma debajo sigue contando.
    const t = [...f.layers].reverse().find((l) => l.kind !== 'bars')
    if (t) allowed.add(t.id)
    // Lo que sale de la pila es «la que se va» (dos atrás seguidos: la de en medio también se va).
    for (const l of f.layers) if (l.leaving) allowed.add(l.id)
  }
  const out = []
  const seenKey = new Set()
  const add = (kind, t, label, detail) => {
    const k = `${kind}|${label}`
    if (seenKey.has(k)) return
    seenKey.add(k)
    out.push({ kind, t, label, detail })
  }
  // Lo que llega: lo de arriba del todo que se ve en reposo después.
  const top = [...after].reverse().find((l) => l.seen > SEEN && l.kind !== 'bars')
  const finalText = top ? (after.find((l) => l.id === top.id)?.text ?? 0) : 0
  for (const f of frames) {
    for (const l of f.layers) {
      if (l.seen <= SEEN) continue
      if (!allowed.has(l.id)) add('asoma', f.t, l.label, `se ve al ${Math.round(l.seen * 100)} %`)
      if (l.notFound) add('no-encontrada', f.t, l.label, '«Aquí no hay nada»')
      if (top && l.id === top.id) {
        if (l.empty && !l.skel && l.seen > 0.05) add('vacia', f.t, l.label, 'se ve sin contenido')
        else if (!l.skel && l.seen > 0.3 && finalText > 40 && l.text < finalText * 0.5) add('a-medias', f.t, l.label, `${l.text} de ${finalText} caracteres`)
      }
    }
  }
  for (const l of after) {
    if (l.seen > SEEN && l.notFound) add('no-encontrada', 'reposo', l.label, '«Aquí no hay nada»')
    if (l.seen > SEEN && l.saves > 1) add('dos-guardar', 'reposo', l.label, `${l.saves} «Guardar» a la vista`)
  }
  return out
}

/**
 * El muestreo, en la página: se pasa como texto a `page.evaluate`. `window.__tx.start()` empieza a guardar un
 * fotograma por `requestAnimationFrame`; `window.__tx.stop()` los devuelve; `window.__tx.snap()` da uno suelto.
 */
export const SAMPLER = String.raw`(() => {
  if (window.__tx) return
  let ids = 0
  const id = (el) => (el.__txid ??= ++ids)
  const label = (el) => {
    if (el.classList.contains('shell-bars')) return 'barra de pestañas'
    if (el.dataset?.root === 'true') return 'pestaña ' + (el.dataset.tab || '?')
    const t = [...el.querySelectorAll('.topbar__title, .sheet__title, h1, h2')].map((n) => n.textContent.trim()).find(Boolean)
    const kind = el.classList.contains('screen--sheet') ? 'hoja ' : el.classList.contains('sheet') ? 'hoja suelta ' : ''
    return kind + (t ? '«' + t.slice(0, 32) + '»' : '(sin título)')
  }
  const kindOf = (el) => (el.classList.contains('shell-bars') ? 'bars' : el.dataset?.root === 'true' ? 'root' : el.classList.contains('screen--sheet') || el.classList.contains('sheet') ? 'sheet' : 'screen')
  const body = (el) => {
    let text = 0
    let media = 0
    const walk = (n) => {
      for (const c of n.children) {
        if (c.classList.contains('topbar') || c.classList.contains('sheet__grip')) continue
        if (/^(IMG|SVG|svg|CANVAS|VIDEO|INPUT|TEXTAREA|SELECT)$/.test(c.tagName) || c.classList.contains('skeleton')) media++
        walk(c)
      }
    }
    walk(el)
    const clone = el.textContent || ''
    const head = el.querySelector('.topbar')?.textContent || ''
    text = Math.max(0, clone.replace(/\s+/g, '').length - head.replace(/\s+/g, '').length)
    return { text, empty: text === 0 && media === 0 }
  }
  const layers = () => {
    const els = [...document.querySelectorAll('.app > section.screen, .app > .shell-bars, .sheet')]
    const rows = []
    els.forEach((el, dom) => {
      const cs = getComputedStyle(el)
      if (cs.display === 'none') return
      let op = parseFloat(cs.opacity)
      // La opacidad de lo de fuera (una hoja suelta dentro de su capa).
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) op *= parseFloat(getComputedStyle(p).opacity)
      const visible = cs.visibility !== 'hidden' && op > 0.001
      const m = new DOMMatrixReadOnly(cs.transform === 'none' ? undefined : cs.transform)
      const z = parseInt(cs.zIndex, 10)
      rows.push({ el, dom, z: Number.isFinite(z) ? z : el.classList.contains('sheet') ? 100 : 0, op: visible ? op : 0, tx: m.m41, ty: m.m42 })
    })
    rows.sort((a, b) => b.z - a.z || b.dom - a.dom)
    let pass = 1
    const out = []
    for (const r of rows) {
      const kind = kindOf(r.el)
      const b = body(r.el)
      const saves = [...r.el.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Guardar' && x.getClientRects().length).length
      out.push({ id: id(r.el), label: label(r.el), kind, seen: Math.round(pass * r.op * 1000) / 1000, text: b.text, empty: b.empty, notFound: (r.el.textContent || '').includes('Aquí no hay nada'), saves, leaving: r.el.classList.contains('is-leaving'), skel: r.el.querySelectorAll('.skeleton').length })
      // Una pantalla entera (no la pestaña, que deja ver la escena; no la hoja) tapa lo de debajo si está en su sitio.
      if (kind === 'screen' && Math.abs(r.tx) < 0.5 && Math.abs(r.ty) < 0.5) pass *= 1 - r.op
    }
    return out.reverse()
  }
  let frames = []
  let on = false
  // Para la captura a mitad: se congela el tiempo de la página en el primer fotograma malo (los muelles van por
  // requestAnimationFrame y lo de CSS se pausa), se captura y se suelta.
  const raf = window.requestAnimationFrame.bind(window)
  let held = null
  window.requestAnimationFrame = (cb) => (held ? (held.push(cb), 0) : raf(cb))
  let watch = null
  const loop = () => {
    if (!on) return
    const ls = layers()
    frames.push({ t: performance.timeOrigin + performance.now(), layers: ls })
    if (watch && ls.some((l) => l.seen > 0.03 && (!watch.includes(l.label) || l.notFound || (l.empty && l.kind !== 'bars' && l.seen > 0.05)))) {
      watch = null
      held = []
      for (const a of document.getAnimations()) a.pause()
      window.__txFrozen = true
    }
    raf(loop)
  }
  window.__tx = {
    snap: () => layers(),
    freeze(labels) {
      watch = labels
    },
    thaw() {
      for (const a of document.getAnimations()) if (a.playState === 'paused') a.play()
      const q = held || []
      held = null
      watch = null
      window.__txFrozen = false
      for (const cb of q) raf(cb)
    },
    start() {
      frames = []
      on = true
      raf(loop)
    },
    stop() {
      on = false
      return frames
    },
  }
})()`
