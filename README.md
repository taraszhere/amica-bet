<p align="center">
  <img src="docs/logo.svg" alt="AmicaBet: bet with friends, settle by vote" width="560">
</p>

<p align="center">
  <a href="https://github.com/taraszhere/amica-bet/actions/workflows/unit-tests.yml?query=branch%3Amain"><img src="https://github.com/taraszhere/amica-bet/actions/workflows/unit-tests.yml/badge.svg?branch=main" alt="Unit tests"></a>
  <a href="https://github.com/taraszhere/amica-bet/actions/workflows/integration-tests.yml?query=branch%3Amain"><img src="https://github.com/taraszhere/amica-bet/actions/workflows/integration-tests.yml/badge.svg?branch=main" alt="Integration tests"></a>
  <a href="https://github.com/taraszhere/amica-bet/actions/workflows/formatting.yml?query=branch%3Amain"><img src="https://github.com/taraszhere/amica-bet/actions/workflows/formatting.yml/badge.svg?branch=main" alt="Formatting"></a>
  <a href="https://github.com/taraszhere/amica-bet/actions/workflows/dependencies.yml?query=branch%3Amain"><img src="https://github.com/taraszhere/amica-bet/actions/workflows/dependencies.yml/badge.svg?branch=main" alt="Dependencies"></a>
  <a href="https://github.com/taraszhere/amica-bet/actions/workflows/gateway.yml?query=branch%3Amain"><img src="https://github.com/taraszhere/amica-bet/actions/workflows/gateway.yml/badge.svg?branch=main" alt="Gateway"></a>
</p>

AmicaBet is a web app where two friends make a bet with each other and
settle it by mutual vote. You can only bet with people you know: a bet
needs an accepted friend request first.

Tokens have no money value, and there is no token store. Every new
bettor starts with 100 tokens.

## How a bet works

1. You find your friend by email and send a friend request. They accept it.
2. You create a bet for that friend, with a title, an optional
   description and a wager in tokens.
3. Your friend accepts or rejects it. When they accept, the app holds
   the wager from each of you. Until they answer, you can cancel the
   bet and get your wager back.
4. After the event, each of you votes for the winner.
   - If the votes agree, the winner gets the full pool.
   - If the votes do not agree, the bet is void and each of you gets
     the wager back.

Friends see each other's bets won and clean rate, which is the share
of finished bets that were not void.

## Status

AmicaBet is being rebuilt from scratch. The goal for now is a minimal
web app with only what two people need to bet.

| Part                                                   | State       |
|--------------------------------------------------------|-------------|
| Architecture and domain model                          | Done        |
| Database schema (Flyway migrations V1 to V10)          | Done        |
| Smithy models for Auth, Friend, Bet and Stats services | Done        |
| AuthService: register, login, logout, JWKS             | Done        |
| KrakenD gateway config                                 | Done        |
| Docker Compose: PostgreSQL, API and KrakenD            | Done        |
| FriendService: search, requests, friends               | Done        |
| BetService and StatsService                            | Done        |
| Cancel a pending bet                                   | Done        |
| Design system (DESIGN.md) and all screens              | Done        |
| Web app on the real API, with Cancel for pending bets  | Done        |
| Transactions page: every change to your own tokens    | Done        |
| Deployment                                             | Planned     |

## Tech stack

| Area      | Tools                                                           |
|-----------|-----------------------------------------------------------------|
| API       | Scala 3, http4s, Cats Effect, smithy4s (`simpleRestJson`)       |
| Database  | PostgreSQL, Skunk, Flyway                                       |
| Auth      | bcrypt passwords, RS256 JWT in an httpOnly cookie               |
| Gateway   | KrakenD Community Edition: checks the JWT, sets `X-Bettor-Id`   |
| Tests     | weaver-cats, Testcontainers                                     |
| Build     | sbt, scalafmt, scalafix, sbt-native-packager (Docker image)     |
| Frontend  | Vite, React and TypeScript (see DESIGN.md and frontend/)        |
| Hosting   | Cloudflare Pages, Oracle VM with Docker Compose, Cloudflare Tunnel (planned) |

## Repository layout

```
amica-bet/
├── smithy/                   Smithy models; smithy4s generates the Scala code
├── modules/
│   ├── domain/               pure rules: bet states, settle, stats (empty for now)
│   ├── service/              http4s server, Skunk repositories, Flyway migrations
│   └── integration-test/     tests against the service's Docker image and PostgreSQL
├── gateway/                  KrakenD config (see gateway/README.md)
├── frontend/                 Vite + React + TypeScript web app
├── compose.yaml              runs PostgreSQL, the API and KrakenD on your machine
├── scripts/run-local.sh      runs the whole app on your machine
├── docs/                     logo and domain model diagram
└── ARCHITECTURE.md           the full design
```

## Getting started

You need:

- Java 21 (Temurin is what CI uses)
- sbt 1.13
- Docker with Compose, for the integration tests, the gateway check and the local run

| Task                                    | Command                                            |
|-----------------------------------------|----------------------------------------------------|
| Compile everything                      | `sbt compile`                                      |
| Run the unit tests                      | `sbt test`                                         |
| Run the integration tests (uses Docker) | `sbt integration-test/test`                        |
| Check formatting                        | `sbt scalafmtCheckAll scalafmtSbtCheck "scalafixAll --check"` |
| Fix formatting                          | `sbt scalafmtAll scalafmtSbt scalafixAll`          |
| Check declared dependencies             | `sbt undeclaredCompileDependenciesTest unusedCompileDependenciesTest` |
| Build the API Docker image              | `sbt service/Docker/publishLocal`                  |

`sbt integration-test/test` builds the `amicabet-service` image first,
then starts it with PostgreSQL in containers and calls it over HTTP.

To check the gateway config:

```sh
docker run --rm -v "$PWD/gateway:/etc/krakend:ro" krakend:2.13 \
  check --lint-no-network --test-gin-routes --config /etc/krakend/krakend.json
```

## Run it locally

You need Docker with Compose, Java 21, sbt 1.13, Node.js 22 and
OpenSSL. One script runs everything from a clean checkout:

```sh
./scripts/run-local.sh
```

When Vite prints `ready`, open <http://localhost:5173> in Chrome or
Firefox. Create an account, then create a second one in a private
window, so you have a friend to bet with. Stop the web app with Ctrl+C.
The script does these four steps, which you can also run by hand:

1. Make a `.env` file with a database password and a key to sign the
   login token. The script does this only once. Git ignores the file,
   so neither secret goes into the repo:

   ```sh
   echo "DB_PASSWORD=$(openssl rand -hex 16)" > .env
   echo "JWT_PRIVATE_KEY=\"$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048)\"" >> .env
   ```

2. Build the API image from your checkout:

   ```sh
   sbt service/Docker/publishLocal
   ```

3. Start PostgreSQL, the API and the KrakenD gateway, and wait until
   all three are healthy. Only the gateway is open to your machine, at
   `http://localhost:8080`, just as in production. `--force-recreate`
   restarts containers left running from an earlier checkout, because
   KrakenD reads `gateway/krakend.json` only when it starts:

   ```sh
   docker compose up -d --wait --force-recreate
   ```

4. Start the web app. Vite serves it at `http://localhost:5173` and
   passes the API paths (`/auth`, `/bets`, `/friends` and the rest) on
   to the gateway, so the browser sees one origin and the login cookie
   works without CORS:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

The login cookie lasts one hour. After that, the next screen you open
sends you back to log in.

To try the API without the web app, call the gateway with curl:

```sh
# Register: 201 with the new bettor
curl -i -X POST localhost:8080/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","displayName":"You","password":"a-long-password"}'

# Log in: 204, and curl saves the amicabet_token cookie in cookies.txt
curl -i -c cookies.txt -X POST localhost:8080/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-password"}'

# A route that needs the JWT: 401 without the cookie, 200 with it
curl -i localhost:8080/me/balance
curl -i -b cookies.txt localhost:8080/me/balance
```

| Task                                 | Command                          |
|--------------------------------------|----------------------------------|
| See the logs                         | `docker compose logs -f`         |
| Stop, and keep the data              | `docker compose down`            |
| Stop, and delete the data            | `docker compose down -v`         |
| Use a new API build or gateway config | `sbt service/Docker/publishLocal` then `docker compose up -d --wait --force-recreate` |
| Run the web app on sample data, with no backend | `cd frontend && npm run dev:demo` |

The data lives in the `postgres-data` volume, so bettors stay after a
restart. If you make a new key in `.env`, old login cookies stop working
and you log in again. Keep the same `DB_PASSWORD` while the volume
exists, or delete the data with `docker compose down -v` first.

### API settings

The API listens on port 8080 and reads every setting from an
environment variable. It runs the Flyway migrations at startup.

| Variable          | Value                                     |
|-------------------|-------------------------------------------|
| `DB_HOST`         | PostgreSQL host                           |
| `DB_PORT`         | PostgreSQL port                           |
| `DB_USER`         | database user                             |
| `DB_PASSWORD`     | database password                         |
| `DB_NAME`         | database name                             |
| `JWT_PRIVATE_KEY` | RSA private key in PKCS#8 PEM format      |

## Continuous integration

Every workflow runs on each pull request and on each push to `main`.
The badges at the top show their state on `main`.

| Workflow          | What it checks                                         |
|-------------------|--------------------------------------------------------|
| Unit tests        | `sbt test`                                             |
| Integration tests | the API image with a real PostgreSQL                   |
| Formatting        | scalafmt and scalafix                                  |
| Dependencies      | no undeclared and no unused compile dependencies       |
| Gateway           | the KrakenD config (`krakend check`)                   |

## Learn more

- [ARCHITECTURE.md](ARCHITECTURE.md): domain model, bet lifecycle,
  API, modules, persistence, auth, testing and deployment.
- [gateway/README.md](gateway/README.md): what the KrakenD config does.
