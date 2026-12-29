# Poker night

A private poker table for one family, with their own rules (`RULES.md`). One permanent link, up to four people, Korean or English for each person.

## What's here

- `src/engine.ts` the rules. No screens, no network. `bun test` checks it.
- `src/server.ts` one Bun server. It holds the cards and sends each person only what they may see.
- `src/client.ts` everything that happens in the browser: wording, drawing, movement, sound.
- `src/page.ts` the layout for each screen size, the chip face and the card back.
- `src/bot.ts` the players on the practice table.
- `art/` the court cards, the picture shown when the link is shared (`door.jpg`), and the recordings of chips and cards.
- `MODEL.md` what is on the table and what can happen to it. Read this first.
- `test/` the rule tests, the checks described below, and `deck.ts`, which draws the whole deck on one page.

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
- Sounds of chips and cards: Kenney's "Casino Audio" and, for the rap on the table, "Impact Sounds", both public domain (CC0). Every sound is a recording of something that happens at a real table. `art/tape.py` cuts them into fifty-odd single sounds, so that nothing sounds the same twice in a row.
- The chips and the case are drawn from Jane's photographs of the real set.

## What everything on the screen has to follow from

`MODEL.md`. It lists the four kinds of thing there are, what can be true of each, what people at the table want to know and where they'd look for it, every act with what must be finished before it, the four signs, and which movements matter. It comes before any drawing or code. When something is unclear on screen, look there first: either the screen doesn't follow the model, or the model has a hole.

## How to find what's wrong with it

Fixing what somebody points at, checking that it's fixed and calling it done finds nothing new. It makes the first person who tries it the first real test. (On 28 and 29 December that person was Jane, every time.) What works, cheapest first:

1. **Attack the model on paper.** Give `MODEL.md` to someone fresh and have them walk one hand through it as the dealer, the person betting, someone who folded, someone back from the kitchen and someone who has never been told anything. Fifteen holes the first time, in five minutes.
2. **Let the machine check what a machine can.** `test/physics.mjs` films whole hands frame by frame: no chip or card vanishes, appears, jumps, leaves the screen or is in two places, numbers agree with the chips beside them, and nothing can be pressed while what it depends on is moving. `test/panels.mjs` opens everything that can be opened, on every screen, light and dark, and measures whether each word can be read. `test/touch.mjs` does everything hands can do. `test/evening.mjs` plays an evening with four people. A new kind of fault gets a new check here, so it can't come back.
3. **Fresh eyes, on what they'd really see.** Small and blurred first, then with every word painted over, then before and after. The answers are marked against what really happened. "I understood it at a glance" counts for nothing: nobody who studies a picture is glancing.
4. **Fresh hands.** Before every touch they write down what they expect. Every broken expectation is a finding.
5. **From one remark to its family.** When somebody says one thing is wrong, ask what it's an example of, and go through everything else on the table with that.

Then sort the findings by the one choice that would make several of them disappear, and change that.
