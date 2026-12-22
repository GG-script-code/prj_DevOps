FROM node:26-alpine
# Correzioni di sicurezza uscite dopo la pubblicazione dell'immagine base
RUN apk upgrade --no-cache
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# npm serve solo qui: a runtime si esegue direttamente node, quindi viene rimosso
RUN npm ci --omit=dev \
  && npm cache clean --force \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
            /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
COPY src ./src
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3000}/health" || exit 1
# Forma exec: node riceve direttamente SIGTERM e chiude il server in modo ordinato
CMD ["node", "src/server.js"]
