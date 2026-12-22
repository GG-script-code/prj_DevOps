# Fase 1: compila il front end. Node.js e dipendenze restano in questa fase.
FROM node:24-alpine AS build
WORKDIR /app
# Le dipendenze cambiano meno del codice: copiarle prima sfrutta la cache dei layer
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Fase 2: immagine finale, con Nginx e i soli file statici
FROM nginx:1.31-alpine
# Correzioni di sicurezza uscite dopo la pubblicazione dell'immagine base
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/nginx-health || exit 1
CMD ["nginx", "-g", "daemon off;"]
