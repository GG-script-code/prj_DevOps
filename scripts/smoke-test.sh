#!/usr/bin/env bash
# Verifica un ambiente avviato in modalità mock, passando dal front end come il browser.
# Uso: scripts/smoke-test.sh [URL]
set -euo pipefail

base="${1:-http://localhost:8080}"

# check <descrizione> <percorso> <stato atteso> <testo atteso nella risposta>
check() {
  local response status
  # Lo stato HTTP viene aggiunto come ultima riga della risposta
  response="$(curl -sS --max-time 15 -w '\n%{http_code}' "$base$2")" || true
  status="${response##*$'\n'}"
  if [[ "$status" == "$3" && "$response" == *"$4"* ]]; then
    echo "OK      $1"
  else
    echo "ERRORE  $1: stato $status (atteso $3), testo atteso: $4"
    exit 1
  fi
}

check "home"                     "/"                        200 '<div id="root">'
check "pagina gestita dal router" "/section/world"           200 '<div id="root">'
check "file inesistente"         "/assets/inesistente.js"   404 '404'
check "stato del back end"       "/health"                  200 '"status":"ok"'
check "notizie"                  "/api/news/world"          200 'Notizia di prova 1 (world)'
check "ricerca"                  "/api/search?q=clima"      200 'Risultato di prova per clima'
check "ricerca vuota"            "/api/search"              400 'INVALID_QUERY'
check "sezione inesistente"      "/api/news/inesistente"    404 'SECTION_NOT_FOUND'
