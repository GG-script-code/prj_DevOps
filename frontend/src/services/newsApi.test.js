import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.spyOn(axios, 'create').mockReturnValue({ get: request });
const { getNews } = await import('./newsApi');

const httpError = (status, data) => Object.assign(new Error(), { response: { status, data } });

describe('attesa del back end sospeso', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    request.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('riprova finché il server riparte', async () => {
    request
      .mockRejectedValueOnce(Object.assign(new Error(), { code: 'ECONNABORTED' }))
      .mockRejectedValueOnce(httpError(504, '<html>'))
      .mockResolvedValue({ data: { articles: ['ok'] } });
    const result = getNews('home');
    await vi.advanceTimersByTimeAsync(6000);
    expect(await result).toEqual(['ok']);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('non riprova se l’errore arriva dal nostro server', async () => {
    const err = httpError(503, { error: { code: 'NYT_KEY_MISSING', message: 'm' } });
    request.mockRejectedValue(err);
    await expect(getNews('home')).rejects.toBe(err);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('dopo 90 secondi si arrende', async () => {
    request.mockRejectedValue(httpError(502, ''));
    const result = expect(getNews('home')).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(95_000);
    await result;
    expect(request.mock.calls.length).toBeLessThanOrEqual(31);
  });
});
