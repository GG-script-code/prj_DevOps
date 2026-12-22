import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { captureError, flushMonitoring, initMonitoring } from './monitoring.js';

const config = loadConfig();
initMonitoring(config);

const server = createApp(config, { captureError }).listen(config.port, (err) => {
  if (err) throw err;
  console.log(`Back end attivo sulla porta ${config.port} (${config.environment})`);
  if (!config.nytApiKey) {
    console.warn('NYT_API_KEY non impostata: le route delle notizie risponderanno 503.');
  }
});

// Docker e Render inviano SIGTERM: si completano le richieste in corso prima di uscire
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () =>
    server.close(async () => {
      await flushMonitoring();
      process.exit(0);
    }),
  );
}
