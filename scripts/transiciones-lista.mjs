// Las transiciones del inventario (encargo 014): cada una desde su sitio real y con toques. `from` lleva hasta el
// sitio (sin medir), `open` es lo que se mide al abrir y `close` al volver (sin él, el botón de atrás de la barra).
// `back: false`, solo se mide la ida. Los nombres de los botones son los que lee el lector de pantalla; los de las
// filas empiezan por su título (`r(...)`). El cuaderno es el de `__seed()` (Lucía, unos cinco meses de datos).
const r = (title) => (p) => p.getByRole('button', { name: new RegExp('^' + title) })
const sel = (css) => (p) => p.locator(css)
const top = '.app > section.screen:not([inert]):not(.is-leaving) '

/** Toca y espera a que se quede quieto (para los pasos de `from`). */
const go =
  (...steps) =>
  async (h) => {
    for (const s of steps) {
      if (typeof s === 'string' && ['Hoy', 'Diario', 'Recuerdos', 'Lucía'].includes(s)) await h.tab(s)
      else await h.tap(s)
      await h.settle()
    }
  }
const esc = (h) => h.page.keyboard.press('Escape')

/** Una pantalla abierta desde `from` con un toque en `tap`. */
const screen = (name, from, tap, extra = {}) => ({ name, from: go(...from), open: (h) => h.tap(tap), ...extra })

export const TRANSITIONS = [
  // Pestañas (fade through de M3).
  { name: 'Hoy → Diario (pestaña)', open: (h) => h.tab('Diario'), back: false },
  { name: 'Diario → Recuerdos (pestaña)', from: go('Diario'), open: (h) => h.tab('Recuerdos'), back: false },
  { name: 'Recuerdos → Lucía (pestaña)', from: go('Recuerdos'), open: (h) => h.tab('Lucía'), back: false },
  { name: 'Lucía → Hoy (pestaña)', from: go('Lucía'), open: (h) => h.tab('Hoy'), back: false },

  // Desde Hoy.
  screen('Hoy → Ajustes', [], 'Ajustes'),
  screen('Hoy → Calendario', [], 'Ver el calendario'),
  screen('Hoy → Sueño de hoy', [], sel('.sleep-day__open')),
  { name: 'Hoy → hoja del sueño', open: (h) => h.tap(sel('.sleep-day__main')), close: esc },

  // Desde el Diario.
  screen('Diario → Buscar', ['Diario'], 'Buscar'),
  screen('Diario → Calendario', ['Diario'], 'Calendario'),
  { name: 'Diario → un registro (hoja)', from: go('Diario'), open: (h) => h.tap(sel(top + 'button.tl-item:not(.tl-item--quiet)')) },
  { name: 'Diario → un registro → Editar', from: go('Diario', sel(top + 'button.tl-item:not(.tl-item--quiet)')), open: (h) => h.tap('Editar') },
  { name: 'Diario → Ir a un mes (hoja suelta)', from: go('Diario'), open: (h) => h.tap('Ir a un mes'), close: esc },

  // Desde Recuerdos.
  screen('Recuerdos → Mes a mes', ['Recuerdos'], r('Mes a mes')),
  screen('Recuerdos → Este mes', ['Recuerdos'], r('Este mes')),
  screen('Recuerdos → Momentos', ['Recuerdos'], r('Momentos')),
  screen('Recuerdos → Su desarrollo', ['Recuerdos'], r('Su desarrollo')),
  screen('Recuerdos → Cartas', ['Recuerdos'], r('Cartas para ella')),
  screen('Recuerdos → Su voz', ['Recuerdos'], r('Su voz')),
  screen('Recuerdos → Álbumes', ['Recuerdos'], r('Álbumes')),
  screen('Recuerdos → Mirar juntas', ['Recuerdos'], r('Mirar juntas'), { close: (h) => h.tap('Salir de Mirar juntas') }),
  screen('Recuerdos → Mes a mes → un mes', ['Recuerdos', r('Mes a mes')], sel(top + '.month-cell')),
  screen('Recuerdos → Su desarrollo → Apuntar (hoja)', ['Recuerdos', r('Su desarrollo')], 'Apuntar'),
  screen('Recuerdos → Momentos → Apuntar (hoja)', ['Recuerdos', r('Momentos')], 'Apuntar'),
  screen('Recuerdos → Álbumes → un álbum', ['Recuerdos', r('Álbumes')], sel(top + 'button.grow')),

  // Desde su pestaña.
  screen('Lucía → Ajustes', ['Lucía'], 'Ajustes'),
  screen('Lucía → Su ficha', ['Lucía'], sel(top + '.expediente__id')),
  screen('Lucía → Vacunas', ['Lucía'], r('Vacunas')),
  screen('Lucía → Crecimiento', ['Lucía'], r('Crecimiento')),
  screen('Lucía → Consultas', ['Lucía'], r('Consultas')),
  screen('Lucía → Médicos y centros', ['Lucía'], r('Médicos y centros')),
  screen('Lucía → Papeles', ['Lucía'], r('Papeles')),
  screen('Lucía → Alimentación', ['Lucía'], r('Alimentación')),
  screen('Lucía → Vacunas → Registrar vacuna (hoja)', ['Lucía', r('Vacunas')], 'Registrar vacuna'),
  screen('Lucía → Crecimiento → Nueva medida (hoja)', ['Lucía', r('Crecimiento')], 'Nueva medida'),
  screen('Lucía → Consultas → nueva visita (hoja)', ['Lucía', r('Consultas')], 'Apuntar una visita al médico'),
  screen('Lucía → Médicos y centros → añadir (hoja)', ['Lucía', r('Médicos y centros')], 'Añadir médico o centro'),
  screen('Lucía → Papeles → Añadir trámite (hoja)', ['Lucía', r('Papeles')], r('Añadir')),
  screen('Hoy → Sueño de hoy → Tendencias', [sel('.sleep-day__open')], 'Tendencias y guía'),
  { name: 'Lucía → Su ficha → Editar ficha (hoja suelta)', from: go('Lucía', sel(top + '.expediente__id')), open: (h) => h.tap('Editar ficha'), close: esc },

  // Ajustes (pantalla sobre pantalla).
  ...[
    ['Notificaciones', 'Notificaciones'],
    ['Sincronización', 'Sincronización'],
    ['Copia de seguridad', 'Copia de seguridad'],
    ['Almacenamiento', 'Almacenamiento'],
    ['Su archivo', 'Su archivo'],
    ['Este móvil', 'Este móvil'],
    ['Asistente', 'Asistente'],
    ['Cuaderno de prueba', 'Cuaderno de prueba'],
    ['Datos de Lucía', 'Datos de'],
  ].map(([n, t]) => screen(`Hoy → Ajustes → ${n}`, ['Ajustes'], r(t))),

  // Atrás a medio entrar y dos atrás seguidos.
  {
    name: 'Ajustes → Notificaciones y atrás a medio entrar',
    from: go('Ajustes'),
    open: async (h) => {
      await h.tap(r('Notificaciones'))
      await h.page.waitForTimeout(120)
      await h.back()
    },
    back: false,
  },
  {
    name: 'Notificaciones → atrás dos veces seguidas',
    from: go('Ajustes', r('Notificaciones')),
    open: async (h) => {
      await h.back()
      await h.page.waitForTimeout(80)
      await h.back()
    },
    back: false,
  },

  // Apuntar: la hoja y cada formulario desde ella.
  { name: 'Apuntar (hoja)', open: (h) => h.tap('Apuntar algo'), close: esc },
  ...['Cita', 'Visita al médico', 'Medicación', 'Medida', 'Alergia o condición', 'Vacuna', 'Documento', 'Trámite', 'Carta para ella', 'Su voz', 'Foto del mes', 'Hito', 'Foto o momento'].map((t) => ({
    name: `Apuntar → ${t}`,
    from: go('Apuntar algo'),
    open: (h) => h.tap(r(t)),
  })),
  { name: 'Apuntar → Sueño pasado (hoja del sueño)', from: go('Apuntar algo'), open: (h) => h.tap(r('Sueño pasado')), close: esc },
]
