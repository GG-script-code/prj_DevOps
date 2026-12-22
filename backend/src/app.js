import express from 'express';
import { createCache } from './cache.js';
import { ApiError } from './errors.js';
import { createNytClient } from './nytClient.js';

export const SECTIONS = ['home', 'world', 'technology', 'science', 'arts'];
const MAX_QUERY_LENGTH = 100;

export function createApp(config, { log = console.log, captureError = () => {} } = {}) {
  const app = express();
  const nyt = createNytClient(config);
  const cache = createCache(config.cacheTtlMs);

  app.disable('x-powered-by');

  // Log strutturato di ogni richiesta API. Registra il percorso senza query string.
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    const path = req.baseUrl + req.path;
    res.on('finish', () => {
      log(
        JSON.stringify({
          time: new Date().toISOString(),
          method: req.method,
          path,
          status: res.statusCode,
          ms: Date.now() - start,
          ...(res.locals.errorCode && { error: res.locals.errorCode }),
        }),
      );
    });
    next();
  });

  // Indica che il servizio è attivo. Non chiama il NYT: un suo guasto non è un nostro
  // disservizio e ogni controllo consumerebbe la quota della chiave.
  app.get('/health', (req, res) => {
    res.set('Cache-Control', 'no-store').json({
      status: 'ok',
      environment: config.environment,
      version: config.version || null,
      nytApiConfigured: Boolean(config.nytApiKey),
    });
  });

  app.get('/api/news/:section', async (req, res) => {
    const { section } = req.params;
    if (!SECTIONS.includes(section)) {
      throw new ApiError(404, 'SECTION_NOT_FOUND', 'Questa sezione non esiste.');
    }
    const articles = await cache.getOrLoad(`news:${section}`, () => nyt.topStories(section));
    res.json({ articles });
  });

  app.get('/api/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query || query.length > MAX_QUERY_LENGTH) {
      throw new ApiError(
        400,
        'INVALID_QUERY',
        `Scrivi un testo da cercare, al massimo ${MAX_QUERY_LENGTH} caratteri.`,
      );
    }
    const articles = await cache.getOrLoad(`search:${query.toLowerCase()}`, () => nyt.search(query));
    res.json({ articles });
  });

  // Errore simulato, per verificare il monitoraggio senza toccare la produzione
  if (config.environment !== 'production') {
    app.get('/api/debug/error', () => {
      throw new Error('Errore simulato per verificare il monitoraggio');
    });
  }

  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'Risorsa non trovata.');
  });

  // Express riconosce il gestore degli errori dai quattro parametri
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    let error = err;
    if (!(err instanceof ApiError)) {
      // Per esempio un percorso con caratteri non validi: errore del client, non nostro
      error =
        err.status >= 400 && err.status < 500
          ? new ApiError(err.status, 'BAD_REQUEST', 'Richiesta non valida.')
          : new ApiError(500, 'INTERNAL_ERROR', 'Errore interno del server.');
      if (error.status === 500) log(JSON.stringify({ error: 'INTERNAL_ERROR', stack: err.stack }));
    }
    if (error.status >= 500) captureError(err, { code: error.code, path: req.path });
    res.locals.errorCode = error.code;
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
  });

  return app;
}
