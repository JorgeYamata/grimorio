import { Component, type ErrorInfo, type ReactNode } from "react";

// Red de seguridad: si una parte de la pantalla falla, se muestra un aviso en su lugar
// en vez de dejar toda la página en blanco.

interface ErrorBoundaryProps {
  children: ReactNode;
  // Qué parte falló, para el mensaje ("el mapa", "Grimorio"…).
  what: string;
  // true: el botón recarga la página entera (para la red de toda la app).
  reloadPage?: boolean;
}

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Falló ${this.props.what}:`, error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="error-boundary" role="alert">
        <p>Algo falló al mostrar {this.props.what}. Tus datos están a salvo.</p>
        <button
          type="button"
          className="button"
          onClick={() => (this.props.reloadPage ? window.location.reload() : this.setState({ failed: false }))}
        >
          Volver a intentar
        </button>
      </div>
    );
  }
}
