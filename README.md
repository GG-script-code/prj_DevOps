# Progetto DevOps

Ciclo DevOps completo per una web app: dall'ambiente locale al deploy pubblico, con pipeline CI/CD, gestione dei segreti e monitoraggio.

Progetto del modulo **22. DevOps** del Master start2impact. Autore: Giuseppe Gerardi.

> **Stato: Fase 1, base e pianificazione.** Il repository contiene solo questo documento e le regole di esclusione dei file. Applicazione, container, pipeline e monitoraggio descritti qui sotto sono pianificati, non ancora realizzati.

## Indice

- [Obiettivi](#obiettivi)
- [Applicazione di riferimento](#applicazione-di-riferimento)
- [Architettura proposta](#architettura-proposta)
- [Ambienti](#ambienti)
- [Strumenti e motivazioni](#strumenti-e-motivazioni)
- [Gestione dei segreti](#gestione-dei-segreti)
- [Struttura del repository](#struttura-del-repository)
- [Roadmap](#roadmap)
- [Limiti noti](#limiti-noti)

## Obiettivi

1. Eseguire l'applicazione in locale con Docker Compose, front end e back end insieme.
2. Tenere i segreti fuori dal repository, dalle immagini Docker e dai log.
3. Validare ogni push su `main` con linting e build dei container; se il linting fallisce, la pipeline fallisce in modo visibile.
4. Pubblicare automaticamente su un URL pubblico ogni push su `main` che supera la CI.
5. Rilevare interruzioni ed errori con un uptime monitor e un error tracker, e spiegare come leggere gli alert.

## Applicazione di riferimento

> **Proposta da formalizzare.** L'applicazione non è presente in questo repository. Sarà resa disponibile qui solo dopo aver definito e autorizzato la modalità con cui farlo.

La candidata è **NYT News Reader**, una single page application sviluppata durante il Master con React e Vite.

**Come funziona, in breve:** mostra le notizie del New York Times, permette di sfogliarle per sezione (mondo, tecnologia, scienza, arte) e di cercare articoli. I dati arrivano dalle API pubbliche del NYT, che richiedono una chiave personale.

**Perché è adatta a questo progetto:**

- ha una vera fase di build, quindi un artefatto da produrre e pubblicare;
- prevede già linting e test automatici da eseguire nella CI;
- usa una chiave API, quindi un segreto reale da proteggere.

**Cosa manca:** un back end. La traccia lo richiede nell'ambiente Docker Compose. Qui avrebbe un compito preciso: chiamare le API del NYT al posto del browser, così la chiave resta sul server. In un front end statico, infatti, tutto ciò che entra nella build è leggibile da chiunque.

## Architettura proposta

Flusso di rilascio:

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

Sono tutti presentati nel corso, salvo Oxlint e Vitest, che fanno già parte dell'applicazione candidata.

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
| Token e ID del sito Netlify | Deploy del front end | GitHub Secrets |
| Deploy hook di Render | Deploy del back end | GitHub Secrets |
| DSN di Sentry | Invio degli errori | `.env` in locale, GitHub Secrets e variabili d'ambiente di Render |

Il DSN del front end sarà visibile nel codice pubblico: identifica il progetto Sentry a cui inviare gli errori e non dà accesso ai dati. Resta comunque fuori dal repository, come indicato nel corso.

Verifica che `.env` non sia mai stato committato (nessun output significa nessun commit):

```bash
git log --all --full-history -- .env
```

Verifica che `.env` sia ignorato (il comando mostra la regola applicata):

```bash
git check-ignore -v .env
```

## Struttura del repository

Contenuto attuale:

```text
prj_DevOps/
├── .gitignore    file esclusi dal repository, segreti compresi
└── README.md     pianificazione e documentazione
```

Cartelle e file di applicazione, container e pipeline saranno aggiunti nella fase che li richiede.

## Roadmap

Ogni fase viene verificata e approvata prima di passare alla successiva.

| Fase | Contenuto | Completata quando |
|---|---|---|
| **1. Base** *(in corso)* | Repository, regole sui segreti, README di pianificazione | `.env` è escluso prima del primo commit e il README copre lo step di esplorazione |
| **2. Applicazione** | Scelta formale e modalità di inserimento, back end minimo | Linting e test superati, nessuna chiave nel front end |
| **3. Container** | Dockerfile, `docker-compose.yml`, comandi documentati | L'intera applicazione si avvia in locale con un comando |
| **4. Segreti e CI** | GitHub Secrets, pipeline con linting, test e build | Una run fallita per il linting e una riuscita; nessun segreto nei log |
| **5. CD** | Deploy automatico, anteprime, URL pubblico | Un push su `main` aggiorna la produzione senza interventi |
| **6. Monitoraggio** | UptimeRobot, Sentry, guida agli alert | Monitor attivo ed errore simulato registrato |
| **7. Consegna** | Prova di rollback, README finale, presentazione PDF | Link, screenshot e motivazioni completi e verificati |

## Limiti noti

- **Render, piano gratuito:** il servizio si sospende dopo 15 minuti senza traffico e impiega circa un minuto a ripartire. L'effetto sull'applicazione sarà verificato nella Fase 5.
- **Netlify, piano gratuito:** ogni deploy in produzione consuma parte dei crediti mensili. Le prove si faranno sulle anteprime.
- **Staging parziale:** le anteprime riguardano il front end e userebbero il back end di produzione. È accettabile perché il back end leggerebbe soltanto notizie e non salverebbe dati.
