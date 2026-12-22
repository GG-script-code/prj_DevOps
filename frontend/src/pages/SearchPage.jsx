import { useState } from 'react';
import { getErrorMessage, searchArticles } from '../services/newsApi';
import NewsGrid from '../components/NewsGrid';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(''); // ultima ricerca inviata

  useDocumentTitle('Cerca');

  async function runSearch(text) {
    setLoading(true);
    setError(null);
    setSearched(text);

    try {
      setResults(await searchArticles(text));
    } catch (err) {
      setError(getErrorMessage(err, 'Ricerca fallita. Riprova.'));
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault(); // previene il reload della pagina
    const trimmed = query.trim();
    if (trimmed) runSearch(trimmed);
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem' }}>
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          gap: '0.5rem',
          maxWidth: '600px',
          margin: '0 auto 3rem',
        }}
      >
        <input
          type="search"
          aria-label="Cerca articoli"
          maxLength={100}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca articoli (es. climate, election...)"
          style={{
            flex: 1,
            padding: '0.75rem 1rem',
            fontSize: '1rem',
            border: '1px solid #e2e2e2',
            fontFamily: 'inherit',
          }}
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          style={{
            background: '#121212',
            color: '#fff',
            border: 'none',
            padding: '0.75rem 1.5rem',
            fontSize: '0.85rem',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            cursor: loading || !query.trim() ? 'not-allowed' : 'pointer',
            opacity: loading || !query.trim() ? 0.5 : 1,
          }}
        >
          {loading ? 'Cerco…' : 'Cerca'}
        </button>
      </form>

      {loading && <Loader />}

      {!loading && error && (
        <ErrorState message={error} onRetry={() => runSearch(searched)} />
      )}

      {!loading && !error && searched && results.length === 0 && (
        <p style={{ textAlign: 'center', color: '#666', margin: '2rem 0' }}>
          Nessun risultato per “{searched}”.
        </p>
      )}

      {!loading && !error && results.length > 0 && (
        <NewsGrid articles={results} />
      )}
    </div>
  );
}
