import * as Sentry from '@sentry/node';

/**
 * Invia a Sentry gli errori del server. Senza SENTRY_DSN resta disattivato.
 *
 * Le integrazioni sono scelte una per una: quelle predefinite registrano anche le
 * richieste HTTP, e l'URL del NYT contiene la chiave API.
 */
export function initMonitoring({ sentryDsn, environment, version }) {
  if (!sentryDsn) return;
  Sentry.init({
    dsn: sentryDsn,
    environment,
    release: version || undefined,
    defaultIntegrations: false,
    integrations: [
      Sentry.onUncaughtExceptionIntegration(),
      Sentry.onUnhandledRejectionIntegration(),
      Sentry.contextLinesIntegration(),
      Sentry.nodeContextIntegration(),
    ],
  });
}

/** Lo stesso codice di errore forma un solo problema in Sentry, qualunque sia la route. */
export function captureError(err, { code, path }) {
  Sentry.captureException(err, {
    tags: { code, path },
    ...(code !== 'INTERNAL_ERROR' && { fingerprint: [code] }),
  });
}

/** Attende l'invio degli errori in coda prima dell'arresto. */
export const flushMonitoring = () => Sentry.close(2000);
