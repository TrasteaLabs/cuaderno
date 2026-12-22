import { Component, type ReactNode } from 'react'

/**
 * Red de seguridad: si una pantalla falla al pintarse, se muestra un aviso en su lugar en vez de
 * dejar toda la app en blanco. Los datos no se tocan; volver atrás o reabrir la app lo recupera.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; onBack?: () => void }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="screen-error" role="alert">
        <p className="empty__title">Esta pantalla no se ha podido abrir</p>
        <p className="muted">
          Vuestros datos están bien. {this.props.onBack ? 'Volved atrás e intentadlo de nuevo' : 'Cerrad la app y volved a abrirla'}; si se repite, contádselo a quien mantiene la app.
        </p>
        <details className="faint screen-error__detail">
          <summary>Detalle</summary>
          {this.state.error.message}
        </details>
        {this.props.onBack && (
          <button className="btn btn--primary" onClick={this.props.onBack}>
            Volver
          </button>
        )}
      </div>
    )
  }
}
