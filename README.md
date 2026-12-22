# Progetto DevOps

Ciclo DevOps completo per una web app: dall'ambiente locale al deploy pubblico, con pipeline CI/CD, gestione dei segreti e monitoraggio.

Progetto del modulo **22. DevOps** del Master start2impact. Autore: Giuseppe Gerardi.

> **Stato: Fase 3, ambiente Docker completo.** L'intera applicazione si avvia con un comando. La pipeline CI è scritta e provata in locale, ma non ancora eseguita su GitHub. Deploy e monitoraggio sono pianificati.

## Indice

- [Obiettivi](#obiettivi)
- [Applicazione di riferimento](#applicazione-di-riferimento)
- [Avvio con Docker](#avvio-con-docker)
- [Sviluppo senza Docker](#sviluppo-senza-docker)
- [Test e verifiche](#test-e-verifiche)
- [Pipeline CI](#pipeline-ci)
- [API del back end](#api-del-back-end)
- [Architettura](#architettura)
- [Ambienti](#ambienti)
- [Strumenti e motivazioni](#strumenti-e-motivazioni)
- [Gestione dei segreti](#gestione-dei-segreti)
- [Configurazione](#configurazione)
- [Struttura del repository](#struttura-del-repository)
- [Decisioni tecniche](#decisioni-tecniche)
- [Risoluzione dei problemi](#risoluzione-dei-problemi)
- [Roadmap](#roadmap)
- [Limiti noti](#limiti-noti)

## Obiettivi

1. Eseguire l'applicazione in locale con Docker Compose, front end e back end insieme.
2. Tenere i segreti fuori dal repository, dalle immagini Docker e dai log.
3. Validare ogni push su `main` con linting e build dei container; se il linting fallisce, la pipeline fallisce in modo visibile.
4. Pubblicare automaticamente su un URL pubblico ogni push su `main` che supera la CI.
5. Rilevare interruzioni ed errori con un uptime monitor e un error tracker, e spiegare come leggere gli alert.

## Applicazione di riferimento

**NYT News Reader** mostra le notizie del New York Times, permette di sfogliarle per sezione (mondo, tecnologia, scienza, arte) e di cercare articoli.

- **Front end:** single page application in React, compilata da Vite in file statici.
- **Back end:** piccolo server Express che chiama le API del NYT con la chiave personale e restituisce al browser solo gli articoli.

**Perché è adatta a questo progetto:** ha una fase di build, quindi un artefatto da pubblicare; ha linting e test da eseguire nella CI; usa una chiave API, quindi un segreto reale da proteggere.

**Provenienza:** il front end deriva da [nyt-news-reader-react](https://github.com/GG-script-code/nyt-news-reader-react) (commit `308d157`), sviluppato dallo stesso autore per il modulo React del Master. Il back end è stato scritto per questo progetto. Le notizie sono © The New York Times Company e l'app ne indica la fonte in fondo a ogni pagina.

## Avvio con Docker

Requisito: Docker con Docker Compose v2 (per esempio Docker Desktop). Node.js non serve.

**Modalità mock: dati finti, nessuna chiave richiesta.** È il modo più rapido per provare l'applicazione:

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml up --build -d --wait
```

Apri `http://localhost:8080`. Il comando termina quando entrambi i container sono pronti.

**Notizie reali.** Copia `.env.example` in `.env`, inserisci la chiave in `NYT_API_KEY` e avvia:

```bash
docker compose up --build -d --wait
```

### Comandi utili

| Operazione | Comando |
|---|---|
| Costruire le immagini | `docker compose build` |
| Stato dei container | `docker compose ps` |
| Log in tempo reale | `docker compose logs -f` |
| Stato del back end | `curl http://localhost:8080/health` |
| Verifica automatica (modalità mock, da Bash o Git Bash) | `bash scripts/smoke-test.sh` |
| Arresto e rimozione dei container | `docker compose down` |

### Architettura Docker

```text
                 rete privata di Compose
Browser ──► frontend (Nginx, :8080) ──► backend (Express, :3000) ──► API NYT o NYT finto
            file statici, /api, /health   chiave e cache
```

| Container | Ruolo | Immagine |
|---|---|---|
| `frontend` | Serve i file statici e inoltra `/api` e `/health` al back end. È l'unico raggiungibile, solo da questo computer | Due fasi: Node.js compila, Nginx serve. Node.js e dipendenze non finiscono nell'immagine |
| `backend` | Chiama il NYT con la chiave e conserva la cache in memoria | Node.js con le sole dipendenze di produzione, senza npm |

- **Avvio ordinato:** il front end parte quando il back end risponde a `/health`.
- **Sicurezza:** i processi non sono root, non hanno privilegi aggiuntivi e il file system è in sola lettura. Gli aggiornamenti di sicurezza del sistema sono applicati durante la build.
- **Segreti:** la chiave arriva al solo back end all'avvio. `.dockerignore` esclude i file `.env` dalla build.
- **Arresto ordinato:** Nginx e Node.js ricevono direttamente i segnali di Docker e si chiudono senza essere forzati.
- **Nessun volume:** la cache dura pochi minuti e può andare persa a ogni riavvio.
- **Modalità mock:** usa la stessa immagine del back end. Il codice di prova è montato dall'esterno, quindi non arriva in produzione.

## Sviluppo senza Docker

Utile per vedere subito le modifiche al codice. Requisito: Node.js 24 o superiore. Per le notizie reali serve anche una [chiave API del NYT](https://developer.nytimes.com/get-started), gratuita.

Installa le dipendenze, dalla cartella principale:

```bash
npm ci --prefix backend
npm ci --prefix frontend
```

**Senza chiave, con dati finti.** In un primo terminale avvia il back end:

```bash
npm run dev:mock --prefix backend
```

**Con le notizie reali.** Crea invece il file `.env`, inserisci la chiave in `NYT_API_KEY` e avvia il back end:

```bash
cp .env.example .env
npm run dev --prefix backend
```

In un secondo terminale avvia il front end, poi apri `http://localhost:5173`:

```bash
npm run dev --prefix frontend
```

## Test e verifiche

| Comando | Front end | Back end |
|---|---|---|
| Linting | `npm run lint --prefix frontend` | `npm run lint --prefix backend` |
| Test | `npm test --prefix frontend` | `npm test --prefix backend` |
| Build | `npm run build --prefix frontend` | Non necessaria |

Il linting fallisce anche con un solo avviso. I test non usano la rete né la chiave: quelli del back end avviano il server vero e lo collegano a un NYT finto locale.

Dopo la build, verifica che il front end non contenga la chiave né chiamate dirette al NYT (nessun output significa verifica superata):

```bash
grep -rE "api-key|NYT_API_KEY|api\.nytimes\.com" frontend/dist
```

## Pipeline CI

Il workflow [`ci.yml`](.github/workflows/ci.yml) parte a ogni push su `main` e a ogni pull request verso `main`:

1. **Lint e test**, in parallelo per front end e back end, con controllo delle vulnerabilità gravi nelle dipendenze.
2. **Container**, solo se il passo precedente riesce: costruisce le immagini, avvia lo stack in modalità mock, prova le rotte e controlla che il front end non contenga riferimenti alla chiave.

Se il linting o un test fallisce, la pipeline diventa rossa e i container non vengono costruiti. La CI non usa segreti: quelli per il deploy serviranno dalla Fase 5.

[Dependabot](.github/dependabot.yml) propone ogni mese gli aggiornamenti di librerie, immagini base e action con una pull request, verificata dalla stessa pipeline.

## API del back end

| Route | Risposta |
|---|---|
| `GET /health` | Stato del servizio, ambiente e presenza della chiave (non il suo valore). Non chiama il NYT |
| `GET /api/news/:section` | Articoli di `home`, `world`, `technology`, `science` o `arts` |
| `GET /api/search?q=testo` | Articoli trovati, con un testo di 1-100 caratteri |

Gli articoli hanno sempre lo stesso formato: `title`, `url`, `abstract`, `byline`, `section`, `imageUrl`. Gli errori hanno la forma `{ "error": { "code", "message" } }`:

| Stato | Codice | Significato |
|---|---|---|
| 400 | `INVALID_QUERY` | Testo di ricerca assente o troppo lungo |
| 404 | `SECTION_NOT_FOUND`, `NOT_FOUND` | Sezione o percorso inesistente |
| 502 | `NYT_KEY_REJECTED`, `NYT_ERROR`, `NYT_UNREACHABLE`, `NYT_BAD_RESPONSE` | Chiave rifiutata o NYT non utilizzabile |
| 503 | `NYT_KEY_MISSING`, `NYT_RATE_LIMITED` | Chiave non configurata o limite di richieste raggiunto |
| 504 | `NYT_TIMEOUT` | Il NYT non ha risposto in tempo |

## Architettura

Flusso di rilascio previsto:

```text
Pull request ──► CI ──► anteprima (staging)

Push su main ──► CI: linting ─► test ─► build dei container
                      │
                      ├─ errore ──► pipeline rossa, nessun deploy
                      └─ ok ──────► deploy back end ─► deploy front end (production)
```

Flusso di una richiesta in produzione:

```text
Browser ──► front end (Netlify) ──► /api/* ──► back end Express (Render) ──► API NYT

UptimeRobot ──► URL pubblico e /health del back end
Sentry      ◄── errori di front end e back end
```

Scelte principali:

- **Continuous deployment:** la traccia chiede che ogni push valido su `main` arrivi in produzione senza interventi manuali. Non è quindi prevista un'approvazione prima del rilascio.
- **Deploy avviato solo da GitHub Actions:** i deploy automatici di Netlify e Render saranno disattivati, perché partirebbero anche con la CI fallita.
- **Percorso `/api` uguale in ogni ambiente:** il front end non deve conoscere l'indirizzo del back end e la chiave API non raggiunge il browser.

## Ambienti

| Ambiente | Scopo | Realizzazione prevista | Attivazione |
|---|---|---|---|
| **Development** | Sviluppo e debug | Docker Compose sul computer locale, con front end e back end | Manuale |
| **Staging** | Verifica prima del rilascio | Anteprima Netlify con URL temporaneo | Pull request verso `main` |
| **Production** | Applicazione pubblica | Front end su Netlify, back end su Render | Push su `main` con CI superata |

## Strumenti e motivazioni

Sono tutti presentati nel corso, salvo Oxlint e Vitest, che facevano già parte dell'applicazione.

| Ambito | Strumento | Motivazione |
|---|---|---|
| CI/CD | GitHub Actions | Il codice è già su GitHub: nessuna infrastruttura da gestire e segreti integrati. GitLab CI richiederebbe una seconda piattaforma |
| Container | Docker, Nginx, Docker Compose | Ambiente riproducibile; Nginx serve i file statici, Compose avvia l'intero stack |
| Front end | Netlify | Anteprime per lo staging, rollback immediato e supporto al routing delle single page application. GitHub Pages non offre anteprime e richiede un adattamento per il routing |
| Back end | Node.js con Express, su Render | Stesso linguaggio del front end; Render esegue applicazioni server e ha un piano gratuito |
| Qualità | Oxlint, Vitest | Già previsti dall'applicazione: nessuno strumento da aggiungere |
| Dipendenze | Dependabot | Integrato in GitHub, segnala le librerie vulnerabili |
| Uptime | UptimeRobot | Controlla il servizio dall'esterno e avvisa via email |
| Errori | Sentry | Raccoglie gli errori con stack trace e contesto |

Kubernetes, registry di immagini e database non sono previsti: la traccia non li richiede e l'applicazione non ne ha bisogno.

## Gestione dei segreti

Regole valide fin dal primo commit:

1. I valori reali stanno solo nel file `.env` locale e nei pannelli dei servizi usati, mai nel codice, nel README o nei workflow.
2. `.env` e le sue varianti sono esclusi da [`.gitignore`](.gitignore). Si può versionare solo `.env.example`, con nomi e segnaposto.
3. Nessun segreto entra nel front end o in un'immagine Docker: le variabili `VITE_*` finiscono nel codice pubblico.
4. Ogni segreto ha i permessi minimi necessari. Se viene esposto, va revocato e rigenerato: cancellarlo da un commit non basta.

| Segreto | Uso | Dove sarà conservato |
|---|---|---|
| Chiave API NYT | Back end | `.env` in locale, variabili d'ambiente di Render in produzione |
| Token e ID del sito Netlify | Deploy del front end (Fase 5) | GitHub Secrets |
| Deploy hook di Render | Deploy del back end (Fase 5) | GitHub Secrets |
| DSN di Sentry | Invio degli errori (Fase 6) | `.env` in locale, GitHub Secrets e variabili d'ambiente di Render |

Il DSN del front end sarà visibile nel codice pubblico: identifica il progetto Sentry a cui inviare gli errori e non dà accesso ai dati. Resta comunque fuori dal repository, come indicato nel corso.

Verifica che `.env` non sia mai stato committato (nessun output significa nessun commit):

```bash
git log --all --full-history -- .env
```

Verifica che `.env` sia ignorato (il comando mostra la regola applicata):

```bash
git check-ignore -v .env
```

## Configurazione

Le prime cinque variabili configurano il back end, che le controlla all'avvio e si ferma se un valore non è valido. Le ultime due riguardano solo Docker Compose.

| Variabile | Predefinito | Development | Staging | Production |
|---|---|---|---|---|
| `APP_ENV` | `development` | `development` | `staging` | `production` |
| `NYT_API_KEY` | nessuno | `.env` locale | Pannello Render | Pannello Render |
| `PORT` | `3000` | `3000`, fissa nei container | Assegnata da Render | Assegnata da Render |
| `NYT_TIMEOUT_MS` | `6000` | Predefinito | Predefinito | Predefinito |
| `CACHE_TTL_SECONDS` | `300` | Predefinito | Predefinito | Predefinito |
| `WEB_PORT` | `8080` | Porta dell'app sul computer | Non usata | Non usata |
| `DOCKER_SUBNET` | `10.89.42.0/28` | Rete interna dei container | Non usata | Non usata |

La colonna Staging vale per un back end dedicato. Finché le anteprime usano quello di produzione (vedi [Limiti noti](#limiti-noti)), l'ambiente dichiarato da `/health` è `production`.

## Struttura del repository

```text
prj_DevOps/
├── .github/                  pipeline CI e Dependabot
├── backend/
│   ├── src/                  server, configurazione, cache e client NYT
│   ├── dev/                  NYT finto, per i test e per l'uso senza chiave
│   ├── tests/                test automatici
│   └── Dockerfile
├── frontend/
│   ├── public/               file statici e regola di routing per Netlify
│   ├── src/                  pagine, componenti, stato e client del back end, con i test
│   ├── nginx.conf            file statici e inoltro verso il back end
│   └── Dockerfile
├── scripts/smoke-test.sh     verifica dello stack avviato, in locale e nella CI
├── docker-compose.yml        stack completo
├── docker-compose.mock.yml   variante con dati finti
└── .env.example              nomi delle variabili, senza valori reali
```

## Decisioni tecniche

| Decisione | Motivo |
|---|---|
| Riutilizzo del front end esistente | La traccia chiede un'app sviluppata nel Master e l'autore è lo stesso: non ci sono vincoli di terzi |
| Unico repository con `frontend/` e `backend/` | Una sola pipeline e un solo Compose; ogni parte ha le proprie dipendenze e il proprio container |
| Chiave solo nel back end | Tutto ciò che entra nella build di un front end è pubblico |
| Conversione dei dati nel back end | Il NYT usa formati diversi per notizie e ricerca: il front end ne gestisce uno solo |
| Cache in memoria per 5 minuti | Riduce le richieste senza aggiungere un database. Se il NYT non risponde, restituisce gli ultimi dati noti |
| `/health` non controlla il NYT | Un guasto del NYT non deve risultare come un nostro disservizio, né consumare richieste |
| Log senza testo cercato e senza URL del NYT | Il NYT vuole la chiave nell'URL: registrarlo la esporrebbe |
| Nginx davanti al back end | Il browser usa un solo indirizzo, come in produzione: niente CORS e back end non esposto |
| Immagine `nginx` ufficiale, configurata senza root | È quella del corso ed è aggiornata più spesso della variante `nginx-unprivileged`, che al momento della scelta conteneva vulnerabilità già corrette |
| Node.js 24 invece della versione 20 degli esempi del corso | Le versioni di Vitest e jsdom in uso non supportano Node.js 20 |

Difetti dell'applicazione originale corretti durante l'integrazione:

- la ricerca non partiva, perché un hook React era chiamato in un gestore di eventi;
- i risultati della ricerca erano letti con i nomi dei campi delle Top Stories;
- un clic sulla sezione già aperta lasciava la pagina in caricamento;
- una risposta lenta poteva sostituire quella della sezione scelta dopo.

## Risoluzione dei problemi

| Problema | Soluzione |
|---|---|
| `port is already allocated` | Un altro programma usa la porta 8080: imposta `WEB_PORT=8081` nel file `.env` e apri quella porta |
| `Pool overlaps with other one on this address space` | L'intervallo di rete è già in uso: imposta `DOCKER_SUBNET` nel file `.env`, per esempio `10.89.43.0/28` |
| "manca la chiave API sul server" | Imposta `NYT_API_KEY` nel file `.env` e ripeti il comando di avvio, oppure usa la modalità mock |
| "Il servizio notizie non è al momento disponibile" | Cerca il codice di errore in `docker compose logs backend`: `NYT_KEY_REJECTED` indica una chiave non valida |
| Compaiono notizie di prova | È attiva la modalità mock: avvia con il solo `docker compose up -d --wait` |
| Le modifiche al codice non si vedono | Aggiungi `--build` al comando di avvio |

`docker compose config` mostra anche il valore della chiave: non condividerne l'output.

## Roadmap

Ogni fase viene verificata e approvata prima di passare alla successiva.

| Fase | Contenuto | Completata quando |
|---|---|---|
| **1. Base** *(completata)* | Repository, regole sui segreti, README di pianificazione | `.env` è escluso prima del primo commit e il README copre lo step di esplorazione |
| **2. Applicazione** *(completata)* | Front end integrato, back end minimo | Linting e test superati, nessuna chiave nel front end |
| **3. Container** *(completata)* | Dockerfile, `docker-compose.yml`, comandi documentati | L'intera applicazione si avvia in locale con un comando |
| **4. Segreti e CI** | GitHub Secrets, pipeline con linting, test e build | Una run fallita per il linting e una riuscita; nessun segreto nei log |
| **5. CD** | Deploy automatico, anteprime, URL pubblico | Un push su `main` aggiorna la produzione senza interventi |
| **6. Monitoraggio** | UptimeRobot, Sentry, guida agli alert | Monitor attivo ed errore simulato registrato |
| **7. Consegna** | Prova di rollback, README finale, presentazione PDF | Link, screenshot e motivazioni completi e verificati |

## Limiti noti

- **Render, piano gratuito:** il servizio si sospende dopo 15 minuti senza traffico e impiega circa un minuto a ripartire. L'effetto sull'applicazione sarà verificato nella Fase 5.
- **Netlify, piano gratuito:** ogni deploy in produzione consuma parte dei crediti mensili. Le prove si faranno sulle anteprime.
- **Staging parziale:** le anteprime riguardano il front end e useranno il back end di produzione. È accettabile perché il back end legge soltanto notizie e non salva dati.
- **Limite di richieste del NYT:** la cache riduce le chiamate, ma ricerche sempre diverse possono esaurire la quota. In quel caso l'app invita a riprovare.
