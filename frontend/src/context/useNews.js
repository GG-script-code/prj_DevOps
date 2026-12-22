import { createContext, useContext } from 'react';

export const NewsContext = createContext(null);

export function useNews() {
  const context = useContext(NewsContext);
  if (!context) {
    throw new Error('useNews must be used within <NewsProvider>');
  }
  return context;
}
