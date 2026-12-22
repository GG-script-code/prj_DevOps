import * as Sentry from '@sentry/react';

// Valori inseriti nella build, quindi pubblici. Il DSN permette solo di inviare errori.
const dsn = import.meta.env.VITE_SENTRY_DSN;

/** Invia a Sentry gli errori JavaScript. Senza VITE_SENTRY_DSN resta disattivato. */
export function initMonitoring() {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_APP_ENV,
    release: import.meta.env.VITE_RELEASE,
    // Nessun dato sull'utente, e nessun URL con il testo cercato
    dataCollection: { userInfo: false },
    beforeBreadcrumb: (breadcrumb) =>
      ['fetch', 'xhr', 'navigation'].includes(breadcrumb.category) ? null : breadcrumb,
  });
}

/** Opzioni di createRoot: segnalano gli errori di React, gestiti e non. */
export const reactErrorHandlers = {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
};
