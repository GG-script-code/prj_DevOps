import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useNews } from '../context/useNews';
import NewsGrid from '../components/NewsGrid';
import Loader from '../components/Loader';
import ErrorState from '../components/ErrorState';
import useDocumentTitle from '../hooks/useDocumentTitle';

/** Mostra una sezione: quella indicata dall'URL oppure, nella home, "home". */
export default function SectionPage() {
  const { section = 'home' } = useParams();
  const { state, fetchSection } = useNews();
  const { articles, loading, error } = state;

  useDocumentTitle(section.charAt(0).toUpperCase() + section.slice(1));

  useEffect(() => {
    fetchSection(section);
  }, [section, fetchSection]);

  // Lo stato può riferirsi ancora alla sezione precedente
  if (loading || state.section !== section) return <Loader />;
  if (error) return <ErrorState message={error} onRetry={() => fetchSection(section)} />;
  if (articles.length === 0) {
    return (
      <p style={{ textAlign: 'center', margin: '4rem 0', color: '#666' }}>
        Nessun articolo disponibile per questa sezione.
      </p>
    );
  }

  return <NewsGrid articles={articles} />;
}
