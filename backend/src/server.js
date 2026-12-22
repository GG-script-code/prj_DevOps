import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();

const server = createApp(config).listen(config.port, (err) => {
  if (err) throw err;
  console.log(`Back end attivo sulla porta ${config.port} (${config.environment})`);
  if (!config.nytApiKey) {
    console.warn('NYT_API_KEY non impostata: le route delle notizie risponderanno 503.');
  }
});

// Docker e Render inviano SIGTERM: si completano le richieste in corso prima di uscire
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
