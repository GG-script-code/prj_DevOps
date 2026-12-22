import { Component } from 'react';
import ErrorState from './ErrorState';

/** Se un componente va in errore, mostra un messaggio al posto di una pagina bianca. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        message="La pagina ha avuto un problema imprevisto."
        onRetry={() => window.location.reload()}
      />
    );
  }
}
