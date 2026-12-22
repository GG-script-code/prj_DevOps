import { createServer } from 'node:http';

/**
 * Imita le API del NYT con dati inventati, negli stessi formati di quelle reali.
 * Serve ai test e per usare l'app senza chiave. Non è usato in produzione.
 */
export const FAKE_KEY = 'fake-key-solo-per-test';

const topStories = (section) => ({
  status: 'OK',
  results: Array.from({ length: 9 }, (_, i) => ({
    title: `Notizia di prova ${i + 1} (${section})`,
    url: `https://www.nytimes.com/prova/${section}/${i + 1}.html`,
    abstract: 'Testo di esempio: non è una notizia reale.',
    byline: 'By Redazione di prova',
    section,
    multimedia: null,
  })),
});

const search = (query) => ({
  status: 'OK',
  response: {
    docs:
      query === 'nessuno'
        ? null
        : [
            {
              headline: { main: `Risultato di prova per ${query}` },
              web_url: 'https://www.nytimes.com/prova/ricerca.html',
              abstract: 'Testo di esempio: non è una notizia reale.',
              byline: { original: 'By Redazione di prova' },
              section_name: 'Science',
              multimedia: {},
            },
          ],
  },
});

/** `state.respond` permette ai test di sostituire la risposta; `state.calls` conta le chiamate. */
export function createFakeNyt() {
  const state = { calls: 0, respond: null };

  const server = createServer((req, res) => {
    state.calls += 1;
    if (state.respond) return state.respond(req, res);

    const url = new URL(req.url, 'http://localhost');
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    if (url.searchParams.get('api-key') !== FAKE_KEY) return send(401, { fault: {} });

    const section = url.pathname.match(/^\/topstories\/v2\/(\w+)\.json$/)?.[1];
    if (section) return send(200, topStories(section));
    if (url.pathname === '/search/v2/articlesearch.json') {
      return send(200, search(url.searchParams.get('q')));
    }
    return send(404, {});
  });

  return { server, state };
}
