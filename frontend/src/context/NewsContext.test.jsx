import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NewsProvider } from './NewsContext';
import { useNews } from './useNews';
import { getNews } from '../services/newsApi';

vi.mock('../services/newsApi', async (importOriginal) => ({
  ...(await importOriginal()),
  getNews: vi.fn(),
}));

const setup = () => renderHook(() => useNews(), { wrapper: NewsProvider }).result;

describe('NewsContext', () => {
  beforeEach(() => vi.resetAllMocks());

  it('parte dalla home in caricamento', () => {
    expect(setup().current.state).toEqual({
      section: 'home',
      articles: [],
      loading: true,
      error: null,
    });
  });

  it('carica gli articoli della sezione richiesta', async () => {
    getNews.mockResolvedValue([{ title: 'A' }]);
    const result = setup();
    await act(() => result.current.fetchSection('world'));
    expect(getNews).toHaveBeenCalledWith('world');
    expect(result.current.state).toEqual({
      section: 'world',
      articles: [{ title: 'A' }],
      loading: false,
      error: null,
    });
  });

  it('mostra il messaggio di errore del back end', async () => {
    getNews.mockRejectedValue({ response: { data: { error: { message: 'Limite raggiunto' } } } });
    const result = setup();
    await act(() => result.current.fetchSection('home'));
    expect(result.current.state).toMatchObject({ error: 'Limite raggiunto', loading: false });
  });

  it('usa un messaggio generico se il back end non risponde', async () => {
    getNews.mockRejectedValue(new Error('Network Error'));
    const result = setup();
    await act(() => result.current.fetchSection('home'));
    expect(result.current.state.error).toBe('Errore nel caricamento delle notizie.');
  });

  it('ignora una risposta arrivata dopo il cambio di sezione', async () => {
    let resolveSlow;
    getNews.mockImplementation((section) =>
      section === 'world'
        ? new Promise((resolve) => {
            resolveSlow = resolve;
          })
        : Promise.resolve([{ title: 'Arte' }]),
    );
    const result = setup();
    let slow;
    act(() => {
      slow = result.current.fetchSection('world');
    });
    await act(() => result.current.fetchSection('arts'));
    await act(async () => {
      resolveSlow([{ title: 'Mondo' }]);
      await slow;
    });
    expect(result.current.state).toMatchObject({ section: 'arts', articles: [{ title: 'Arte' }] });
  });

  it('useNews lancia se usato fuori dal Provider', () => {
    const silenced = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useNews())).toThrow('useNews must be used within <NewsProvider>');
    silenced.mockRestore();
  });
});
