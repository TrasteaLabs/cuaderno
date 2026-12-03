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
        <p className="muted">Vuestros datos están bien. Volved atrás e intentadlo de nuevo; si se repite, contádselo a quien mantiene la app.</p>
        <p className="faint screen-error__detail">{this.state.error.message}</p>
        {this.props.onBack && (
          <button className="btn btn--primary" onClick={this.props.onBack}>
            Volver
          </button>
        )}
      </div>
    )
  }
}
