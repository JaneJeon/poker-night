# Family poker

A private poker table for one family, with their own rules (`RULES.md`). One permanent link, up to four people, Korean or English for each person.

## What's here

- `src/engine.ts` the rules. No screens, no network. `bun test` checks it.
- `src/server.ts` one Bun server. It holds the cards and sends each person only what they may see.
- `src/client.ts` everything that happens in the browser: wording, drawing, movement, sound.
- `src/page.ts` the layout for each screen size, the chip face and the card back.
- `src/bot.ts` the players on the practice table.
- `art/` the court cards, the picture shown when the link is shared (`door.jpg`), and the recordings of chips and cards.
- `test/` the rule tests, and `deck.ts`, which draws the whole deck on one page.

## Running it

    bun build.ts                                        # makes dist/
    TABLE_KEY=dev DATA_DIR=./data PORT=3000 bun dist/index.tsx
    ./send.sh http://localhost:3000                     # hands the server its page and pictures

The table is then at `http://localhost:3000/t/dev`, and `/t/dev/practice` is the table with bots.

## Where it runs

A Railway Function, which is a single file of at most 96 KB. So `dist/index.tsx` is only the server, and the page and the court cards are stored next to the scores on its volume. The server knows them by their fingerprint and accepts nothing else. After every deploy, run `./send.sh https://…` once. Until then the site says the table is being set up.

If only the page changed, there's no need to deploy the server file again: set the variable `PAGE` to the new fingerprint that `bun build.ts` prints, then run `send.sh`. That is how it's set now. The `Dockerfile` is for moving it elsewhere.

`TABLE_KEY` is the secret part of the family link. Changing it closes the old link.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3. The inks, the court frame, the small corner signs and the back were matched to photographs of real Bee No. 92 cards. On phones the deck is the jumbo-index No. 77 instead, its letters traced from photographs. The ace of spades is an original drawing, because Bee's own is a trademark.
- Sounds of chips and cards: Kenney's "Casino Audio", public domain (CC0). The knock is made in the browser.
- The chips and the case are drawn from Jane's photographs of the real set.

## The rules for every thing on the table

One thing looks like one thing. Whatever is true about it shows on the thing itself, not in a label or a place. When that changes, you see it change. Before you touch it you can tell what will happen, and exactly that happens. One thing happens at a time, and there is no clock. If you look away and come back, the still table tells you what happened and whose turn it is, so a move that takes no chips (a check, a fold, a pick) leaves a trace too.

So: blue is face down and white is face up. A floating card or chip is in someone's hand, a flat one is down. Big chips are yours to use now. A cream button goes on, a dark one doesn't. The lit place is whose turn it is.
