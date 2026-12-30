#!/bin/sh
# Runs all of AmicaBet on your machine: PostgreSQL, the API and KrakenD in Docker,
# and the web app with Vite. Open http://localhost:5173 when it says ready.
# Stop the web app with Ctrl+C; stop the rest with `docker compose down`.
set -e
cd "$(dirname "$0")/.."

# 1. Secrets, made once. Git ignores .env, so they never go into the repo.
if [ ! -f .env ]; then
  echo "Making .env with a new database password and login key"
  echo "DB_PASSWORD=$(openssl rand -hex 16)" > .env
  echo "JWT_PRIVATE_KEY=\"$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 2>/dev/null)\"" >> .env
fi

# 2. The API image, from the code in this checkout.
sbt service/Docker/publishLocal

# 3. PostgreSQL, the API and the gateway on http://localhost:8080.
docker compose up -d --wait

# 4. The web app on http://localhost:5173. Vite passes the API calls on to the gateway.
cd frontend
npm ci
npm run dev
