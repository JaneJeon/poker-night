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
- Sounds of chips and cards: Kenney's "Casino Audio" and, for the rap on the table, "Impact Sounds", both public domain (CC0). Every sound is a recording of something that happens at a real table. `art/tape.py` puts them on one tape.
- The chips and the case are drawn from Jane's photographs of the real set.

## The rules for every thing on the table

**You need to know the family's game, not the app.** Everything on the screen is either a real thing doing what it does on a table, or a plain word. Light, size and tilt only help. They never carry the meaning alone.

- **Your things move only when you move them.** You put in your own ante and change your own chips. The app never does it for you.
- **A look is a look.** You see a hidden card for as long as you hold it. Turning over is for everyone, and for good.
- **What someone did is written in front of them**, with the chips it took, until they act again or the round ends.
- **One line says who everyone is waiting for.** It is always in the same place, and the buttons below it are only ever buttons.
- **A hand has a clear end.** The result stays until you put in your next white. Then the table is empty.
- **Only sounds a table makes.** Nothing rings.
- One thing happens at a time, and there is no clock.

How to check a change: give still pictures to someone who knows poker and has never seen this, and ask them to list everything they had to guess.
