# Gateway

KrakenD Community Edition config for AmicaBet. See section 7 of
[ARCHITECTURE.md](../ARCHITECTURE.md) for why it is here.

## What it does

- Routes every API path to the Scala API at `http://api:8080`
  (the `api` service in Docker Compose). Any other path gets a 404.
- Public routes, with no JWT: `POST /auth/register`, `POST /auth/login`,
  `POST /auth/logout` and `GET /.well-known/jwks.json`.
- Every other route checks the RS256 JWT in the `amicabet_token` cookie
  against the keys at `http://api:8080/.well-known/jwks.json`. A missing,
  expired or badly signed token gets a 401 from KrakenD.
- After the check, KrakenD sets `X-Bettor-Id` to the token's `sub`.
  It always replaces a value that the browser sent.
- KrakenD forwards only the headers in `input_headers` and the query
  strings in `input_query_strings`. It drops every other header,
  including the `Cookie` header.
- `no-op` encoding passes the API's status code, headers (for example
  `Set-Cookie`) and body through unchanged.

## Check the config

```sh
docker run --rm -v "$PWD/gateway:/etc/krakend:ro" krakend:2.13 \
  check --lint-no-network --test-gin-routes --config /etc/krakend/krakend.json
```

The `Gateway` CI workflow runs the same command on every pull request
and on every push to `main`.

## Run it

```sh
docker run --rm -p 8080:8080 -v "$PWD/gateway:/etc/krakend:ro" krakend:2.13 \
  run --config /etc/krakend/krakend.json
```

KrakenD needs the API at `http://api:8080`, so in practice it runs in
the same Docker Compose network as the API. `compose.yaml` at the repo
root does that: see "Run it locally" in the main README.md.
