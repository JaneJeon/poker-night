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

Three questions, for anything on the screen in any state:

1. Can you point at it and name it with one word from the table (a card, my stack, the pot, Mom)?
2. When its look changes, did somebody's hand just do that? A smaller stack means fewer chips, a face-up card is an open card, a faded person means nothing. Never borrow size, colour, brightness or tilt to say something else.
3. If the app knows something the table doesn't (a rule, whose turn it is), does it say so the way a table does: in a few spoken words, at the moment it matters?

What follows from that:

- **Everyone knows the game.** The app never explains the rules, the pot or what you're holding. Words are for how to work the screen, and for what a screen hides.
- **A look is a look.** Your hidden cards stay where they are, face down. Only the edges nearest you bend up, all of them together, until you touch them again. Turning over is for everyone, and for good.
- **Chips are always the same size and can always be touched.** If one can't go in, it comes up, somebody says why, and it drops back.
- **A number lies beside the chips it counts.** A name stands alone.
- **One cloth, evenly lit.** Who everyone is waiting for is said in words, at that person and in one fixed line on your side. Blue is only ever you.
- **Your things move only when you move them.** You put in your own ante and change your own chips, out of the case.
- **The deck lies in the middle during a hand, and then with whoever deals next.**
- **What someone did stays in front of them**, with the chips it took, until they act again or the round ends.
- **A hand has a clear end.** The result stays until you put in your next white. Then the table is empty.
- **Only sounds a table makes.** Nothing rings.
- One thing happens at a time, and there is no clock.

How to check a change: give still pictures to someone who knows this family's game and has never seen the app. Ask two separate questions: what did you have to guess about the app, and what is it telling you that you already know?
