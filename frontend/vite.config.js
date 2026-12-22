import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// In locale il front end chiama /api sul proprio indirizzo e Vite inoltra al back end.
// Così il codice usa lo stesso percorso in ogni ambiente e non serve CORS.
const proxy = {
  '/api': process.env.API_PROXY_TARGET || 'http://localhost:3000',
};

export default defineConfig({
  plugins: [react()],
  // Permette a Sentry di mostrare il codice originale. Il repository è già pubblico
  build: { sourcemap: true },
  server: { proxy },
  preview: { proxy },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    css: false, // ignora i CSS Modules nei test
  },
});
