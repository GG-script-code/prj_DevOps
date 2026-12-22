import { useCallback, useMemo, useReducer, useRef } from 'react';
import { getErrorMessage, getNews } from '../services/newsApi';
import { NewsContext } from './useNews';

const initialState = {
  section: 'home',
  articles: [],
  loading: true,
  error: null,
};

function newsReducer(state, action) {
  switch (action.type) {
    case 'FETCH_START':
      return { section: action.payload, articles: [], loading: true, error: null };
    case 'FETCH_SUCCESS':
      return { ...state, articles: action.payload, loading: false, error: null };
    case 'FETCH_ERROR':
      return { ...state, articles: [], loading: false, error: action.payload };
    default:
      return state;
  }
}

export function NewsProvider({ children }) {
  const [state, dispatch] = useReducer(newsReducer, initialState);
  const lastRequest = useRef(0);

  /**
   * Carica una sezione. Se nel frattempo ne viene richiesta un'altra,
   * la risposta arrivata in ritardo viene ignorata.
   */
  const fetchSection = useCallback(async (section) => {
    const request = ++lastRequest.current;
    const dispatchIfLatest = (action) => {
      if (request === lastRequest.current) dispatch(action);
    };

    dispatch({ type: 'FETCH_START', payload: section });
    try {
      dispatchIfLatest({ type: 'FETCH_SUCCESS', payload: await getNews(section) });
    } catch (err) {
      dispatchIfLatest({
        type: 'FETCH_ERROR',
        payload: getErrorMessage(err, 'Errore nel caricamento delle notizie.'),
      });
    }
  }, []);

  const value = useMemo(() => ({ state, fetchSection }), [state, fetchSection]);

  return <NewsContext.Provider value={value}>{children}</NewsContext.Provider>;
}
