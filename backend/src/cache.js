const MAX_ENTRIES = 200;

/**
 * Cache in memoria per ridurre le richieste al NYT, che ha un limite di utilizzo.
 * - Entro il TTL restituisce il valore salvato.
 * - Richieste uguali e contemporanee condividono una sola chiamata.
 * - Se l'aggiornamento fallisce, restituisce l'ultimo valore noto.
 */
export function createCache(ttlMs, now = Date.now) {
  const entries = new Map();
  const pending = new Map();

  async function refresh(key, load) {
    try {
      const value = await load();
      entries.delete(key); // reinserita in fondo: la prima è sempre la più vecchia
      entries.set(key, { value, expiresAt: now() + ttlMs });
      if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
      return value;
    } catch (err) {
      const stale = entries.get(key);
      if (stale) return stale.value;
      throw err;
    } finally {
      pending.delete(key);
    }
  }

  return {
    async getOrLoad(key, load) {
      const entry = entries.get(key);
      if (entry && entry.expiresAt > now()) return entry.value;
      if (!pending.has(key)) pending.set(key, refresh(key, load));
      return pending.get(key);
    },
  };
}
