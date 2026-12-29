# Poker night

A private card table for one family, who play their own seven card poker at home and want to play it online too. One table, up to four people, Korean or English for each person. There is also a practice table with bots.

It tries to be the kitchen table and nothing else: chips, cards and a deck that behave as they do at home, and nothing that has to be learned.

## Read first

- `RULES.md`: the house rules, and what the app does where they are silent.
- `MODEL.md`: what lies on the table, what a person expects of each thing, and the few signs there are. Everything on screen has to follow from it. Read it before drawing or coding anything.
- `docs/GAPS.md`: where the app still breaks the model, worst first.
- `docs/WHY.md`: why the same mistakes kept coming back, and what is done about it.

## How it is put together

| Part | What it is |
|---|---|
| `src/engine.ts` | The rules. No screen, no network, no clock. |
| `src/bot.ts` | The players on the practice table. |
| `src/server.ts` | One Bun server. It holds the cards and sends each person only what they may see. |
| `src/client.ts` | Everything in the browser: words, drawing, movement, sound. |
| `src/page.ts` | The page itself: layout for each screen size, the chip face, the card back. |
| `src/boot.ts` | The few lines the host runs. They fetch the server and the page by fingerprint. |
| `lib/interact.min.js` | interact.js, which does the dragging. |
| `art/` | Court cards, the picture shown when the link is shared, and the recordings of chips and cards. |

## Running it

    bun build.ts
    TABLE_KEY=dev DATA_DIR=./data PORT=3000 bun dist/index.tsx
    ./send.sh http://localhost:3000

The table is then at `/t/dev` on that port, and `/t/dev/practice` is the table with bots. `TABLE_KEY` is the secret part of the family's link. Never write the real one down anywhere in this repository.

## Testing it

Cheapest first.

| Run | What it checks |
|---|---|
| `bun test` | The rules. |
| `test/part.ts` | Makes one page with a single part of the table (the chips, on your turn) to try by hand. The quickest way to judge how something feels. |
| `test/drag.mjs` | Drags chips every which way on that page, in Firefox and WebKit. After each drag: nothing hangs in the air, nothing appeared or went, no outline is left behind. |
| `test/moments.ts` then `test/moments.mjs` | Makes a still of every moment of a hand, laptop and phone. Look at these before anything else when judging a change. |
| `test/play.mjs` | Plays whole practice hands with mouse and space bar and says what went wrong. |

How to run each is in the first lines of the file. The browser tests need Playwright.

Stills answer most questions faster than playing does. Give them to someone who has not seen the app, without captions, and ask what they think is happening and what they would touch.

## Putting it live

The host runs only `src/boot.ts`. The server and the page are files on its disk, each known by its fingerprint, and nothing else is accepted.

1. `bun build.ts` prints the fingerprints of `dist/index.tsx` and `dist/page.html`.
2. Set the variables `SERVER` and `PAGE` on the host to those two. It restarts and waits for its files.
3. `./send.sh https://the-address` sends them. Scores and an unfinished hand are kept.

Then open the live table and check the change there. A change is done when it can be seen live, not before.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3 (`art/COPYING.LESSER.txt`). Inks, court frame and back are matched to photographs of real cards. On phones the deck has large corner letters.
- Sounds: Kenney's "Casino Audio" and "Impact Sounds", public domain (`art/LICENCE-sounds.txt`).
- Dragging: interact.js, MIT (`lib/interact.LICENSE`).
- The chips and the case are drawn from photographs of the family's own set.
