import { describe, expect, it, vi } from 'vitest';
import { fromArticleSearch, fromTopStories } from '../src/articles.js';
import { createCache } from '../src/cache.js';
import { loadConfig } from '../src/config.js';

const story = { title: 'Titolo', url: 'https://www.nytimes.com/a.html' };

describe('articoli', () => {
  it('sceglie il formato migliore e completa gli URL relativi', () => {
    const [article] = fromTopStories([
      {
        ...story,
        multimedia: [
          { format: 'thumb', url: 'https://static01.nyt.com/piccola.jpg' },
          { format: 'superJumbo', url: 'images/grande.jpg' },
        ],
      },
    ]);
    expect(article.imageUrl).toBe('https://www.nytimes.com/images/grande.jpg');
  });

  it('usa la prima immagine se manca un formato preferito', () => {
    const multimedia = [{ format: 'thumb', url: 'https://static01.nyt.com/piccola.jpg' }];
    expect(fromTopStories([{ ...story, multimedia }])[0].imageUrl).toBe(
      'https://static01.nyt.com/piccola.jpg',
    );
  });

  it("legge l'immagine di Article Search", () => {
    const [article] = fromArticleSearch([
      {
        headline: { main: 'Titolo' },
        web_url: story.url,
        multimedia: { default: { url: 'https://static01.nyt.com/foto.jpg' } },
      },
    ]);
    expect(article.imageUrl).toBe('https://static01.nyt.com/foto.jpg');
  });

  it('scarta gli elementi senza titolo o con un link non valido', () => {
    const results = [story, { ...story, title: '' }, { ...story, url: 'javascript:alert(1)' }];
    expect(fromTopStories(results)).toHaveLength(1);
  });
});

describe('cache', () => {
  it('ricarica il valore dopo la scadenza', async () => {
    let time = 0;
    const cache = createCache(1000, () => time);
    const load = vi.fn().mockResolvedValueOnce('a').mockResolvedValueOnce('b');
    expect(await cache.getOrLoad('k', load)).toBe('a');
    time = 999;
    expect(await cache.getOrLoad('k', load)).toBe('a');
    time = 1000;
    expect(await cache.getOrLoad('k', load)).toBe('b');
  });

  it('unisce le richieste contemporanee', async () => {
    const cache = createCache(1000);
    const load = vi.fn().mockResolvedValue('a');
    await Promise.all([cache.getOrLoad('k', load), cache.getOrLoad('k', load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("restituisce l'ultimo valore noto se l'aggiornamento fallisce", async () => {
    let time = 0;
    const cache = createCache(1000, () => time);
    await cache.getOrLoad('k', async () => 'a');
    time = 5000;
    expect(await cache.getOrLoad('k', () => Promise.reject(new Error('giù')))).toBe('a');
  });

  it('non salva gli errori', async () => {
    const cache = createCache(1000);
    await expect(cache.getOrLoad('k', () => Promise.reject(new Error('giù')))).rejects.toThrow('giù');
    expect(await cache.getOrLoad('k', async () => 'a')).toBe('a');
  });

  it('elimina la voce più vecchia oltre il limite', async () => {
    const cache = createCache(1000);
    for (let i = 0; i <= 200; i += 1) await cache.getOrLoad(`k${i}`, async () => i);
    const load = vi.fn().mockResolvedValue('nuovo');
    await cache.getOrLoad('k200', load);
    expect(load).not.toHaveBeenCalled();
    await cache.getOrLoad('k0', load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('configurazione', () => {
  it('ha valori predefiniti validi', () => {
    expect(loadConfig({})).toMatchObject({
      environment: 'development',
      port: 3000,
      nytApiKey: '',
      nytTimeoutMs: 6000,
      cacheTtlMs: 300_000,
    });
  });

  it.each([{ APP_ENV: 'prod' }, { PORT: 'abc' }, { CACHE_TTL_SECONDS: '-1' }])(
    'rifiuta un valore non valido: %o',
    (env) => {
      expect(() => loadConfig(env)).toThrow();
    },
  );
});
