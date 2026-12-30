# AmicaBet Architecture

1. [Overview](#1-overview)
2. [Domain model](#2-domain-model)
3. [Bet lifecycle](#3-bet-lifecycle)
4. [API](#4-api)
5. [Backend modules](#5-backend-modules)
6. [Persistence](#6-persistence)
7. [Auth and security](#7-auth-and-security)
8. [Frontend](#8-frontend)
9. [Testing](#9-testing)
10. [Deployment](#10-deployment)

## 1. Overview

AmicaBet is a web app where two friends make a bet with each other
and settle it by mutual vote.

A bettor can only bet with a friend. A friend is a bettor who accepted
a friend request. Each bet has two players, a title, an optional
description and a wager in tokens. Tokens have no money value.
Each new bettor gets a starting balance.

Each player's wager leaves their balance when they join the bet: the
creator's when they make the challenge, the opponent's when they accept.
After the event, each player votes for the winner. If the votes agree,
the winner gets the full pool. If the votes do not agree, the bet is
void and each player gets the wager back.

Friends can see each other's stats: bets won out of bets played,
and the clean rate, which is the share of finished bets that were
not void.

Out of scope for the MVP: groups of more than two players, a token
store, bet deadlines, notifications, a lie score and a mobile app.

## 2. Domain model

![AmicaBet ER diagram](docs/domain-model.svg)

The entities Bettor, Bet and TokenTransaction are tables. The diamonds
FriendRequest, Creator, Opponent and Vote are tables too. Pays and For
are the `bettor_id` and `bet_id` columns of `token_transaction`. That
gives seven tables:

| Table          | Kind   | Holds                                                    |
|----------------|--------|----------------------------------------------------------|
| bettor         | entity | id, email, display name, password hash, token balance    |
| bet            | entity | id, title, description, wager, status, created at, resolved at |
| friend_request | link   | sender, receiver, status: pending, accepted or rejected  |
| creator        | link   | the bettor who created a bet (one per bet)               |
| opponent       | link   | the bettor who was challenged (one per bet)              |
| vote           | link   | voter, bet, chosen winner (one vote per player per bet)  |
| token_transaction | log | bettor, bet, amount (+ or -), reason, created at        |

- Two bettors are friends when a request between them is accepted.
- The opponent of a bet must be a friend of the creator.
- A new bettor starts with a balance of 100 tokens.

**Stats** (calculated from the bettor's bets on each call, not stored)

- played: finished bets of the bettor
- won: bets where the bettor got the pool
- clean rate: finished bets that were not void, divided by finished bets

Friends see only these. A bettor sees more about themselves (`GET /me/stats`):
net profit, volume, record, head-to-head, Wilson lower bound of the win rate,
the chance of being better than a coin flip, effective number of friends,
streaks and max drawdown. Streaks and drawdown order results by `resolved_at`.

The token balance is one number on the bettor, and every change to it
is also a row in `token_transaction`: start (the 100 tokens at
register), wager (taken when the bettor joins a bet), win (2 x wager)
and refund (the wager back after a reject, a cancel or a void). The app writes
the balance, the transaction row and the bet status in one database
transaction, so `balance = SUM(amount)` always holds. The balance stays
on `bettor` so that reading it, and refusing a wager the bettor cannot
cover, is one row and needs no sum.

## 3. Bet lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: creator creates the bet
    pending --> rejected: opponent rejects
    pending --> cancelled: creator cancels
    pending --> active: opponent accepts
    active --> settled: both votes name the same winner
    active --> void: the votes do not agree
    rejected --> [*]
    cancelled --> [*]
    settled --> [*]
    void --> [*]
```

| Status   | Meaning                          | Tokens                           |
|----------|----------------------------------|----------------------------------|
| pending  | waiting for the opponent         | the creator's wager is held      |
| rejected | the opponent said no             | the creator gets the wager back  |
| cancelled | the creator took the bet back   | the creator gets the wager back  |
| active   | both players are in              | the wager is held from each one  |
| settled  | both votes name the same winner  | the winner gets 2 x wager        |
| void     | the votes do not agree           | each player gets the wager back  |

Rules:

- Creating a bet takes the wager from the creator. If the balance
  cannot cover it, the bet is not created (InsufficientBalance).
- Accepting takes the wager from the opponent, with the same check.
- Rejecting gives the creator's wager back.
- Only the opponent answers, and only while the bet is pending.
- Only the creator cancels, and only while the bet is pending. After
  the opponent accepts or rejects, the bet cannot be cancelled
  (BetNotPending). For the opponent, cancel fails with NotFound, as
  answer does for the creator.
- Each player votes once, and only while the bet is active. The vote
  names one of the two players as the winner.
- After the second vote, the app settles the bet in one transaction.
- Only the two players can see a bet. For anybody else it does not
  exist, so they get NotFound, also when they try to answer, cancel
  or vote.

Two requests at the same time cannot move tokens twice:

- Answer, cancel and vote first lock the bet row (`SELECT ... FOR
  UPDATE`), so a second request on the same bet waits, then sees the
  new status. A cancel and an accept at the same time: only the first
  one happens, and the second gets BetNotPending.
- Every token move is one `UPDATE bettor SET balance = balance + amount
  WHERE id = ... AND balance + amount >= 0`, then an insert into
  `token_transaction`. The UPDATE locks the bettor row, so two
  challenges or accepts by the same bettor wait for each other. If no
  row changes, the transaction rolls back with InsufficientBalance.
- `CHECK (balance >= 0)` on `bettor` is the last guard.

## 4. API

Every API is defined in Smithy, in `smithy/`. Smithy4s generates the
Scala server code, and the TypeScript client is generated from the
same model (see section 8). The protocol is `alloy#simpleRestJson`.

The server takes the bettor id from the `X-Bettor-Id` header that
KrakenD sets (see section 7), never from the request body.

| Service        | Operations                                                    |
|----------------|---------------------------------------------------------------|
| AuthService    | Register, Login, Logout, GetJwks                              |
| FriendService  | SearchBettor, SendFriendRequest, AnswerFriendRequest, ListFriends, ListFriendRequests |
| BetService     | CreateBet, AnswerBet, CancelBet, Vote, GetBet, ListMyBets     |
| StatsService   | GetMyBalance, ListMyTransactions, GetMyStats, GetBettorStats (friends only) |

Every operation outside AuthService uses the `CallerInput` mixin, which
reads the caller from the `X-Bettor-Id` header.

The services are in the Smithy namespace `amicabet.service`, and the
shared shapes and errors in `amicabet.common`
(`smithy/src/main/smithy/amicabet/`). Smithy4s generates the Scala code
into packages with the same names.

Errors: UnknownError (500, on every service), Unauthorized, NotFound,
NotFriends, InsufficientBalance,
BetNotPending, BetNotActive, AlreadyVoted, EmailTaken.

Smithy4s also writes one OpenAPI file per service into
`smithy/target/scala-3.7.0/resource_managed/main`.

Example:

```smithy
@http(method: "POST", uri: "/bets", code: 201)
operation CreateBet {
    input := {
        @required opponentId: BettorId
        @required title: String
        description: String
        @required wager: Wager
    }
    output := {
        @required bet: Bet
    }
    errors: [Unauthorized, NotFriends, InsufficientBalance]
}

@range(min: 1)
integer Wager
```

## 5. Backend modules

```
amica-bet/
├── smithy/             Smithy files and Smithy4s code generation
├── modules/
│   ├── domain/            pure rules: the stats math
│   ├── service/           http4s routes, database access, config, main
│   └── integration-test/  tests against the service's Docker image and a real database
├── frontend/           TypeScript app (not an sbt module)
└── gateway/            KrakenD config
```

| Module           | Depends on     | Holds                                               |
|------------------|----------------|-----------------------------------------------------|
| smithy           | -              | .smithy files and the generated Scala code          |
| domain           | smithy         | plain Scala on the Smithy types: no http, no database, no effects |
| service          | smithy, domain | service implementations, repositories, config, main |
| integration-test | service        | end-to-end tests against the Docker image           |

The code we write is in packages under `ai.amicabet`, apart from the
generated `amicabet.*` code:

| Package                  | Holds                                               |
|--------------------------|-----------------------------------------------------|
| `ai.amicabet`            | `AmicabetService`, the main class                   |
| `ai.amicabet.config`     | `AppConfig` and `DatabaseConfig`                    |
| `ai.amicabet.repository` | Skunk repositories, session pool, Flyway            |
| `ai.amicabet.routes`     | the http4s routes built from the Smithy services    |
| `ai.amicabet.service`    | the service implementations, like `AuthServiceImpl` |
| `ai.amicabet.util`       | password hashing and JWT signing                    |

The server talks to the database through small capability traits,
one for each area, for example `BettorRepository[F]` and
`BetRepository[F]`. The service code gets them as parameters, so a
unit test can pass a fake.

The domain module holds the stats math (`StatsMath`): Wilson lower
bound, chance of being better than a coin flip, effective friends,
streaks and drawdown. It has no effects, so unit tests for it are fast
and simple. The rules that move tokens (hold the wager, settle, void)
stay in `BetServiceImpl`, next to the transaction they run in.

## 6. Persistence

- **Database:** PostgreSQL. It handles many bettors who write at the
  same time.
- **Access:** Skunk, with plain SQL in the `sql"..."` interpolator.
  Queries use the `FROM a, b WHERE ...` style.
- **Migrations:** Flyway, with files in
  `modules/service/src/main/resources/db/migration`. The API runs them
  at startup, before it opens its port. Flyway uses the PostgreSQL
  JDBC driver only to run migrations. Skunk does all other database
  work.

```sql
CREATE TABLE bettor (
  id            UUID PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  balance       INTEGER NOT NULL DEFAULT 100 CHECK (balance >= 0)
);

CREATE TABLE bet (
  id          UUID PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  wager       INTEGER NOT NULL CHECK (wager > 0),
  status      TEXT NOT NULL CHECK (status IN
                ('pending', 'rejected', 'cancelled', 'active', 'settled', 'void')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  CHECK ((status IN ('settled', 'void')) = (resolved_at IS NOT NULL))
);

CREATE TABLE friend_request (
  sender_id   UUID NOT NULL REFERENCES bettor(id),
  receiver_id UUID NOT NULL REFERENCES bettor(id),
  status      TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  PRIMARY KEY (sender_id, receiver_id),
  CHECK (sender_id <> receiver_id)
);

-- One request per pair of bettors, whoever sent it
CREATE UNIQUE INDEX friend_request_pair_idx
  ON friend_request (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id));

CREATE TABLE creator (
  bettor_id UUID NOT NULL REFERENCES bettor(id),
  bet_id    UUID NOT NULL UNIQUE REFERENCES bet(id),
  PRIMARY KEY (bettor_id, bet_id)
);

CREATE TABLE opponent (
  bettor_id UUID NOT NULL REFERENCES bettor(id),
  bet_id    UUID NOT NULL UNIQUE REFERENCES bet(id),
  PRIMARY KEY (bettor_id, bet_id)
);

CREATE TABLE vote (
  bettor_id        UUID NOT NULL REFERENCES bettor(id),
  bet_id           UUID NOT NULL REFERENCES bet(id),
  chosen_winner_id UUID NOT NULL REFERENCES bettor(id),
  PRIMARY KEY (bettor_id, bet_id)
);

CREATE TABLE token_transaction (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bettor_id  UUID NOT NULL REFERENCES bettor(id),
  bet_id     UUID REFERENCES bet(id),
  amount     INTEGER NOT NULL CHECK (amount <> 0),
  reason     TEXT NOT NULL CHECK (reason IN ('start', 'wager', 'win', 'refund')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((reason = 'start') = (bet_id IS NULL))
);
```

- UUID ids are not guessable.
- `CHECK (balance >= 0)` lets the database itself block a negative balance.
- `resolved_at` is set in the same transaction that makes a bet settled
  or void, and the CHECK keeps it set for those two states only.
- `UNIQUE (bet_id)` on `creator` and `opponent` keeps exactly one
  creator and one opponent for each bet.
- Two bettors have at most one friend request between them. A second
  request in either direction does nothing, so a rejected request stays
  rejected and an accepted one stays accepted. Only the receiver can
  answer a request, and only while it is pending.

Example: all friends a bettor has bet with.

```sql
-- Bets I created: the friend is the opponent
SELECT friend.id, friend.display_name
FROM bettor friend, creator cr, opponent op
WHERE cr.bettor_id = :my_id
  AND op.bet_id = cr.bet_id
  AND friend.id = op.bettor_id

UNION

-- Bets where I am the opponent: the friend is the creator
SELECT friend.id, friend.display_name
FROM bettor friend, creator cr, opponent op
WHERE op.bettor_id = :my_id
  AND cr.bet_id = op.bet_id
  AND friend.id = cr.bettor_id;
```

## 7. Auth and security

```
Browser ──> KrakenD (gateway/) ──> Scala API (private network) ──> PostgreSQL
```

KrakenD Community Edition is the gateway. It is open source and free
(Apache 2.0).

**Register and login** (public routes)

- Register stores the password as a bcrypt hash, never as plain text.
- Login checks the hash and returns a JWT, signed with RS256.
  The token holds the bettor id in `sub` and expires after 1 hour.
- The token goes in an httpOnly cookie, so page scripts cannot read it.
- Logout clears the cookie.
- No refresh tokens in the MVP: the bettor logs in again after an hour.

**Every other route**

- KrakenD reads the JWT from the `amicabet_token` cookie and checks
  the signature against the API's public key at `/.well-known/jwks.json`.
- KrakenD forwards only the headers it lists for each route, so it drops
  any other header the browser sends. On private routes it sets
  `X-Bettor-Id` from `sub`, which replaces any value from the browser.
- The config is in `gateway/krakend.json`. Its README lists the routes.
- The Scala API reads only `X-Bettor-Id` to know who calls.
  Only KrakenD can reach the API.

**Rules in the API**

- A bettor can create a bet only with a friend.
- Only the two players can see a bet, answer it or vote on it.
  Only the creator can cancel it.
- Only friends can see a bettor's stats.
- Email search returns only id and display name, never more.

## 8. Frontend

- **Stack:** TypeScript with Vite and React, in `frontend/`.
- **API client:** Smithy4s generates an OpenAPI file from the Smithy
  model. `openapi-typescript` turns it into TypeScript types, and
  `openapi-fetch` makes typed calls. So the frontend types always
  come from the same Smithy model as the server.
- **Calls:** every call goes to KrakenD. The browser sends the JWT
  cookie by itself, so the frontend code never touches the token.

| Page          | What the bettor does there                              |
|---------------|---------------------------------------------------------|
| Login         | log in or register                                      |
| Friends       | search by email, send requests, accept or reject them   |
| Friend        | see a friend's stats, create a bet with this friend     |
| Bets          | see own bets, grouped by status                         |
| Bet           | accept or reject, vote for the winner, see the result   |

## 9. Testing

| Kind        | Where                             | What it tests                                      | CI workflow       |
|-------------|-----------------------------------|----------------------------------------------------|-------------------|
| Unit        | modules/{domain,service}/src/test | domain rules, services with fake repositories      | Unit tests        |
| Integration | modules/integration-test/         | the service's Docker image with a real PostgreSQL  | Integration tests |
| Format      | whole repo                        | scalafmt and scalafix rules                        | Formatting        |
| Gateway     | gateway/                          | KrakenD config syntax and routes (`krakend check`) | Gateway           |

**Unit tests**

- Library: weaver (weaver-cats).
- `sbt test` runs the unit tests of `domain` and `service`, never the
  integration tests.
- Unit tests cover the stats math. Bet state changes, settling and
  every money move are tested end to end in the integration tests,
  because they depend on the database transaction.

**Integration tests**

- `sbt integration-test/test` first builds the service image with
  `service / Docker / publishLocal`, tagged `latest`. `testOnly` skips
  this step and uses the image that is already in the local Docker.
- `SharedResources`, a weaver `GlobalResource`, starts two containers
  on one Docker network with Testcontainers, shared by all suites:
  PostgreSQL (`postgres:17-alpine`) and `amicabet-service:latest`.
  The service gets the database settings and a fresh JWT key through
  its environment variables, the same way as in production.
- The service runs the Flyway migrations at startup. The tests wait
  until `/.well-known/jwks.json` answers, so the schema is ready
  before any suite starts.
- The service's own log lines show in the test output with a
  `[service]` prefix, so a failed start shows its real error.
- The tests call the service over HTTP with the Smithy4s client,
  with no KrakenD. Requests to private routes set `X-Bettor-Id`
  themselves to act as a bettor. A Skunk session pool lets a test
  read the rows the service wrote.
- Each test creates its own bettors, so tests do not share data.

**Frontend tests:** after the MVP.

## 10. Deployment

```
Browser ──> Cloudflare Pages (frontend)
   │
   └──> Cloudflare Tunnel ──> Oracle VM (Docker Compose)
                                ├── krakend   (only service the tunnel reaches)
                                ├── api       (Scala server)
                                └── postgres  (data on a Docker volume)
```

- **Frontend:** `frontend/` builds to static files on Cloudflare Pages.
- **Backend:** one Docker Compose file runs KrakenD, the API and
  PostgreSQL on the Oracle ARM VM. The API image comes from
  sbt-native-packager (see "API image" below).
- **Network:** the Cloudflare Tunnel reaches only KrakenD. The API
  and PostgreSQL have no public port.
- **Domain:** the frontend and the gateway use the same domain,
  for example `amicabet.example` and `api.amicabet.example`, so the
  login cookie works.
- **Secrets:** the JWT private key and the database password come
  from environment variables, never from the repo.

**API image**

- `sbt service/Docker/publishLocal` builds `amicabet-service` on
  `eclipse-temurin:21-jre`, with `ai.amicabet.AmicabetService` as the
  main class and port 8080 open.
- Each build gets three tags: the version from sbt-dynver (taken from
  the git tags and commit, with `+` changed to `-`), the commit sha,
  and `latest`. sbt-dynver needs the full git history, so the sbt
  workflows check out with `fetch-depth: 0`.

**Configuration**

`modules/service/src/main/resources/application.conf` reads every
setting from an environment variable with HOCON substitution, for
example `host = ${DB_HOST}`. circe-config decodes it into `AppConfig`
and `DatabaseConfig`. The API stops at startup if one is missing:

| Variable          | Holds                                                  |
|-------------------|--------------------------------------------------------|
| `DB_HOST`         | PostgreSQL host, for example `postgres`                |
| `DB_PORT`         | PostgreSQL port, usually `5432`                        |
| `DB_USER`         | PostgreSQL user                                        |
| `DB_PASSWORD`     | PostgreSQL password                                    |
| `DB_NAME`         | PostgreSQL database                                    |
| `JWT_PRIVATE_KEY` | RSA private key in PKCS#8 PEM format                   |

Make a key with
`openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048`.
On startup the API runs the Flyway migrations, then listens on port 8080.

**Local run**

`compose.yaml` at the repo root runs the same three services on a
developer's machine, as the "Run it locally" section of README.md
describes:

| Service    | Image                     | Open to the machine | Notes                                         |
|------------|---------------------------|---------------------|-----------------------------------------------|
| `postgres` | `postgres:17-alpine`      | no                  | data on the `postgres-data` volume            |
| `api`      | `amicabet-service:latest` | no                  | built locally by sbt, never pulled            |
| `gateway`  | `krakend:2.13`            | port 8080           | mounts `gateway/` read only                   |

- The API starts once PostgreSQL is healthy (`pg_isready`), and KrakenD
  starts once the API is healthy (it answers `/.well-known/jwks.json`,
  so the migrations have run).
- `DB_PASSWORD` and `JWT_PRIVATE_KEY` come from a `.env` file that each
  developer makes once with `openssl`. Git ignores it. The database
  user and name are fixed to `amicabet`.
- The production file on the Oracle VM will add the Cloudflare Tunnel
  and take its secrets from the VM, not from fixed values.
