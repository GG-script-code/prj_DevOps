import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createFakeNyt, FAKE_KEY } from '../dev/fakeNyt.js';

const listen = (server) =>
  new Promise((resolve) => {
    const instance = server.listen(0, '127.0.0.1', () => resolve(instance));
  });
const close = (server) =>
  new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
const reply = (status, body) => (req, res) => res.writeHead(status).end(body);

const fake = createFakeNyt();
let servers = [];
let logs = [];
let captured = [];

/** Avvia il back end vero, collegato al NYT finto, e restituisce una funzione per chiamarlo. */
async function start(overrides = {}) {
  const app = createApp(
    {
      environment: 'development',
      nytApiKey: FAKE_KEY,
      nytBaseUrl: `http://127.0.0.1:${fake.server.address().port}`,
      nytTimeoutMs: 1000,
      cacheTtlMs: 60_000,
      ...overrides,
    },
    {
      log: (line) => logs.push(line),
      captureError: (err, context) => captured.push({ err, ...context }),
    },
  );
  const server = await listen(app);
  servers.push(server);
  return async (path) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
}

beforeAll(() => listen(fake.server));
afterAll(() => close(fake.server));
beforeEach(() => {
  fake.state.calls = 0;
  fake.state.respond = null;
  logs = [];
  captured = [];
});
afterEach(async () => {
  await Promise.all(servers.map(close));
  servers = [];
});

describe('GET /health', () => {
  it('risponde 200 senza chiamare il NYT', async () => {
    const get = await start();
    const { status, body } = await get('/health');
    expect(status).toBe(200);
    expect(body).toEqual({ status: 'ok', environment: 'development', version: null, nytApiConfigured: true });
    expect(fake.state.calls).toBe(0);
  });

  it('resta 200 anche senza chiave e lo segnala', async () => {
    const get = await start({ nytApiKey: '' });
    const { status, body } = await get('/health');
    expect(status).toBe(200);
    expect(body.nytApiConfigured).toBe(false);
  });
});

describe('GET /api/news/:section', () => {
  it('restituisce gli articoli nel formato del front end', async () => {
    const get = await start();
    const { status, body } = await get('/api/news/world');
    expect(status).toBe(200);
    expect(body.articles).toHaveLength(9);
    expect(body.articles[0]).toEqual({
      title: 'Notizia di prova 1 (world)',
      url: 'https://www.nytimes.com/prova/world/1.html',
      abstract: 'Testo di esempio: non è una notizia reale.',
      byline: 'By Redazione di prova',
      section: 'world',
      imageUrl: null,
    });
  });

  it('risponde 404 per una sezione sconosciuta, senza chiamare il NYT', async () => {
    const get = await start();
    const { status, body } = await get('/api/news/inesistente');
    expect(status).toBe(404);
    expect(body.error.code).toBe('SECTION_NOT_FOUND');
    expect(fake.state.calls).toBe(0);
  });

  it('usa la cache per la seconda richiesta uguale', async () => {
    const get = await start();
    await get('/api/news/home');
    await get('/api/news/home');
    expect(fake.state.calls).toBe(1);
  });
});

describe('GET /api/search', () => {
  it('converte il formato di Article Search', async () => {
    const get = await start();
    const { status, body } = await get('/api/search?q=clima%20%26%20energia');
    expect(status).toBe(200);
    expect(body.articles[0]).toMatchObject({
      title: 'Risultato di prova per clima & energia',
      byline: 'By Redazione di prova',
      section: 'Science',
    });
  });

  it('restituisce un elenco vuoto se il NYT non trova nulla', async () => {
    const get = await start();
    const { status, body } = await get('/api/search?q=nessuno');
    expect(status).toBe(200);
    expect(body.articles).toEqual([]);
  });

  it.each(['/api/search', '/api/search?q=%20', `/api/search?q=${'a'.repeat(101)}`, '/api/search?q=a&q=b'])(
    'rifiuta con 400 la richiesta %s',
    async (path) => {
      const get = await start();
      const { status, body } = await get(path);
      expect(status).toBe(400);
      expect(body.error.code).toBe('INVALID_QUERY');
      expect(fake.state.calls).toBe(0);
    },
  );
});

describe('errori del NYT', () => {
  it.each([
    [401, 502, 'NYT_KEY_REJECTED'],
    [429, 503, 'NYT_RATE_LIMITED'],
    [500, 502, 'NYT_ERROR'],
  ])('stato %i del NYT diventa %i %s', async (nytStatus, status, code) => {
    fake.state.respond = reply(nytStatus, '{}');
    const get = await start();
    const response = await get('/api/news/home');
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
  });

  it('risponde 504 se il NYT non risponde in tempo', async () => {
    fake.state.respond = () => {}; // nessuna risposta
    const get = await start({ nytTimeoutMs: 50 });
    const { status, body } = await get('/api/news/home');
    expect(status).toBe(504);
    expect(body.error.code).toBe('NYT_TIMEOUT');
  });

  it.each([
    ['non JSON', '<html>', 'NYT_UNREACHABLE'],
    ['JSON inatteso', '{"results":"x"}', 'NYT_BAD_RESPONSE'],
    ['JSON nullo', 'null', 'NYT_BAD_RESPONSE'],
  ])('risponde 502 a un contenuto %s', async (_, content, code) => {
    fake.state.respond = reply(200, content);
    const get = await start();
    const { status, body } = await get('/api/news/home');
    expect(status).toBe(502);
    expect(body.error.code).toBe(code);
  });

  it('risponde 503 se manca la chiave', async () => {
    const get = await start({ nytApiKey: '' });
    const { status, body } = await get('/api/news/home');
    expect(status).toBe(503);
    expect(body.error.code).toBe('NYT_KEY_MISSING');
    expect(fake.state.calls).toBe(0);
  });
});

describe('sicurezza', () => {
  it('non espone la chiave in risposte, header o log, nemmeno in caso di errore', async () => {
    const get = await start({ nytTimeoutMs: 50 });
    const responses = [await get('/health'), await get('/api/news/home'), await get('/api/search?q=test')];

    fake.state.respond = reply(500, FAKE_KEY);
    responses.push(await get('/api/news/world'));
    fake.state.respond = (req) => req.socket.destroy();
    responses.push(await get('/api/news/arts'));
    fake.state.respond = () => {};
    responses.push(await get('/api/news/science'));

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 502, 502, 504]);
    const output = JSON.stringify(responses.map((r) => [r.body, [...r.headers]])) + logs.join('\n');
    expect(logs.length).toBeGreaterThan(0);
    expect(output).not.toContain(FAKE_KEY);
  });

  it('non registra il testo cercato nei log', async () => {
    const get = await start();
    await get('/api/search?q=testo-privato');
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('/api/search');
    expect(logs[0]).not.toContain('testo-privato');
  });

  it('risponde in JSON a percorsi sconosciuti o malformati e non dichiara Express', async () => {
    const get = await start();
    const missing = await get('/api/altro');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('x-powered-by')).toBeNull();
    const malformed = await get('/api/news/%E0%A4%A');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('segnalazione degli errori', () => {
  it('segnala gli errori del server con codice e percorso, senza il testo cercato', async () => {
    const get = await start();
    fake.state.respond = reply(500, 'guasto');
    await get('/api/search?q=riservato');
    expect(captured).toHaveLength(1);
    expect(captured[0]).toMatchObject({ code: 'NYT_ERROR', path: '/api/search' });
    expect(String(captured[0].err.stack)).not.toContain(FAKE_KEY);
  });

  it('non segnala gli errori del client', async () => {
    const get = await start();
    await get('/api/search');
    await get('/api/news/inesistente');
    expect(captured).toHaveLength(0);
  });

  it('simula un errore fuori dalla produzione', async () => {
    const get = await start({ environment: 'staging' });
    const { status, body } = await get('/api/debug/error');
    expect(status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(captured[0].err.message).toMatch('Errore simulato');
  });

  it('in produzione la route di simulazione non esiste', async () => {
    const get = await start({ environment: 'production' });
    expect((await get('/api/debug/error')).status).toBe(404);
    expect(captured).toHaveLength(0);
  });
});
