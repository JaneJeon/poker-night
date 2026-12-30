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
| `src/server.ts` | The server: the page, new rooms, connections. It keeps nothing itself. |
| `solo.html`, `src/app/`, `src/bot.ts` | Single player: the table in React, and its bots, all in the page. |
| `src/grip.ts` | How many chips a finger grips. |
| `src/client.ts` | Everything in the browser: words, drawing, movement, sound. |
| `src/app/` | The parts of the page that React draws. |
| `index.html`, `src/style.css`, `src/sprite.ts` | The page itself: layout for each screen size, the chip face, the card back. |
| `art/` | Court cards, the picture shown when the link is shared, and the recordings of chips and cards. |

## Running it

```sh
npm ci
npm run dev            # http://localhost:5173, page and server together, both start again when you change them
npm run check          # types, lint, rules, rooms, and the words of every moment
npm run gallery        # Storybook at http://localhost:6006
npm run gallery:build  # build the standalone gallery into dist-gallery/
npm run test:gallery   # check the stories in Chromium (once: npx playwright install chromium)
npm run test:browser   # everything that needs a browser (once: npx playwright install webkit firefox)
npm run format         # what Prettier and ESLint can put right by themselves
npm run build          # what a browser gets, into dist/
npm start              # the server as the host runs it
```

Node's version is in `.nvmrc`. A commit is formatted, linted and searched for secrets by [gitleaks](https://github.com/gitleaks/gitleaks), which has to be installed (`brew install gitleaks`).

Everything the server needs to be told is in the environment:

| Variable | |
|---|---|
| `TABLE_KEY` | The secret part of the family's own link, `/t/…`. That room never expires. `npm run dev` uses `dev`. Never write the real one down anywhere in this repository. |
| `REDIS_URL` | Where rooms are kept. Without it they are gone when the server stops, so `/health` says no. |
| `PORT` | 3000 if it isn't set. |

## Testing it

Cheapest first.

| Run | What it checks |
|---|---|
| `npm test` | The rules. The words and buttons of the hand-picked moments (`test/words/`). The named situation combinations and reasons they cannot occur (`test/situations.test.ts`). Rooms, with several servers on one real Redis: two people acting at once, a server that is killed in the middle of a hand, limits, leaving and coming back. It starts a `redis-server` if there is one, or uses `TEST_REDIS_URL` and clears the test room keys in each worker database. |
| `npm run gallery` | Open Controls and choose a state. Each story shows the app's own controls in English and Korean. Select Phone or Laptop in the viewport menu. Hover uses React Aria's real hover state, so a control with no hover style looks the same as at rest. |
| `npm run gallery:compare -- origin/master` | Compare a base commit with HEAD. Open `shots/compare/index.html` to see both pictures for each state. Both versions use HEAD's stories and dependencies. The Gallery workflow publishes the same page in the `before-and-after` artifact and the static site in `storybook`. |
| `npm run dev`, then `/part` | One part of the table (the chips, on your turn) to try by hand. The quickest way to judge how something feels. It isn't in a build. |
| `npx playwright test moments` | Makes stills of the hand-picked moments in both languages on phone and laptop. Adds representative views from seeded evenings for the remaining named combinations. Each added situation is pictured and measured on both layouts, alternating languages. Look at the stills before anything else when judging a change. |
| `npx playwright test drag` | Drags chips every which way, in Firefox and WebKit. After each drag: nothing hangs in the air, nothing appeared or went, no outline is left behind. |
| `npx playwright test play` | Plays whole hands of single player with mouse and space bar and says what went wrong. |
| `npx playwright test together` | Two people in two browsers: a room, its link, a hand while the server is replaced, leaving in the middle of one, coming back, another browser, a chat app's browser. |

When running tests in parallel worktrees, set `TEST_PORT_BASE` to a different, unused port range for each invocation. The default is 3200. The browser uses that port for the app and the next for the parts page; replacement servers and their local Redis instances start 100 and 200 above the base. Unit test workers each reserve a block of 100 ports, starting 1000 above the base. Choose ranges that do not overlap, for example 10000 and 20000.

If you set `TEST_REDIS_URL`, give each concurrent invocation its own disposable Redis instance, with a URL such as `redis://127.0.0.1:6381`. Unit tests select their own database numbers and delete their test room keys; Redis publishes news across databases, so different database numbers within the same instance cannot isolate concurrent runs. Without `TEST_REDIS_URL`, each test invocation starts its own Redis instances if `redis-server` is installed.

`npx playwright` tests what `npm run build` made last. `npx playwright show-report` shows the stills and what went wrong.

Stills answer most questions faster than playing does. Give them to someone who has not seen the app, without captions, and ask what they think is happening and what they would touch.

`e2e/situations/` names what can differ between two tables and which differences should be seen together. Seeded play through the rules and Room supplies witnesses. The test fails if a declared combination has neither a witness nor a reason it cannot happen, or if a witness contradicts that reason. The browser checks that a pictured hand action actually happened. Add a question when a situation calls for a different look or action. The generated set covers those named combinations. Other questions, movement and timing need their own checks.

## Putting it live

Nobody has to remember to. A push to `master` runs the checks (`.github/workflows/ci.yml`) and, when they pass, the host builds the `Dockerfile` and swaps it in. If `master` hasn't moved since the pull request was checked, that takes seconds, because files that have already passed every check aren't checked again. Rooms are in Redis, so it doesn't matter whether anybody is playing: an unfinished hand carries on, and phones are connected again before anyone notices. So work on a branch, open a pull request, and merge when it's right.

A change is done when it can be seen live, not before.

## Where things come from

- Card figures, numbers and suit shapes: "Vectorized Playing Cards 1.3", copyright 2011 Chris Aguilar, LGPL 3 (`art/COPYING.LESSER.txt`). Inks, court frame and back are matched to photographs of real cards. On phones the deck has large corner letters.
- Sounds: Kenney's "Casino Audio" and "Impact Sounds", public domain (`art/LICENCE-sounds.txt`).
- Dragging: [interact.js](https://interactjs.io), MIT.
- Letters: [Gothic A1](https://fonts.google.com/specimen/Gothic+A1), SIL Open Font License.
- The chips and the case are drawn from photographs of the family's own set.
