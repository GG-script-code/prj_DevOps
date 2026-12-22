#!/usr/bin/env bash
# Aggiunge alla build del front end le regole di Netlify per l'ambiente scelto.
# Uso: BACKEND_URL=https://... scripts/prepare-netlify.sh <cartella della build>
set -euo pipefail

# Come Nginx in locale: /api e /health vanno al back end, il resto al router dell'app
cat > "$1/_redirects" <<RULES
/api/*     $BACKEND_URL/api/:splat   200
/health    $BACKEND_URL/health       200
/assets/*  /index.html               404
/*         /index.html               200
RULES

cat > "$1/_headers" <<'RULES'
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
RULES
