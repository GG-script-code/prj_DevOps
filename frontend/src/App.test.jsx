import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { NewsProvider } from './context/NewsContext';
import { getNews, searchArticles } from './services/newsApi';

vi.mock('./services/newsApi', async (importOriginal) => ({
  ...(await importOriginal()),
  getNews: vi.fn(),
  searchArticles: vi.fn(),
}));

const article = (title) => ({ title, url: `https://example.com/${title}` });

function open(path) {
  window.history.pushState({}, '', path);
  render(
    <NewsProvider>
      <App />
    </NewsProvider>,
  );
}

function search(text) {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
}

describe('App', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.scrollTo = vi.fn(); // non disponibile in jsdom
    getNews.mockImplementation(async (section) => [article(`Notizia ${section}`)]);
  });

  it('mostra la home e passa a una sezione', async () => {
    open('/');
    expect(await screen.findByText('Notizia home')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'world' }));
    expect(await screen.findByText('Notizia world')).toBeInTheDocument();
    expect(document.title).toBe('World — NYT News Reader');
  });

  it('non resta in caricamento se si clicca la sezione già aperta', async () => {
    open('/');
    await screen.findByText('Notizia home');
    fireEvent.click(screen.getByRole('link', { name: 'home' }));
    expect(await screen.findByText('Notizia home')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('permette di riprovare dopo un errore', async () => {
    getNews.mockRejectedValueOnce(new Error('Network Error'));
    open('/');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Notizia home')).toBeInTheDocument();
  });

  it('cerca articoli e mostra i risultati', async () => {
    searchArticles.mockResolvedValue([article('Risultato')]);
    open('/search');
    search('  clima ');
    expect(await screen.findByText('Risultato')).toBeInTheDocument();
    expect(searchArticles).toHaveBeenCalledWith('clima');
    expect(document.title).toBe('Cerca — NYT News Reader');
  });

  it('segnala una ricerca senza risultati', async () => {
    searchArticles.mockResolvedValue([]);
    open('/search');
    search('xyz');
    expect(await screen.findByText(/Nessun risultato per “xyz”/)).toBeInTheDocument();
  });

  it('mostra un messaggio per una pagina inesistente', () => {
    open('/non-esiste');
    expect(screen.getByText('Pagina non trovata')).toBeInTheDocument();
  });
});
