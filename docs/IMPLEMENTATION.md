# How it is built, and why so

Read `MODEL.md` first. The code is an attempt to make the screen behave like that page says, and most of its odd choices only make sense from there.

## The shape

    browser  <— whole visible table, after every change —  server  <—>  Redis (every room)
    browser  —  one small message per act  —>              server   —   engine (rules)

- **Redis holds the truth, and the server nothing.** A room is one key with the whole table and a version. For every act the server loads the room, applies the rules, and saves it only if the version is still the one it loaded. If somebody else was quicker, it does it again with the new one. So any number of servers can serve the same room, and a deploy in the middle of a hand is nobody's business.
- **There are no accounts.** A browser has a secret token, and the token owns a seat. It is kept in the browser's storage and in a cookie, because browsers inside chat apps, and Safari after a week, forget the first.
- **After every change the server sends each person the whole table they may see** (`view` in `src/engine.ts`). Hidden cards leave as a count, never as cards. The browser never works out rules. It asks, and is told what the table now is.
- **The browser keeps a list of things**: every chip and every card there is, each once, with the place it lies in (`src/app/things/`). Each is drawn by one element that lives as long as the page, so nothing can be in two places or in none.
- **Movement is a thing changing its place.** For each new table `settle` works out which things have to go where, along the moves `MODEL.md` lists, and a CSS transition takes each element there. Nothing in the server's message says "animate this". If a movement ever goes wrong, the thing still lies where the table says.

Why this way: there is one source of truth, a late or lost message cannot leave two people seeing different tables, and a phone that wakes up just gets the current table.

### What makes that hold

- **After a save the room's name and version are published.** Every server that has somebody in that room loads it and sends each person their view.
- **Published news may get lost, so nothing depends on it.** Every phone says hello every four seconds. The answer to that compares the version and who is there with what this phone was told last, and sends the table if either is different.
- **Who is there** is in Redis too: when each connection was last heard. Silent for ten seconds means gone. Nothing is counted down anywhere. "Gone long enough to be passed over" and "nobody has been here for six hours" are worked out from times in the state, when somebody asks.
- **Every act has a name of its own** (`i`), and the room remembers the last one of each browser (`lastRequestOf`). If the line breaks before the answer, the browser checks the first full view. It repeats the same ID only if the server still remembers the earlier ID. If another tab with the same token has sent a different request meanwhile, the browser takes the view as it is. The server remembers one ID per token, so a simultaneous request between that check and a replay can still defeat this protection.
- **A sealed room refuses every act** in one place, `take` in `src/room.ts`, and is never written again. The link of the next room is worked out from its own link (`keyAfter` in `src/links.ts`), so every server leads to the same one and none of them has to store it.
- **When a server stops** it closes its lines with 1012 and doesn't mark anybody as gone. Browsers come straight back. Only a gap of more than two seconds is mentioned to anyone.
- **Single player** runs the same rules in the page (`src/app/talk/practice.ts`) and keeps its table in the browser's own storage. The table can't tell it from a room: both are a `Talk` (`src/app/talk/talk.ts`).

## The files

| File | What it holds |
|---|---|
| `src/engine.ts` | Every rule. No network, no clock, no randomness of its own (the shuffle is passed in), so each rule can be tested alone. |
| `src/room.ts` | One room at one moment: who sits where, who is there, who may deal, what each may see, and what each act does. No network, no store, no timers. |
| `src/store.ts`, `src/redis.ts` | Where rooms are kept: one small interface, in memory (or the browser's storage) and in Redis. |
| `src/hub.ts` | Joins connections to rooms: load, change, save, tell everyone. |
| `src/ending.ts` | Sealing a room nobody has been in for six hours, and leading people to the next one. |
| `src/links.ts` | Links: a new one, the room it belongs to, and the one after it. |
| `src/server.ts` | HTTP: the page, new rooms and their limits, headers, connections, stopping. |
| `index.html`, `src/app/main.tsx` | The one page of the app: the title at `/`, single player at `/solo`, a room at `/t/<its key>`. |
| `src/app/room/` | The screens around the table: title, door, menu, how a room ended, and what a table needs because the others are somewhere else (`RoomControls.tsx`). `visit.ts` is your visit to a room, `ways-on.ts` and `ways-back.ts` lead from page to page. |
| `src/protocol.ts` | The room requests and replies, with the visible view typed from `Room.view`. |
| `src/app/talk/` | What's said to a table and by it. `room.ts` says it to a room on the server, over the line in `line.ts`, which comes back by itself. `practice.ts` says it to the rules in the page. |
| `src/app/things/` | Every chip and card, where it lies, and how it may move. |
| `src/app/state/`, `src/app/pace/` | What one table knows at one moment, and one thing happening at a time. |
| `src/app/touch/` | What a finger or a mouse has hold of, and what letting go does. |
| `src/app/layout/`, `src/app/signs/` | Where every place is on a phone and on a laptop, and which words, buttons and outlines there are. Both are worked out without drawing anything. |
| `src/app/table/`, `src/app/draw/` | The table, drawn: things, labels, outlines and buttons, and the pictures of chips and cards. |
| `src/app/ui/`, `src/app/words/`, `src/app/sound/` | Everything to press that isn't a chip or a card, all words in both languages, and what is heard. |
| `src/bot.ts` | The bots of single player. A bot is handed the same view a person gets, so it cannot see hidden cards. |
| `vite.config.ts` | How all of that becomes `dist/`. |

## Things in the code, and where each lies

| Thing in `MODEL.md` | In the engine | In `src/app/` |
|---|---|---|
| Chips someone has | `player.has`, a mix | place `stacks:<who>` |
| The pile | `hand.pot`, a mix | places `heap` and `bet:<who>` together (`things/said.ts`) |
| This round's bets | `seat.put` | place `bet:<who>` |
| Chips someone won | `hand.over.got` | place `won:<who>` |
| Chips you have taken up but not said | not in the engine | places `fingers` and `cloth` |
| Outline of chips still owed | `owes`, `options().call` | `signs/outlines.ts` |
| Cards | `seat.up`, `seat.down` (others get only `hidden`, a count) | places `hand`, `spots`, `open`, `hidden` and `folded` |
| The deck | `table.dealer` says who has it | place `deck` |
| Who the table waits for | `hand.turn`, `hand.due`, who has not chosen | `signs/lit.ts`, which lights the name |
| Words on the table | | `signs/labels.ts` says which, `table/written.ts` where |
| A free place | | the ids `free:…` of `seatedAround` (`table/Table.tsx`) |
| The paper | `paper`, `loans` | `room/RoomMenu.tsx` |

**A mix is always `[black, red, white]`.** Black is 50, red is 10, white is 1. Amounts are counted in whites. Mixing the order up is the easiest mistake to make in this code.

## Chips are real

The engine has no "add 20 to someone's balance". Chips lie in a person's `has` or in the `pot`, and every move takes from one place and puts into another (`lay`, `trade`, `give`, `pay`). New chips come out of the case only when someone sits down.

That is why:

- **Paying needs the right chips.** `exact` counts an amount out of what someone has, or says it cannot be done. `pays` and `puts` also allow a chip that is too big if the pile can give change.
- **An exchange needs another holder.** `swap` trades with a person or the pile at fixed rates (`SWAPS`). `changer` picks who. `needs` says which chip has to be broken first. `exchange.ts` owns what comes back from each swap and works out the drag offer by replaying the swaps against the holder's remaining chips. The caller sends `by` in order and shows the net `get`.
- **Splitting a pile is counted out of the pile itself** (`count`), with an exchange first if the chips there cannot make the amount.
- **Won chips have their own place until they are stacked.** `over.gain` and `over.got` keep the result. `over.stacked` records which winners have put their heap away, so every browser sees the same place for those chips. `stacks` tells which chips somebody can give back in an exchange before the next deal.
- **Lending** moves chips from one person to another and the paper remembers it.
- **The paper** (`paper`) is worked out from the table every time. Only what the table no longer shows is written down: who lent whom, and the chips of people whose place was freed (`putAway`).

The page follows the same rule on screen. It never draws a number that the chips beside it do not add up to, and a number changes when the chips arrive, not before.

## Pacing: one thing at a time

At a table one thing happens, everyone sees it, and then the next. Messages from the server can arrive faster than that.

- `steps` (`src/app/pace/steps.ts`) turns the table before and the table now into the steps between them: somebody's bet, the bets joining the heap, the next card, the cards turned over with the hands readable before the pile moves.
- `createTable` (`src/app/state/play.ts`) plays one step after the other. The next begins when everything has landed and everyone could take it in. Until then the table is `quiet`: nobody's name is lit and nobody has a button.
- If the page was hidden, or too much was missed, it goes straight to the present.
- Things a person does to their own chips are not held back. You can take the next chip while the last one is still moving.

## How chips find their way

- `chipsSaid` and `cardsSaid` (`src/app/things/said.ts`) say how many chips of each colour and which cards lie in each place.
- `settle` takes from places that have too many and gives to places that have too few, along the moves in `moves.ts`. A move that isn't listed there is a fault. The table is put right all the same, and a test fails.
- `trips` (`src/app/pace/trips.ts`) says how long each thing travels and when it sets off. A number counts a chip once it has landed.

## Taking hold of things

`createTouch` (`src/app/touch/touch.ts`) hears every pointer on the table and asks where things lie, not which element was hit. `readGrip` says how many chips a finger has hold of, from the way it went. `offerAt` (`src/app/things/offers.ts`) says what letting go over a place would do: bet, exchange, lend, lay out, or nothing and why.

What you lay out lies in the spots your bet will lie in, so saying it moves nothing.

Everything that can be dragged can also be done with a tap, a button or a key.

## Rooms and lines

- **A line that breaks is nobody's business for two seconds.** `line.ts` tries again at once and often. After that the page says so and has no buttons.
- **The first full view after the line comes back tells the browser whether to repeat a pending request.** It repeats the same name when the server still remembers the earlier one. Play again can be repeated even from a sealed room because the next room's link is fixed. Without an answer for eight seconds it's off, and the page says that too. Several swaps are sent one at a time, each with its own ID. If one is refused, the rest are off.
- **An exchange can be several for the rules.** `room.ts` sends them one by one and tells the table of one.
- **What your hands do before you say anything is a gesture** (`hold`, `look`). It goes to the others and is never kept.

## Words

All words are in `src/app/words/`, one file for each language, and a word that's missing in one doesn't compile. Korean is not a translation of the English: a raise is said the way it is said at a Korean card table. Any change to Korean needs a native reader.

## Looks

The chips, case and cloth are drawn from photographs of the family's own set. The real chips are matte: no highlight, the side a little darker than the face, colour blocks running from the face over the rim, chips sitting slightly out of line. The card faces come from a traced real deck; the back and inks were measured from photographs. If you redraw any of it, work from the photographs and compare side by side.

Size, colour and tilt already mean something on a table (a smaller stack is fewer chips). So a chip is never drawn smaller, and a stack is never taller than ten.

## Going live

`npm run build` makes `dist/`, everything a browser gets. Each file in it has a name that changes when it does, so a phone keeps it for good, and only the small `index.html` is asked for again. The server isn't built: Node runs its TypeScript as it is, by leaving the types out. The host makes an image of both from `master` after every push (`Dockerfile`), once the checks have passed. It's told `TABLE_KEY`, the secret part of the family's link, which is never written in this repository, and `REDIS_URL`.

Every run of the checks starts by looking up whether exactly these files have passed all of them before (`.github/workflows/check.yml`). If so, nothing else runs, and the run's summary links to the one that passed. Documents don't count. No check in this workflow gets to see them, so no result can rest on one, and a check of the documents needs a workflow of its own. A result holds for a week, because the machines the checks run on change too. To check the same files again sooner, delete the artifact `passed-…` from the run that passed.

## Traps

- **What ships isn't what `npm run dev` shows.** A build packs the page into a few files. The browser tests run on the build, so build before you run them.
- **Only what is a type may be TypeScript in the server's files.** Node takes the types out and runs the rest: no `enum`, no `constructor(public x)`, and imports say `.ts`. `npm run lint` complains.
- **Nothing is shown before the script has drawn the table** (`blocking="render"` in `vite.config.ts`), and the cloth is inside the styles, so there's no empty page first and no bare one. Keep it so when the script gets bigger.
- **The page may only use what comes from its own server.** Its security policy (`src/server.ts`) allows no script, font or picture from anywhere else, and no script written into the page.
- **Two engines.** Every browser on an iPhone is WebKit, and it has laid things out differently from Chrome more than once. GitHub runs the tests in both WebKit and Firefox.
- **A mix is `[black, red, white]`**, and black is 50, not 100.
- **Reduced motion.** With that setting on, nothing flies. Things are where they end up at the same moments, with the same sounds. Check both.
- **Sound starts only after a touch**, and on iPhones the audio engine can get stuck after a trip to another app, so it is restarted if asking once did not help.
- **Single player has nobody else in it.** A fault that shows only with real people needs more than one browser to see: `npx playwright test together`.
