import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createFakeNyt, FAKE_KEY } from './fakeNyt.js';

// Back end reale collegato a un NYT finto: permette di usare l'app senza chiave.
const { server: fakeNyt } = createFakeNyt();

fakeNyt.listen(0, '127.0.0.1', () => {
  const config = {
    ...loadConfig(),
    nytApiKey: FAKE_KEY,
    nytBaseUrl: `http://127.0.0.1:${fakeNyt.address().port}`,
  };
  const server = createApp(config).listen(config.port, (err) => {
    if (err) throw err;
    console.log(`Back end con DATI FINTI sulla porta ${config.port}`);
  });

  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      fakeNyt.close();
      server.close(() => process.exit(0));
    });
  }
});
