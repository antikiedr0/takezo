# Obraz deweloperski frontendu - Vite z hot reloadem.
FROM node:26-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 5173
# --host 0.0.0.0, bo inaczej Vite slucha tylko wewnatrz kontenera.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
