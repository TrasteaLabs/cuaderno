import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/dm-serif-display/latin-400.css'
import '@fontsource/dm-serif-display/latin-400-italic.css'
// Las cartas y su voz (D82)
import '@fontsource/newsreader/latin-400.css'
import '@fontsource/newsreader/latin-400-italic.css'
// Letra manuscrita de los álbumes (D34)
import '@fontsource-variable/caveat/wght.css'
import './ui/fonts.css'
import './ui/tokens.css'
import './ui/base.css'
import './ui/app.css'
import './ui/guides.css'
// Las filas y la cabecera de pestaña, justo antes de memories.css: así conservan su sitio en la cascada.
import './ui/rows.css'
import './ui/memories.css'
import './ui/album.css'
import { App } from './app/App'
import { applyTheme } from './ui/theme'
import { watchTextScale } from './ui/textScale'
import { watchInputModality } from './ui/inputModality'
import { setupWebApp } from './sw/register'
import { captureWebLogin } from './sync/auth'

// Al volver de Google (web), el permiso viene en el fragmento: se recoge antes de que lo lea el enrutador.
captureWebLogin()
applyTheme()
watchTextScale()
watchInputModality()
setupWebApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
