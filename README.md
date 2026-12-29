# Poker night

A private card table for one family, who play their own seven card poker at home and want to play it online too. Someone makes a room and sends its link. Up to four people sit down, each in Korean or English. There is also single player, against bots, in your own browser.

It tries to be the kitchen table and nothing else: chips, cards and a deck that behave as they do at home, and nothing that has to be learned.

## Read first

- `RULES.md`: the house rules, and what the app does where they are silent.
- `MODEL.md`: what lies on the table, what a person expects of each thing, and the few signs there are. Everything on screen has to follow from it. Read it before drawing or coding anything.
- `docs/GAPS.md`: where the app still breaks the model, worst first.
- `docs/CRITIQUE.md`: how to judge a screen here. `docs/PROCESS.md`: why the same mistakes kept coming back, and what is done about it.
- `docs/IMPLEMENTATION.md`: how it's built, and why so.

## How it is put together

| Part | What it is |
|---|---|
| `src/engine.ts` | The rules. No screen, no network, no clock. |
| `src/room.ts` | One room: who sits where, who is there, what each may see and do. |
| `src/store.ts`, `src/redis.ts` | Where rooms are kept: in memory or in Redis. |
| `src/hub.ts` | Joins the people who are connected to the rooms in the store. |
| `src/ending.ts`, `src/links.ts` | The end of a room and the way to the next one, and what a link is. |
| `src/server.ts` | A Bun server: the page, new rooms, connections. It keeps nothing itself. |
| `src/solo.ts`, `src/bot.ts` | Single player and its bots, all in the page. |
| `src/grip.ts` | How many chips a finger grips. |
| `src/client.ts` | Everything in the browser: words, drawing, movement, sound. |
| `src/page.ts` | The page itself: layout for each screen size, the chip face, the card back. |
| `lib/interact.min.js` | interact.js, which does the dragging. |
| `art/` | Court cards, the picture shown when the link is shared, and the recordings of chips and cards. |

## Running it

    bun build.ts
    TABLE_KEY=dev PORT=3000 bun dist/index.tsx

Then open `/` on that port. Rooms are only in memory then, so they are gone when it stops. With `REDIS_URL` they stay, and several servers can run side by side.

Everything it needs to be told is in the environment:

| Variable | |
|---|---|
| `TABLE_KEY` | The secret part of the family's own link, `/t/…`. That room never expires. Never write the real one down anywhere in this repository. |
| `REDIS_URL` | Where rooms are kept. Without it they are gone when the server stops, so `/health` says no. |
| `PORT` | 3000 if it isn't set. |

## Testing it

Cheapest first.

| Run | What it checks |
|---|---|
| `bun test` | The rules. Then rooms, with the built server running several times on one real Redis: two people acting at once, a server that is killed in the middle of a hand, limits, leaving and coming back, and the end of a room. It starts a `redis-server` if there is one, or uses `TEST_REDIS_URL` and deletes everything in it. |
| `test/part.ts` | Makes one page with a single part of the table (the chips, on your turn) to try by hand. The quickest way to judge how something feels. |
| `test/drag.mjs` | Drags chips every which way on that page, in Firefox and WebKit. After each drag: nothing hangs in the air, nothing appeared or went, no outline is left behind. |
| `test/moments.ts` then `test/moments.mjs` | Makes a still of every situation that can come up at the table, laptop and phone. Look at these before anything else when judging a change. |
| `test/situations.ts` | Not run by itself. It finds out which situations can come up, by playing thousands of evenings with dice, and adds the ones nobody picked by hand to the moments. |
| `test/fit.mjs` | Measures every one of those moments on a phone and a laptop in both languages: nothing cut off, nothing on top of something else. |
| `test/press.mjs` | Presses every button and word on the title screen, before you sit down and on your turn, with a finger or a mouse: it goes down at once, comes up when the finger slides off, and stays down until what it does is there to see. |
| `test/play.mjs` | Plays whole hands of single player with mouse and space bar and says what went wrong. |
| `test/together.mjs` | Two people in two browsers: a room, its link, a hand while the server is replaced, leaving in the middle of one, coming back, another browser, a chat app's browser. |

How to run each is in the first lines of the file. The browser tests need Playwright.

Stills answer most questions faster than playing does. Give them to someone who has not seen the app, without captions, and ask what they think is happening and what they would touch.

## Putting it live

Nobody has to remember to. A push to `master` runs the checks (`.github/workflows/check.yml`) and, when they pass, the host builds the `Dockerfile` and swaps it in. If `master` hasn't moved since the pull request was checked, that takes seconds, because files that have already passed every check aren't checked again. Rooms are in Redis, so it doesn't matter whether anybody is playing: an unfinished hand carries on, and phones are connected again before anyone notices. So work on a branch, open a pull request, and merge when it's right.

A change is done when it can be seen live, not before.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3 (`art/COPYING.LESSER.txt`). Inks, court frame and back are matched to photographs of real cards. On phones the deck has large corner letters.
- Sounds: Kenney's "Casino Audio" and "Impact Sounds", public domain (`art/LICENCE-sounds.txt`).
- Dragging: interact.js, MIT (`lib/interact.LICENSE`).
- The chips and the case are drawn from photographs of the family's own set.
