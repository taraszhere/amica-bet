# Product

<!-- impeccable:product-schema 1 -->

This file holds the product truth for the AmicaBet web UI: who it is for,
what they must do, and what the design must respect. It has no colors,
fonts or layouts. Those go in DESIGN.md after the main screen is chosen.

Sources: Taras's interview answers (2026-12-26), README.md,
ARCHITECTURE.md and the Smithy models on main.

## Platform

web

The app is a responsive web app. Phones come first. Desktop browsers
must also work well.

## Stack

Vite, React and TypeScript in `frontend/`. The API client is generated
from the Smithy models (Smithy to OpenAPI to openapi-typescript and
openapi-fetch). Hosted on Cloudflare Pages. All API calls go through the
KrakenD gateway, which reads the JWT from the httpOnly cookie
`amicabet_token`.

## Users

- **Primary:** working young adults, mostly men, who bet small things
  with friends they know in real life. Example bets (my examples, not
  data): who wins Sunday's game, who finishes a half marathon first,
  whether a friend shows up on time.
- **Device:** mostly a phone, opened for a few seconds at a time between
  other things. A laptop or desktop is also plausible, for example at
  work.
- **Relationship:** every bettor knows the other person. A bet is only
  possible between accepted friends.

## Main task

In the first 10 seconds on the main screen, a person must:

1. **See their open bets.** These are the bets that need them (a
   challenge to accept or reject, a vote to cast) and the bets that are
   still running.
2. **Start a new bet in very few, very easy steps.** Pick a friend, say
   what the bet is, set the wager, send.

Everything else (friends, history, stats) is one step away, not on the
first view.

## Product Purpose

AmicaBet lets two friends make a bet with each other and settle it by
mutual vote. It replaces "you owe me a beer" with a record that both
people agreed to.

Success for the MVP: two friends can register, become friends, create a
bet, accept it, vote, and see the result, without help.

## Positioning

- The other side of every bet is a friend, never the house and never a
  stranger. Nobody can bet with a person they did not accept as a friend.
- The result comes from both players' votes, not from an oracle or a
  data feed. If the votes agree, the winner takes the pool. If they do
  not agree, the bet is void and both get their wager back.
- Tokens have no money value. There is no token store and no way to buy
  tokens. Every bettor starts with 100.

## Operating Context

- Assumption to confirm: bets start in person or in a group chat, and
  the app records them, so speed of entry matters more than detail.
- A bet's life: pending (waiting for the friend's answer), rejected,
  active (both wagers held), then settled or void after both votes.
- The app shows only the caller's own vote (`myVote`). It does not show
  the friend's vote before the bet resolves.
- The balance is visible in the top right corner of every page
  (`GET /me/balance`), like Kalshi.
- Friends can see each other's bets won and clean rate (the share of
  finished bets that were not void). Each bettor sees richer stats for
  themselves (`GET /me/stats`): net profit, record, streaks,
  head-to-head and nemesis, and a few statistical measures.

## Capabilities and Constraints

MVP screens and actions, all backed by existing Smithy operations:

| Area    | What a person can do                                           |
|---------|----------------------------------------------------------------|
| Auth    | Register (email, display name, password), log in, log out      |
| Friends | Find a bettor by email, send a request, accept or reject, list friends |
| Bets    | Create (friend, title up to 100 chars, optional description up to 1000 chars, wager of at least 1 token), accept or reject, vote for the winner, view one bet, list my bets by status |
| Stats   | See my balance, my stats, and a friend's stats                 |

Constraints:

- No token store, no deposits, no payouts, no real money anywhere.
- No public feed and no strangers. Search is by exact email only.
- Bets are 1 against 1. No groups or multi-person pools in the MVP.
- Error cases the UI must handle: not friends, insufficient balance,
  bet not pending, bet not active, already voted, email taken, wrong
  password, not found, unknown server error.

Terms the UI uses: **bettor** (a person), **friend**, **bet**,
**wager**, **pool** (both wagers), **tokens**, **vote**, **void**,
**clean rate**.

Open decisions:

- Whether categories exist at all. The MVP data model has no category
  on a bet. A Kalshi-style bar at the top can filter by status or by
  friend now; real categories need a model change later.
- The "lie score" comes after the MVP.

## Brand Commitments

- Name: **AmicaBet**. Tagline: **"Bet with friends. Settle by vote."**
- Logo: `docs/logo.svg`. Two overlapping circles are the two friends,
  the gold overlap is the shared pool, and the check mark is the agreed
  vote. The current logo colors were made for the README and are not yet
  binding for the app; DESIGN.md decides.

## Design Direction Inputs

From Taras's interview. These are references, not recipes; phase 2 turns
them into five different main screens.

- **Mood:** minimal, dynamic, engaging.
- **Admired:**
  - Kalshi: the horizontal bar of categories at the top.
  - Instagram: how intuitive it feels; nothing needs explaining.
  - Rivian: how alive the page feels as you scroll down.
- **Never:** flashy high-contrast colors; generic dashboards.

## Evidence on Hand

- No real users, bets or screenshots yet. Design versions use invented
  but realistic bets and names, never real people's data.
- Assets: `docs/logo.svg`, `docs/domain-model.svg`.

## Product Principles

1. **Open bets first.** The main screen answers "what needs me and
   what is running" before anything else.
2. **A bet in seconds.** Creating a bet takes few steps and little
   typing; defaults fill what they can.
3. **Friends, not a casino.** It should feel like a friendly rivalry,
   never like gambling. No money language, no urgency tricks.
4. **Obvious without help.** Every action is clear on first use, like
   Instagram. One primary action per screen.
5. **Alive, not loud.** Motion and feedback make it feel dynamic;
   color and contrast stay calm.

## Accessibility & Inclusion

- WCAG 2.2 AA as the target: text contrast, focus visible, all actions
  work by keyboard.
- Touch targets at least 44 by 44 px on phones.
- Respect `prefers-reduced-motion`; the app must work fully with motion
  turned off.
