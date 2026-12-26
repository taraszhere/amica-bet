---
name: AmicaBet
description: Bet with friends. Settle by vote.
colors:
  mist: "#eef0f6"
  card: "#ffffff"
  ink: "#14162b"
  ink-muted: "#5b5e74"
  line: "#dde0ea"
  periwinkle: "#5b5fe0"
  periwinkle-deep: "#4a4ed0"
  periwinkle-wash: "#e6e7fc"
  coral: "#ef7a63"
  coral-deep: "#b8432c"
  mint: "#3fae94"
  mint-deep: "#237a66"
typography:
  display:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.84375rem"
    fontWeight: 500
    lineHeight: 1.3
  micro:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  sm: "10px"
  md: "14px"
  lg: "20px"
  xl: "26px"
  pill: "999px"
spacing:
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    height: "46px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "46px"
    padding: "0 16px"
  button-new-bet:
    backgroundColor: "{colors.periwinkle}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    size: "52px"
  bet-card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "16px"
  balance-pill:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  tab-badge:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.ink}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
  sheet:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "10px 18px 18px"
---

# Design System: AmicaBet

This file is the source of truth for how the AmicaBet web app looks and
moves. The tokens in the frontmatter are normative; the CSS in
`frontend/src/styles/tokens.css` mirrors them one to one. Every rule
below comes with its reason, so a later change can tell a rule from a
habit.

Where it came from: Taras chose version 1 ("Stories") of the five
main-screen prototypes for its layout, with the colors of version 5
("Lanes") (2026-12-26). Product truth lives in PRODUCT.md.

## Overview

**Creative North Star: "The group chat, settled."**

AmicaBet should feel like the friendly part of a group chat: quick,
familiar, a little playful, never loud. The layout borrows what people
already know from Instagram (friends in a row of circles at the top, a
feed of cards, a bottom bar with one strong action), so nothing needs
explaining. A Kalshi-style tab bar under the friends sorts bets by what
they need from you.

The colors are calm on purpose: a cool mist ground, white cards, a
deep night ink for text and primary buttons, and periwinkle for the one
thing that starts a new bet. Coral only marks what is waiting on you.
Life comes from motion, not from color: the friend row folds into the
header as you scroll, and sheets slide like they have weight.

**Key Characteristics:**

- Open bets first, a new bet one tap away.
- Calm palette, contrast from ink on white, not from saturated color.
- One authored motion moment per screen.
- No money language. Tokens are points between friends.

## Colors

A cool, quiet palette with one blue-violet action color and one warm
signal color.

### Primary

- **Periwinkle** (#5b5fe0): the New bet button, selected friend and
  focus rings. White text on it is 5.05:1.
  *Why:* one action color makes "start a bet" findable in a second.
- **Periwinkle Deep** (#4a4ed0): periwinkle when used as text or a link,
  and the pressed New bet button.
  *Why:* plain periwinkle on mist is 4.43:1, under AA for small text.
- **Periwinkle Wash** (#e6e7fc): the tint behind a selected friend or
  chip.

### Secondary

- **Coral** (#ef7a63): fills only. The count badge on "Your move", the
  ring around a friend who is waiting on you, the dot on cards that need
  you. Text on it is Ink (6.47:1).
  *Why:* coral is the one warm color, so it always means "this needs
  you".
- **Coral Deep** (#b8432c): coral as text, such as status lines on cards
  that need you and error messages. 5.42:1 on white, 4.75:1 on mist.
- **Mint** (#3fae94) and **Mint Deep** (#237a66): a bet you won. Mint
  for fills, Mint Deep for text (5.19:1 on white).

### Neutral

- **Mist** (#eef0f6): the page ground.
- **Card** (#ffffff): cards, sheets, the bottom bar.
- **Ink** (#14162b): text, the balance pill and primary buttons.
  15.6:1 on mist.
- **Ink Muted** (#5b5e74): secondary text: names, times, hints.
  5.59:1 on mist, 6.37:1 on white.
- **Line** (#dde0ea): card borders, dividers, secondary button borders.

### Avatar tones

Avatars use six fixed tones, picked by the bettor id, with white
initials: `#5b5fe0`, `#2e7a69`, `#b44a35`, `#8a5bd6`, `#2a72a0`,
`#94612f`. Each passes 4.5:1 with white text.
*Why:* random hues produced flashy, clashing circles in the prototypes.

### Named Rules

**The One Warm Color Rule.** Coral appears only where something waits
on the person looking at the screen. *Why:* if coral is decoration, the
"needs you" signal stops working.

**The Deep Text Rule.** Coral, mint and periwinkle are never text color
on light surfaces; their Deep variants are. *Why:* the light variants
fail WCAG AA for text.

## Typography

**Font:** Figtree (Google Fonts), with `system-ui, sans-serif` as the
fallback. One family in weights 400, 500, 600, 700 and 800.
*Why:* Figtree is friendly and round without being childish, and reads
well at phone sizes. One family keeps it minimal and fast to load.

Numbers that change (balance, wagers, pools, counts) use
`font-variant-numeric: tabular-nums`.
*Why:* digits keep their width, so the balance does not jump when it
updates.

### Hierarchy

| Role     | Size              | Weight | Line height | Tracking | Use |
|----------|-------------------|--------|-------------|----------|-----|
| Display  | 2.125rem (34px)   | 800    | 1.05        | -0.02em  | Wager amount in the new-bet sheet, big numbers on stats |
| Headline | 1.375rem (22px)   | 700    | 1.2         | -0.01em  | Sheet and empty-state titles, the wordmark at 21px |
| Title    | 1.1875rem (19px)  | 700    | 1.25        | -0.01em  | Bet titles on cards |
| Body     | 1rem (16px)       | 400    | 1.45        | 0        | Descriptions, buttons (600), inputs |
| Label    | 0.84375rem (13.5px)| 500   | 1.3         | 0        | Names, times, status lines, tabs (600) |
| Micro    | 0.75rem (12px)    | 700    | 1.2         | 0        | Badge counts, friend names under circles (12.5px, 500) |

Scale ratio is about 1.2 (minor third). Nothing is smaller than 12px.
*Why:* 12px is the smallest that stays readable on a phone in daylight.

Body text keeps a measure under 70 characters (cards are at most about
430px wide). Labels are sentence case, never all caps.

## Layout

- **Base unit 4px.** Spacing steps: 4, 8, 12, 16, 24, 32, 48.
  *Why:* a short, fixed scale keeps gaps consistent across screens built
  in parallel.
- **Phone first (390px).** Content column is full width with 12px side
  padding for the feed and 16px for the header.
- **Desktop.** The column grows to at most 880px, centered. From 900px
  the feed becomes two columns of cards. The bottom bar stays.
  *Why:* one layout that widens is simpler to build and test than a
  separate desktop design, and the screen is still a feed.
- **Structure of the main screen, top to bottom:** sticky header
  (wordmark left, balance right), friend row, sticky status tabs, feed,
  fixed bottom bar with the New bet button in the middle.
- **Gaps.** 12px between cards, 12px inside card groups, 16px card
  padding.
- **Touch targets** are at least 44 by 44px. *Why:* PRODUCT.md
  accessibility target, and thumbs.
- **Safe areas.** Header and bottom bar pad with
  `env(safe-area-inset-*)`.

## Elevation & Depth

Mostly flat with tonal layers: mist ground, white cards with a 1px Line
border.

**Shadow Vocabulary:**

- `--shadow-card`: `0 1px 2px rgba(20,22,43,.04), 0 12px 28px -22px rgba(20,22,43,.30)`.
  Cards. Soft, offset downward, so a card sits just above the mist.
- `--shadow-raised`: `0 8px 20px -8px rgba(91,95,224,.55)`. The New bet
  button only.
- `--shadow-sheet`: `0 -12px 40px -12px rgba(20,22,43,.25)`. Bottom
  sheets.

The header and the status tabs are solid Mist. Only the bottom bar is
translucent (white at 92% with `backdrop-filter: blur(12px)`), and that
is the only blur.
*Why:* cards scrolling under a translucent header showed through as a
blurred smear (review round 2); at the bottom the blur keeps context
without competing with the balance.

## Shapes

- Radii: 10px (chips inside sheets), 14px (buttons, inputs, the New bet
  button), 20px (cards), 26px (top corners of sheets), pill (balance,
  badges, status chips).
  *Why:* rounder outer shapes and tighter inner shapes read as nested.
- Avatars are circles. A friend waiting on you gets a 2.5px coral ring
  with a 2.5px mist gap.
- Borders are always full 1px Line borders. Never a bar down one side.

## Motion

Motion is how AmicaBet feels "dynamic" while staying minimal. Each
screen gets **one authored moment**; everything else is quick feedback.

**Tokens** (in `tokens.css`):

| Token            | Value                          | Use |
|------------------|--------------------------------|-----|
| `--dur-press`    | 160ms                          | Button press scale |
| `--dur-fast`     | 200ms                          | Tab underline, color and border changes |
| `--dur-base`     | 280ms                          | List item entrance, other small entrances |
| `--dur-toast`    | 400ms with `ease`              | Toasts (Sonner style, calm and interruptible) |
| `--dur-sheet`    | 380ms                          | Bottom sheet in and out |
| `--ease-out`     | cubic-bezier(.16, 1, .3, 1)    | Things arriving: cards, toasts |
| `--ease-sheet`   | cubic-bezier(.32, .72, 0, 1)   | Sheets and anything dragged |

**The authored moment on the main screen: the friend row folds away.**
As the friend row scrolls up under the header (the first 110px), its
circles shrink to 70% and fade out, and the status tabs dock under the
header. Scrolling back brings them back. The effect follows the scroll
position directly, with no delay and no change to layout, so nothing
below it jumps.
*Why:* this is the Rivian feeling Taras asked for (the page reacts to
the scroll) without parallax or scroll-jacking, and it gives the feed
more room on a phone.

**Feedback rules:**

- Buttons scale to 0.97 on press over `--dur-press`. *Why:* a tap
  should feel physical.
- Cards rise 12px and fade in on first load, 50ms apart, at most the
  first 6. Later updates do not animate the list. *Why:* the entrance
  says "fresh data"; animating every update would be noise.
- The new-bet sheet slides up from the bottom with `--ease-sheet` over
  `--dur-sheet`; the scrim fades over `--dur-fast`.
- Toasts drop in from the top over `--dur-toast` with `ease` and leave
  after 2.6s.
- Every UI animation other than sheets and toasts stays under 300ms.
  *Why:* longer UI motion feels slow (motion review, phase 6).
- Entrances start from `scale(0.95)` or a small offset with opacity,
  never from `scale(0)`. Hover motion only runs under
  `(hover: hover) and (pointer: fine)`.
- Skeleton shimmer runs at 1.4s per cycle.
- Only `transform` and `opacity` animate (plus the row height in the
  authored moment). *Why:* they stay smooth on mid-range phones.

**Reduced motion:** under `prefers-reduced-motion: reduce`, nothing
moves: no keyframes, no transforms. Fades and color changes stay, so a
state change still reads. The friend row stays open, the shimmer stops,
and the sheet appears without sliding.
*Why:* PRODUCT.md requires the app to work fully with motion off.

## Components

### Header
Wordmark (logo mark plus "AmicaBet", Headline at 21px, weight 800) on
the left, balance pill on the right. Sticky, solid Mist.

### Balance pill
Ink pill, white tabular number, "tokens" in 60% white. Always visible
top right on every screen. *Why:* PRODUCT.md, like Kalshi.

### Friend row
Horizontal scroll of 58px avatar circles with names (12.5px) under
them. The first item is "Everyone". Tapping a friend filters the feed
to bets with that friend; the selected one gets an Ink ring and bold
name. A coral ring marks a friend with a challenge waiting on you.

### Status tabs
Underline tabs: Your move, Live, Waiting, Done. Selected: Ink text and
a 2px Ink underline. "Your move" shows a coral count badge with Ink
text when it is not zero; its space is kept while loading so the tabs
do not move. Sticky under the header.

- **Your move:** everything that waits on you: challenges sent to you,
  and live bets you have not voted on yet. *Why:* someone who opens the
  app for a few seconds clears "Your move"; a vote hidden in another tab
  never gets cast (review round 3).
- **Live:** all accepted bets, voted or not.
- **Waiting:** challenges you sent that the friend has not answered.
- **Done:** settled, void and rejected bets.

### Bet card
White, 20px radius, Line border, `--shadow-card`, 16px padding, 12px
gap. Anatomy: friend avatar (34px), name and time; title (Title role,
never truncated, wraps); description (Body, Ink Muted, clamped to 3
lines with a More button); a pool chip ("10 each · pool 20") and a
status line with a colored dot; actions.

Actions by state:
- Challenge to you: primary "Accept 10", secondary "Pass".
- Live, not voted: status line "Your vote: who won?" in Coral Deep with
  a coral dot, and two equal secondary buttons, "I won" and
  "Marco won". A tap opens an inline confirm row on a Periwinkle Wash
  panel: "Vote Marco won? You can't change it later." with primary
  "Confirm vote" and secondary "Cancel".
  *Why:* a filled "I won" nudged self-serving votes, and a vote is
  final, so one mis-tap must not send it (review round 2).
- You voted: no buttons, status "You voted. Waiting on Marco".
- Others: no buttons.

### Buttons
- **Primary:** Ink fill, white text, 46px tall, 14px radius, weight 700.
  Hover: Ink at 90%. Pressed: scale 0.97. Disabled: 40% opacity, no
  pointer. Busy: label replaced by a small spinner, width kept.
- **Secondary:** white, Line border, Ink text. Same sizes and states.
- **New bet:** 52px periwinkle square with 14px radius (`--radius-md`) and a plus icon,
  in the middle of the bottom bar, `--shadow-raised`. Label "New bet"
  for screen readers.
- One primary button per card. *Why:* the next step is never in doubt.
  The exception is the vote: its two answers are equal secondaries,
  because a primary would suggest the right answer.

### Bottom bar
Fixed, white at 92% with blur, Line top border. Bets, Friends, New bet,
Stats, You. Current item in Ink and bold, others Ink Muted.

### New bet sheet
Bottom sheet, three steps with a 3-part progress bar: who (friend grid,
3 columns), what (text area, 100 characters, with 4 idea chips), how
much (big Display number with chips 5, 10, 20, 50 and "winner takes
N"). Back and Next at the bottom; the last button says "Send to Marco".
If a friend is selected in the friend row, the sheet starts at step 2.
A 44px close button sits at the top right. Next stays disabled until
the step is filled in (a friend picked, text typed). The placeholder
never repeats a chip. Errors show in Coral Deep above the buttons and
name the fix. New bet opens while the screen is still loading; step 1
then shows skeleton friends.

### Toast
Ink pill at the top, white text, one line. Says what just happened:
"Bet on. 10 tokens held from each of you".

### Loading
Skeleton cards in the same shape as real cards (avatar circle, two
title bars, chip, two button blocks) in `#e3e6ef` with a light shimmer.
The friend row shows 5 skeleton circles. The balance pill shows a
skeleton bar. *Why:* the layout does not jump when data arrives.

### Empty
Centered in the feed: headline "No bets yet", one line of body text,
and a primary button "Make your first bet" that opens the sheet. Each
tab has its own short line ("Nothing waiting on you." for Your move).
With no friends, the friend row shows one "Add friend" circle with a
plus.

### Error
In place of the feed: headline "Couldn't load your bets", body "Check
your connection and try again.", and a secondary button "Try again".
The header and bottom bar stay. An action that fails (accept, vote,
send) keeps the card or sheet as it was and shows the reason in a
toast, such as "Not enough tokens for this wager".

### Long text
Titles up to 100 characters wrap fully. Names up to 50 characters
truncate with an ellipsis on one line in headers and under circles.
Descriptions up to 1000 characters clamp at 3 lines with More. Long
words break (`overflow-wrap: anywhere`). Balances up to 6 digits fit
the pill.

## Do's and Don'ts

### Do:

- **Do** keep the balance pill top right on every screen. *Why:* it
  answers "what can I bet" at a glance (PRODUCT.md).
- **Do** say "tokens" with every amount. *Why:* they are points, not
  money.
- **Do** use the Deep color variants for text. *Why:* contrast.
- **Do** keep one primary button per card and per sheet step. *Why:*
  the next step is never in doubt.
- **Do** write status lines from the reader's side: "Jake challenged
  you", "You voted. Waiting on Dev". *Why:* it says what happens next.
- **Do** test every screen at 390px and 1280px with long names and
  titles. *Why:* real names and bets are long.

### Don't (never do):

- **Don't** use currency symbols, "cash", "odds", "win big", "jackpot"
  or similar. *Why:* AmicaBet is not gambling; there is no money and no
  token store.
- **Don't** use neon, saturated gradients or high-contrast color blocks.
  *Why:* Taras ruled out flashy high-contrast colors.
- **Don't** build dashboard grids of stat tiles on the main screen.
  *Why:* Taras ruled out generic dashboards; stats live one tap away.
- **Don't** add countdowns, "only 2 left" or other urgency tricks.
  *Why:* bets are between friends; pressure is a casino pattern.
- **Don't** use coral for anything that does not wait on the user.
  *Why:* it would dilute the "needs you" signal.
- **Don't** show a friend's vote before the bet resolves. *Why:* the
  API does not expose it, and seeing it would invite copying or
  spiting the other vote.
- **Don't** truncate bet titles. *Why:* the title is the term both
  friends agreed to.
- **Don't** add more than one authored motion moment per screen, and
  never parallax or scroll-jacking. *Why:* minimal and fast; motion is
  a signal, not wallpaper.
- **Don't** use emoji or text glyphs as icons. *Why:* they render
  differently on every phone; use the stroke icon set (2px stroke,
  round caps, 24px).
- **Don't** put a colored bar down one side of a card. *Why:* it is a
  dated pattern and duplicates the status dot.
- **Don't** use all-caps labels or small tracked eyebrows over
  headings. *Why:* sentence case reads faster and fits the friendly
  tone.
- **Don't** use a modal dialog to create a bet. *Why:* the bottom
  sheet keeps the feed in view and is where thumbs are.
- **Don't** write a color, size or duration in a component that is not
  a token here. *Why:* screens are built in parallel; tokens keep them
  one app.
