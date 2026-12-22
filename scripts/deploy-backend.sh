#!/usr/bin/env bash
# Pubblica un commit su Render e attende che sia davvero online.
# Variabili: RENDER_DEPLOY_HOOK (segreto), BACKEND_URL, COMMIT_SHA
set -euo pipefail

# L'indirizzo del deploy hook è un segreto: non viene mai stampato, nemmeno negli errori
status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 -X POST -G \
  --data-urlencode "ref=$COMMIT_SHA" "$RENDER_DEPLOY_HOOK")" || status="nessuna risposta"
if [[ "$status" != 200 && "$status" != 202 ]]; then
  echo "::error::Render non ha accettato il deploy (stato $status)"
  exit 1
fi

echo "Deploy richiesto. Attendo la versione $COMMIT_SHA su $BACKEND_URL"
deadline=$((SECONDS + ${DEPLOY_TIMEOUT_SECONDS:-900}))
while ((SECONDS < deadline)); do
  health="$(curl -fsS --max-time 70 "$BACKEND_URL/health" 2>/dev/null)" || health=""
  if [[ "$health" == *"\"version\":\"$COMMIT_SHA\""* ]]; then
    echo "Back end online"
    exit 0
  fi
  sleep "${POLL_SECONDS:-10}"
done

echo "::error::La nuova versione non è online. La precedente resta attiva: controlla i log su Render"
exit 1
