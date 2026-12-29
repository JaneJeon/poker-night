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

A Railway Function, which is a single file. Railway only runs `src/boot.ts`, a few lines that never change. The server, the page and the court cards are files on its volume, next to the scores. Each is known by its fingerprint, and nothing else is ever accepted or run.

So a new version is always the same three steps:

1. `bun build.ts` prints the fingerprints of `index.tsx` and `page.html`.
2. Set the variables `SERVER` and `PAGE` to them. Railway restarts, and the site says the table is being set up.
3. `./send.sh https://…` sends the files. Scores and an unfinished hand are kept.

The `Dockerfile` is for moving it elsewhere.

`TABLE_KEY` is the secret part of the family link. Changing it closes the old link.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3. The inks, the court frame, the small corner signs and the back were matched to photographs of real Bee No. 92 cards. On phones the deck is the jumbo-index No. 77 instead, its letters traced from photographs. The ace of spades is an original drawing, because Bee's own is a trademark.
- Sounds of chips and cards: Kenney's "Casino Audio" and, for the rap on the table, "Impact Sounds", both public domain (CC0). Every sound is a recording of something that happens at a real table. `art/tape.py` puts them on one tape.
- The chips and the case are drawn from Jane's photographs of the real set.

## The rules for every thing on the table

Three questions, for anything on the screen in any state:

1. Can you point at it and name it with one word from the table (a card, my stack, the pot, Mom)?
2. When it changes, did somebody's hand just do that? Nothing moves, gets dealt, turns over or gets changed by itself.
3. If you do with it what your hand does at home, does it answer?

What follows from that:

- **Everyone knows the game, nobody can see the state.** The app never explains the rules or names your hand. But whose turn it is, which round, who started and who did what must be there in one look. (On 29 December I cut the state along with the explanations. That was wrong.)
- **One light.** It's on whoever everyone is waiting for, and their name is on a blue plate. It moves from person to person, and rests on the winner at the end. When it's on several people at once, only the plates show it.
- **What happened is how things lie.** The chips someone put in stay in front of them, always stacked by colour, until the dealer deals again. The bet to match has the big number. Outlines show who still owes, and what. No cards means folded. What you won lies in front of you until you rake it in.
- **Take hold of things.** Drag a chip onto the cloth and it's what you're betting. Take a stack lower down and the whole stack comes. Push it on into the pot and it's said. Into the case, it comes back changed. Slide a card off the deck to deal, throw your open cards in to fold, rap twice on the cloth to check, pull the heap to rake it in. A tap does the ordinary thing too, because not everybody drags.
- **A peek is a peel.** The near edges come up under your finger, all your hidden cards together, and fall flat when you let go. A tap leaves them up until the next tap.
- **A card is hidden or it isn't, also for you.** Your four cards arrive face down. Everyone's two turn over at the same moment. At the end you turn over your own.
- **The dealer deals every card**, and keeps the deck for the whole hand. Until they do, the bets stay where they are, and everybody can see what happened.
- **Only the buttons for what you could say right now**, and each has its own place. Fold never turns into something else. The number on Call is what's still missing.
- **Chips are always the same size.** Each colour keeps its place in front of you.
- **A number lies beside the chips it counts.** A name stands alone.
- **Only sounds a table makes**, and there is no clock.

## How to find what's wrong with it

Checking against the list above only finds what's already on the list. What jumps out at someone is whatever isn't what they expected, and whoever built this can't be surprised by it any more. So give it to someone (or a fresh agent) who knows the real evening and has never seen the app, and explain nothing. In this order:

1. **Before they see it**, they write down one whole hand at the real table: what they see that tells them what's going on, and exactly what their hands do.
2. **Still pictures.** Whose turn is it, what just happened, what would you do? For every answer: did you see it, read it, work it out, or can't you tell? "Read it" is a warning, "worked it out" is a fault.
3. **They play**, always trying first what their hands do at home, and note every time nothing answers and every time something moves that nobody moved.
4. **Compare** with the list from step 1.

Then fix what the findings have in common, not the findings. And run it on a version whose faults are known now and then, to see whether the test still finds them.
