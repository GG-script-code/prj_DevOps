import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { NewsProvider } from './context/NewsContext.jsx';
import { initMonitoring, reactErrorHandlers } from './monitoring.js';

initMonitoring();

createRoot(document.getElementById('root'), reactErrorHandlers).render(
  <StrictMode>
    <ErrorBoundary>
      <NewsProvider>
        <App />
      </NewsProvider>
    </ErrorBoundary>
  </StrictMode>
);
