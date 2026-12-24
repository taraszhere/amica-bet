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

When both players accept, the app holds the wager from each player.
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

Every diamond in the diagram is also a table. That gives six tables:

| Table          | Kind   | Holds                                                    |
|----------------|--------|----------------------------------------------------------|
| bettor         | entity | id, email, display name, password hash, token balance    |
| bet            | entity | id, title, description, wager, status, created at, resolved at |
| friend_request | link   | sender, receiver, status: pending, accepted or rejected  |
| creator        | link   | the bettor who created a bet (one per bet)               |
| opponent       | link   | the bettor who was challenged (one per bet)              |
| vote           | link   | voter, bet, chosen winner (one vote per player per bet)  |

- Two bettors are friends when a request between them is accepted.
- The opponent of a bet must be a friend of the creator.
- A new bettor starts with a balance of 100 tokens.

**Stats** (calculated with queries, not stored)

- played: finished bets of the bettor
- won: bets where the bettor got the pool
- clean rate: finished bets that were not void, divided by finished bets

Friends see only these. A bettor sees more about themselves (`GET /me/stats`):
net profit, volume, record, head-to-head, Wilson lower bound of the win rate,
the chance of being better than a coin flip, effective number of friends,
streaks and max drawdown. Streaks and drawdown order results by `resolved_at`.

The token balance is one number on the bettor. The app changes it
in the same database transaction as the bet status, so it can never
get out of sync.

## 3. Bet lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: creator creates the bet
    pending --> rejected: opponent rejects
    pending --> active: opponent accepts
    active --> settled: both votes name the same winner
    active --> void: the votes do not agree
    rejected --> [*]
    settled --> [*]
    void --> [*]
```

| Status   | Meaning                          | Tokens                           |
|----------|----------------------------------|----------------------------------|
| pending  | waiting for the opponent         | nothing held                     |
| rejected | the opponent said no             | nothing held                     |
| active   | both players are in              | the wager is held from each one  |
| settled  | both votes name the same winner  | the winner gets 2 x wager        |
| void     | the votes do not agree           | each player gets the wager back  |

Rules:

- The creator needs a balance of at least the wager to create a bet.
- On accept, both balances must cover the wager. The app takes the
  wager from both players in one database transaction.
- Each player votes once, and only while the bet is active.
- After the second vote, the app settles the bet in one transaction.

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
| BetService     | CreateBet, AnswerBet, Vote, GetBet, ListMyBets                |
| StatsService   | GetMyBalance, GetMyStats, GetBettorStats (friends only)       |

Every operation outside AuthService uses the `CallerInput` mixin, which
reads the caller from the `X-Bettor-Id` header.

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
│   ├── domain/            pure rules: bet states, settle, stats
│   ├── service/           http4s routes, database access, config, main
│   └── integration-test/  tests against the server and a real database
├── frontend/           TypeScript app (not an sbt module)
└── gateway/            KrakenD config
```

| Module           | Depends on      | Holds                                         |
|------------------|-----------------|-----------------------------------------------|
| smithy           | -               | .smithy files and the generated Scala code    |
| domain           | -               | plain Scala: no http, no database, no effects |
| service          | smithy, domain  | service implementations, repositories, Main   |
| integration-test | service         | end-to-end tests with a real database         |

The server talks to the database through small capability traits,
one for each area, for example `BettorRepository[F]` and
`BetRepository[F]`. The service code gets them as parameters, so a
unit test can pass a fake.

The domain module holds the rules that decide tokens, for example
"two votes agree, so the winner gets 2 x wager". These rules have no
effects, so unit tests for them are fast and simple.

## 6. Persistence

- **Database:** PostgreSQL. It handles many bettors who write at the
  same time.
- **Access:** Skunk, with plain SQL in the `sql"..."` interpolator.
  Queries use the `FROM a, b WHERE ...` style.
- **Migrations:** Flyway, with files in
  `modules/service/src/main/resources/db/migration`. Flyway uses the
  PostgreSQL JDBC driver only to run migrations. Skunk does all
  other database work.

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
                ('pending', 'rejected', 'active', 'settled', 'void')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  CHECK ((status IN ('settled', 'void')) = (resolved_at IS NOT NULL))
);

CREATE TABLE friend_request (
  sender_id   UUID NOT NULL REFERENCES bettor(id),
  receiver_id UUID NOT NULL REFERENCES bettor(id),
  status      TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  PRIMARY KEY (sender_id, receiver_id)
);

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
```

- UUID ids are not guessable.
- `CHECK (balance >= 0)` lets the database itself block a negative balance.
- `resolved_at` is set in the same transaction that makes a bet settled
  or void, and the CHECK keeps it set for those two states only.
- `UNIQUE (bet_id)` on `creator` and `opponent` keeps exactly one
  creator and one opponent for each bet.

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
| Integration | modules/integration-test/         | full API with a real PostgreSQL                    | Integration tests |
| Format      | whole repo                        | scalafmt and scalafix rules                        | Formatting        |
| Gateway     | gateway/                          | KrakenD config syntax and routes (`krakend check`) | Gateway           |

**Unit tests**

- Library: weaver (weaver-cats).
- The domain rules get the most tests: every bet state change, the
  settle rule (agree, disagree), and the stats math.
- Service tests use small in-memory fakes of the repository traits.

**Integration tests**

- Testcontainers starts one PostgreSQL in Docker, shared by all
  suites through weaver's `GlobalResource`. Flyway runs the migrations.
- The tests call the http4s routes in memory, with no network and
  no KrakenD. Each request sets `X-Bettor-Id` to act as a bettor.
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
  sbt-native-packager.
- **Network:** the Cloudflare Tunnel reaches only KrakenD. The API
  and PostgreSQL have no public port.
- **Domain:** the frontend and the gateway use the same domain,
  for example `amicabet.example` and `api.amicabet.example`, so the
  login cookie works.
- **Secrets:** the JWT private key and the database password come
  from environment variables, never from the repo.

The API reads these environment variables at startup and stops if one
is missing:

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
