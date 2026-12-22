import axios from 'axios';

/**
 * Client del back end. Il browser non chiama mai il NYT direttamente:
 * la chiave API resta sul server.
 * Il timeout supera quello del back end verso il NYT (6 s), così l'utente
 * riceve il messaggio di errore preciso del server.
 */
const api = axios.create({ baseURL: '/api', timeout: 10000 });

export async function getNews(section) {
  const { data } = await api.get(`/news/${encodeURIComponent(section)}`);
  return data.articles;
}

export async function searchArticles(query) {
  const { data } = await api.get('/search', { params: { q: query } });
  return data.articles;
}

/** Messaggio leggibile: quello del back end, se presente, altrimenti quello generico. */
export function getErrorMessage(err, fallback) {
  return err.response?.data?.error?.message || fallback;
}
