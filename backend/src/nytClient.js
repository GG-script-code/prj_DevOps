import { ApiError } from './errors.js';
import { fromArticleSearch, fromTopStories } from './articles.js';

const UNAVAILABLE = 'Il servizio notizie non è al momento disponibile. Riprova più tardi.';

function errorForStatus(status) {
  if (status === 401 || status === 403) {
    return new ApiError(502, 'NYT_KEY_REJECTED', UNAVAILABLE);
  }
  if (status === 429) {
    return new ApiError(
      503,
      'NYT_RATE_LIMITED',
      'Troppe richieste al servizio notizie. Riprova tra un minuto.',
    );
  }
  return new ApiError(502, 'NYT_ERROR', UNAVAILABLE);
}

function requireList(list) {
  if (!Array.isArray(list)) throw new ApiError(502, 'NYT_BAD_RESPONSE', UNAVAILABLE);
  return list;
}

/**
 * Client delle API NYT. Il NYT vuole la chiave nella query string, quindi
 * l'URL completo non deve mai comparire in errori o log.
 */
export function createNytClient({ nytApiKey, nytBaseUrl, nytTimeoutMs }) {
  async function request(path, params = {}) {
    if (!nytApiKey) {
      throw new ApiError(
        503,
        'NYT_KEY_MISSING',
        'Il servizio notizie non è configurato: manca la chiave API sul server.',
      );
    }

    const query = new URLSearchParams({ ...params, 'api-key': nytApiKey });
    try {
      const response = await fetch(`${nytBaseUrl}${path}?${query}`, {
        signal: AbortSignal.timeout(nytTimeoutMs),
      });
      if (!response.ok) throw errorForStatus(response.status);
      return await response.json();
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err.name === 'TimeoutError') {
        throw new ApiError(504, 'NYT_TIMEOUT', 'Il servizio notizie non ha risposto in tempo. Riprova.');
      }
      // Rete non raggiungibile o risposta non JSON: l'errore originale non viene propagato
      throw new ApiError(502, 'NYT_UNREACHABLE', UNAVAILABLE);
    }
  }

  return {
    async topStories(section) {
      const data = await request(`/topstories/v2/${section}.json`);
      return fromTopStories(requireList(data?.results));
    },
    async search(query) {
      const data = await request('/search/v2/articlesearch.json', { q: query });
      // Senza risultati il NYT può restituire docs: null
      return fromArticleSearch(requireList(data?.response?.docs ?? (data?.response ? [] : null)));
    },
  };
}
