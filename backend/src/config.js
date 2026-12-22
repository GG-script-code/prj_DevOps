const ENVIRONMENTS = ['development', 'staging', 'production'];

function positiveInteger(name, value, fallback) {
  if (value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`${name} deve essere un numero intero positivo.`);
  }
  return number;
}

/**
 * Legge la configurazione dalle variabili d'ambiente e la valida all'avvio.
 * La chiave NYT mancante non blocca il server: /health risponde comunque e
 * le route delle notizie restituiscono un errore esplicito.
 */
export function loadConfig(env = process.env) {
  const environment = env.APP_ENV || 'development';
  if (!ENVIRONMENTS.includes(environment)) {
    throw new Error(`APP_ENV deve essere uno tra: ${ENVIRONMENTS.join(', ')}.`);
  }

  return {
    environment,
    // Render indica qui il commit pubblicato
    version: env.RENDER_GIT_COMMIT || '',
    sentryDsn: (env.SENTRY_DSN || '').trim(),
    port: positiveInteger('PORT', env.PORT, 3000),
    nytApiKey: (env.NYT_API_KEY || '').trim(),
    nytBaseUrl: 'https://api.nytimes.com/svc',
    nytTimeoutMs: positiveInteger('NYT_TIMEOUT_MS', env.NYT_TIMEOUT_MS, 6000),
    cacheTtlMs: positiveInteger('CACHE_TTL_SECONDS', env.CACHE_TTL_SECONDS, 300) * 1000,
  };
}
