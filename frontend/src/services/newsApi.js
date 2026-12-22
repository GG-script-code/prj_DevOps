import axios from 'axios';

/**
 * Client del back end. Il browser non chiama mai il NYT direttamente:
 * la chiave API resta sul server.
 * Il timeout supera quello del back end verso il NYT (6 s), così l'utente
 * riceve il messaggio di errore preciso del server.
 */
const api = axios.create({ baseURL: '/api', timeout: 10000 });

const WAKE_UP_LIMIT_MS = 90_000;
const RETRY_DELAY_MS = 3000;

/**
 * Il servizio gratuito del back end si sospende quando non riceve traffico e riparte in
 * circa un minuto. Nel frattempo risponde l'infrastruttura, non il nostro server: scade
 * il tempo, oppure arriva un 502, 503 o 504 senza il nostro formato di errore.
 */
function isWakingUp(err) {
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') return true;
  return [502, 503, 504].includes(err.response?.status) && !err.response.data?.error?.code;
}

async function get(url, config) {
  const deadline = Date.now() + WAKE_UP_LIMIT_MS;
  for (;;) {
    try {
      return await api.get(url, config);
    } catch (err) {
      if (!isWakingUp(err) || Date.now() + RETRY_DELAY_MS > deadline) throw err;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

export async function getNews(section) {
  const { data } = await get(`/news/${encodeURIComponent(section)}`);
  return data.articles;
}

export async function searchArticles(query) {
  const { data } = await get('/search', { params: { q: query } });
  return data.articles;
}

/** Messaggio leggibile: quello del back end, se presente, altrimenti quello generico. */
export function getErrorMessage(err, fallback) {
  return err.response?.data?.error?.message || fallback;
}
