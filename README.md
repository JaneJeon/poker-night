# Poker night

A private card table for one family, who play their own seven card poker at home and want to play it online too. One table, up to four people, Korean or English for each person. There is also a practice table with bots.

It tries to be the kitchen table and nothing else: chips, cards and a deck that behave as they do at home, and nothing that has to be learned.

## Read first

- `RULES.md`: the house rules, and what the app does where they are silent.
- `MODEL.md`: what lies on the table, what a person expects of each thing, and the few signs there are. Everything on screen has to follow from it. Read it before drawing or coding anything.
- `docs/GAPS.md`: where the app still breaks the model, worst first.
- `docs/CRITIQUE.md`: how to judge a screen here. `docs/PROCESS.md`: why the same mistakes kept coming back, and what is done about it.
- `docs/IMPLEMENTATION.md`: how it's built, and why so.

## How it is put together

| Part                                           | What it is                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/engine.ts`                                | The rules. No screen, no network, no clock.                                                                         |
| `src/bot.ts`                                   | The players on the practice table.                                                                                  |
| `src/server.ts`                                | One Node server (Hono for pages, ws for the rest). It holds the cards and sends each person only what they may see. |
| `src/client.ts`                                | Everything in the browser: words, drawing, movement, sound.                                                         |
| `index.html`, `src/style.css`, `src/sprite.ts` | The page itself: layout for each screen size, the chip face, the card back.                                         |
| `art/`                                         | Court cards, the picture shown when the link is shared, and the recordings of chips and cards.                      |

## Running it

```sh
npm ci
npm run dev            # http://localhost:5173/t/dev, page and server together, both start again when you change them
npm test               # the rules
npm run test:browser   # everything in a browser (npx playwright install webkit firefox, once)
npm run lint           # TypeScript, ESLint and Prettier
npm run format         # let Prettier put it right
npm run build          # what a browser gets, into dist/
npm start              # what the host runs. It needs TABLE_KEY, and keeps its scores in DATA_DIR
```

`/t/dev` is the table and `/t/dev/practice` the one with bots. `TABLE_KEY` is the secret part of the family's link, and here it's `dev`. Never write the real one down anywhere in this repository.

Node's version is in `.nvmrc`. A commit is checked and formatted on the way in, and looked through for secrets by [gitleaks](https://github.com/gitleaks/gitleaks), which has to be installed (`brew install gitleaks`).

## Testing it

Cheapest first.

| Run                           | What it checks                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                    | The rules.                                                                                                                                          |
| `npm run dev`, then `/part`   | One part of the table (the chips, on your turn) to try by hand. The quickest way to judge how something feels. It isn't in a build.                 |
| `npx playwright test moments` | Makes a still of every moment of a hand, laptop and phone, English and Korean. Look at these before anything else when judging a change.            |
| `npx playwright test fit`     | Measures every moment on eleven screens: nothing is cut off, nothing lies on something else.                                                        |
| `npx playwright test drag`    | Drags chips every which way, in Firefox and WebKit. After each drag: nothing hangs in the air, nothing appeared or went, no outline is left behind. |
| `npx playwright test play`    | Plays whole practice hands with mouse and space bar and says what went wrong.                                                                       |

`npx playwright` tests what `npm run build` made last, so build first. `npx playwright show-report` shows the stills and what went wrong. How to run a single screen or a longer game is in the first lines of each file in `e2e/`.

Stills answer most questions faster than playing does. Give them to someone who has not seen the app, without captions, and ask what they think is happening and what they would touch.

## Putting it live

Nobody has to remember to. A push to `master` runs the checks (`.github/workflows/ci.yml`) and, when they pass, the host builds the `Dockerfile` and swaps it in. Scores and an unfinished hand are on its disk and carry on; everyone's phone reconnects by itself within a few seconds. So work on a branch, open a pull request, and merge when it's right.

A change is done when it can be seen live, not before.

## Where it runs

`.railway/railway.ts` describes the host's side: the app, Redis beside it, the disk with the scores, and how a new version takes over. With the [Railway CLI](https://docs.railway.com/cli), logged in and linked to the project:

```sh
railway config plan     # what would change. Changes nothing
railway config apply    # shows the same again, asks, and does it
```

Read the plan before you apply it. Anything there that isn't in the file is deleted, a disk too. No secret is in the file: `preserve()` means that the value stays as it is on the host.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3 (`art/COPYING.LESSER.txt`). Inks, court frame and back are matched to photographs of real cards. On phones the deck has large corner letters.
- Sounds: Kenney's "Casino Audio" and "Impact Sounds", public domain (`art/LICENCE-sounds.txt`).
- Dragging: [interact.js](https://interactjs.io), MIT.
- Letters: [Gothic A1](https://fonts.google.com/specimen/Gothic+A1), SIL Open Font License.
- The chips and the case are drawn from photographs of the family's own set.
