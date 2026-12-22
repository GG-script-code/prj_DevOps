#!/usr/bin/env bash
# Verifica un ambiente avviato, passando dal front end come fa il browser.
# Uso: scripts/smoke-test.sh [URL] [ambiente]
#   senza ambiente:      stack locale in modalità mock
#   staging, production: ambiente pubblicato, con notizie reali
set -euo pipefail

base="${1:-http://localhost:8080}"
environment="${2:-mock}"

# check <descrizione> <percorso> <stato atteso> <testo atteso nella risposta>
check() {
  local response status attempt
  for attempt in 1 2 3; do
    # Lo stato HTTP viene aggiunto come ultima riga della risposta
    response="$(curl -sS --max-time 30 -w '\n%{http_code}' "$base$2")" || true
    status="${response##*$'\n'}"
    if [[ "$status" == "$3" && "$response" == *"$4"* ]]; then
      echo "OK      $1"
      return
    fi
    # In locale il risultato è immediato; online si concede il tempo di propagazione
    [[ "$environment" == mock || "$attempt" == 3 ]] || sleep 10
  done
  echo "ERRORE  $1: stato ${status:-assente} (atteso $3), testo atteso: $4"
  exit 1
}

check "home"                      "/"                       200 '<div id="root">'
check "pagina gestita dal router" "/section/world"          200 '<div id="root">'
check "file inesistente"          "/assets/inesistente.js"  404 ''
check "ricerca vuota"             "/api/search"             400 'INVALID_QUERY'
check "sezione inesistente"       "/api/news/inesistente"   404 'SECTION_NOT_FOUND'

if [[ "$environment" == mock ]]; then
  check "stato del back end"      "/health"                 200 '"status":"ok"'
  check "notizie"                 "/api/news/world"         200 'Notizia di prova 1 (world)'
  check "ricerca"                 "/api/search?q=clima"     200 'Risultato di prova per clima'
else
  check "ambiente corretto"       "/health"                 200 "\"environment\":\"$environment\""
  check "notizie reali"           "/api/news/home"          200 '"articles":[{'
fi
