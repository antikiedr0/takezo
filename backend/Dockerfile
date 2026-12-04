# Obraz deweloperski backendu: wszystkie paczki wchodza juz przy budowaniu,
# wiec kontener startuje gotowy do pracy.
FROM node:26-slim

# openssl jest potrzebny Prismie, build-essential + python3 kompiluja bcrypt.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates build-essential python3 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Najpierw manifesty - warstwa z zaleznosciami przezywa zmiany w kodzie.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 3001
CMD ["npm", "run", "dev"]
