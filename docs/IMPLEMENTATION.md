# How it is built, and why so

Read `MODEL.md` first. The code is an attempt to make the screen behave like that page says, and most of its odd choices only make sense from there.

## The shape

    browser  <— whole visible table, after every change —  server  <—>  Redis (every room)
    browser  —  one small message per act  —>              server   —   engine (rules)

- **Redis holds the truth, and the server nothing.** A room is one key with the whole table and a version. For every act the server loads the room, applies the rules, and saves it only if the version is still the one it loaded. If somebody else was quicker, it does it again with the new one. So any number of servers can serve the same room, and a deploy in the middle of a hand is nobody's business.
- **There are no accounts.** A browser has a secret token, and the token owns a seat. It is kept in the browser's storage and in a cookie, because browsers inside chat apps, and Safari after a week, forget the first.
- **After every change the server sends each person the whole table they may see** (`view` in `src/engine.ts`). Hidden cards leave as a count, never as cards. The browser never works out rules. It asks, and is told what the table now is.
- **The browser draws that table from scratch as HTML**, then changes the page as little as possible to match (`morph`), so a card that is already there stays the same element.
- **Movement is worked out by comparing.** Before and after each draw the client notes where everything lies (`lie`). Then `settle` compares the two and moves whatever changed place: chips from a stack to the pile, the pile to the winner, cards from the deck, cards turning over. Nothing in the server's message says "animate this". If a movement ever goes wrong, the table underneath is still right.

Why this way: there is one source of truth, a late or lost message cannot leave two people seeing different tables, and a phone that wakes up just gets the current table.

### What makes that hold

- **After a save the room's name and version are published.** Every server that has somebody in that room loads it and sends each person their view.
- **Published news may get lost, so nothing depends on it.** Every phone says hello every four seconds. The answer to that compares the version and who is there with what this phone was told last, and sends the table if either is different.
- **Who is there** is in Redis too: when each connection was last heard. Silent for ten seconds means gone. Nothing is counted down anywhere. "Gone long enough to be passed over" and "nobody has been here for one hour" are worked out from times in the state, when somebody asks. Each presence update also gets a distinct marker so a Free request cannot be reused after a return and departure in the same millisecond. The marker does not change those times. Free proofs expire after ten minutes, well before the day of presence history is pruned. Connected browsers get a fresh proof at five-minute boundaries when a full room has an absent player. The existing room time `t.at` also records the latest accepted seated act. It stays in the room when a token gives up its place. Older servers keep that same field. A door’s hello cannot advance it.
- **Every act has a name of its own** (`i`), and the room remembers the last one of each browser (`lastRequestOf`). If the line breaks before the answer, the browser says it again on the next line, and it still counts once. Free and Not me refer to the room and absence the person saw. On reconnect the browser recognizes an accepted request by its name. An unconfirmed return needs another press.
- **During a rolling upgrade**, the new server refuses Free and Not me from older tabs until they reload. An older server still handles these requests under the previous rule. Its presence updates also lack the new markers, so a return and departure in the same millisecond may evade the new check until all servers are upgraded.
- **A newly entered, unused name** can still be undone by Not me. `freshPlaces` records its original chip mix until the place is claimed, dealt to or touched by movement of chips. A room saved by an older server has no such record, so Not me releases access and keeps the person’s line. No browser tokens are sent in these records.
- **A sealed room refuses every act** in one place, `take` in `src/room.ts`, and is never written again. The link of the next room is worked out from its own link (`keyAfter` in `src/links.ts`), so every server leads to the same one and none of them has to store it.
- **When a server stops** it closes its lines with 1012 and doesn't mark anybody as gone. Browsers come straight back. Only a gap of more than two seconds is mentioned to anyone.
- **Single player** runs the same rules in the page (`src/app/talk/practice.ts`) and keeps its table in the browser's own storage. It has a page of its own, `solo.html`, drawn by React.

## The files

| File | What it holds |
|---|---|
| `src/engine.ts` | Every rule. No network, no clock, no randomness of its own (the shuffle is passed in), so each rule can be tested alone. |
| `src/room.ts` | One room at one moment: who sits where, who is there, who may deal, what each may see, and what each act does. No network, no store, no timers. |
| `src/store.ts`, `src/redis.ts` | Where rooms are kept: one small interface, in memory (or the browser's storage) and in Redis. |
| `src/hub.ts` | Joins connections to rooms: load, change, save, tell everyone. |
| `src/ending.ts` | Sealing a room nobody has been in for one hour, and leading people to the next one. |
| `src/links.ts` | Links: a new one, the room it belongs to, and the one after it. |
| `src/server.ts` | HTTP: the page, new rooms and their limits, headers, connections, stopping. |
| `solo.html`, `src/app/solo.tsx` | The page of single player. |
| `src/app/` | The table in React, a folder for each concern: `things` (every chip and card, where it lies and how it may move), `pace` (one thing at a time), `state`, `touch`, `layout`, `draw`, `signs`, `sound`, `words`, `talk` (what's said to the table and by it) and `table` (all of it drawn). |
| `src/bot.ts` | The bots of single player. A bot is handed the same view a person gets, so it cannot see hidden cards. |
| `src/grip.ts` | How many chips a finger grips, from the way it went. |
| `src/client.ts` | One function, `client()`, that is everything at a room's door and at a table: words in both languages, drawing, movement, sound, pacing, taking hold of things. |
| `src/app/` | What React draws: all of the title (`room/TitleScreen.tsx`), where `client()` doesn't run, and parts of the other pages. For those `src/client.ts` leaves an empty element for each part and fills it with `island` (`src/app/island.tsx`). `ui/` holds everything to press that isn't a chip or a card, `words/` its words in both languages. |
| `index.html`, `src/main.ts` | The page shell, and what starts the title or the client in it. |
| `src/style.css` | Room layout and styles. It imports the same `src/app/base.css` as single player. React components import their own styles. |
| `src/sprite.ts` | The chip face, the card back and the suits, drawn once and used everywhere. |
| `vite.config.ts` | How all of that becomes `dist/`. |

## Choosing a control

When you owe four whites, the dashed chips show what is missing. You can put the chips on your bet spot or press “Call 4” (“콜 4”). “Called” labels the chips you put in. A check moves no chips, so “Checked” stands by the name.

On the [React table](../src/app/table/Table.tsx), keep the same chip or card as it moves. [Places](../src/app/things/place.ts) distinguish chips you can still take back on the cloth from chips you bet. [Moves](../src/app/things/moves.ts) list the paths and [flow](../src/app/things/flow.ts) picks the chips that travel. Use [labels](../src/app/signs/labels.ts) for words beside a person or a thing. Reserve dashed outlines for [what is awaited](../src/app/signs/outlines.ts) or [where carried chips can land](../src/app/signs/landings.ts).

For what a player can say or open, use the [React Aria controls](../src/app/ui/). Both pages share [one palette](../src/app/base.css). Keep each control’s appearance and feedback in its own stylesheet. Size and place it on the screen that uses it.

| Control | Where it belongs |
|---|---|
| `Button look="goes on"` | Cream with a 2px navy edge all round. On the title, return to the newest open room or make one if none is listed. At the door, sit down or reclaim a place. After sealing, Play again leads to the next room. |
| `Button look="dark"` | Another way in, such as Single player or using another name. At the table, Fold stays on the left. |
| `Button look="light"` | White. The legal cap stands on the right when it can be paid exactly. |
| `TextButton` | An underlined alternative, such as leaving the final scores. |
| `IconButton` | Give the icon a spoken name. The X replaces the three lines in the same corner. Back changes what the open sheet shows. |
| `MenuRow` | One action on the sheet. Use `about` for its subject, `opensPage` for navigation within the sheet and `costs` for a choice that loses a hand or resets a game. |

Rooms supply actions from [the room client](../src/client.ts). Single player skips the door and gets them from [choices](../src/app/signs/choices.ts). Both use the same [wager choices](../src/app/signs/wager.ts) for the betting words and payment and [Buttons](../src/app/table/Buttons.tsx) to pick the look by position. Deal, Show these two, Check or Call, and Next hand use the same cream button position in the middle. A long action can span the bar when it stands alone. Omit impossible moves, such as Show these two before both spots fill.

A press lowers a button, fades an underlined word, fills an icon or darkens a row. Sliding off cancels the press. Keyboard focus stays visible during a press.

Try [the score sheet](GALLERY.md#try-the-score-sheet) while changing a row or a heading. The score paper owns its rows and notes. The sheet owns the space between actions, the shared corner and the scrolling area. Test placement on the real table as well. A sideways room gives the sheet the opponents' column. In practice the space above your hand gets shorter instead.

For `Button`, `TextButton` and `MenuRow`, return the action’s promise from `onPress`. [useAct](../src/app/ui/act.ts) keeps the pressed appearance while React Aria blocks repeats. A disabled button ignores presses and dims after a short delay. To prevent stray taps, a new [button place](../src/app/signs/buttons.ts) briefly ignores presses. Changing Check to Bet in the same place does not restart the delay. In a room, a pending bet stays down while the other actions are disabled.

Check [the expectations](EXPECTATIONS.md) for `button.keeps-its-place` and `press.down-at-once-and-until-done`. After `npm run build`, run `npx playwright test e2e/buttons.spec.ts --project=laptop -g 'cream face|keyboard focus'` to check the colours, edges and keyboard feedback in the built pages.

## Things in the code, and where each is drawn

| Thing in `MODEL.md` | In the engine | Drawn by (in `src/client.ts` unless a path is given) |
|---|---|---|
| Chips someone has | `player.has`, a mix | `stock`, `stack`, `coin` |
| The pile | `hand.pot`, a mix | `heap`, inside `middle` |
| This round's bets on their owner's side of the pile | `seat.put` | `sides`, `stake`, `staked` |
| Outline of chips still owed | `owes`, `options().call` | `lot`, `hollow`, `partly`, through `stake` |
| Chips you have taken up but not said | not in the engine; `ui.bag`, `ui.lift`, `ui.fore` in the client | `stock` with a lift, and the place in front of you |
| Cards | `seat.up`, `seat.down` (others get only `hidden`, a count) | `card`, `secret`, `inHand`, `backs` |
| The deck | `table.dealer` says who has it | `deck` |
| Who the table waits for | `hand.turn`, `hand.due`, who has not chosen | `waiting`, which lights the name |
| Who starts the betting | `hand.lead` | a label by the name |
| The end of a hand | `hand.over` | `told` for the cards, `said` for the words |
| Another person, the middle, you | | `rival`, `middle`, `table` |
| Title and room door | | `src/app/room/TitleScreen.tsx` and `src/app/room/Door.tsx` |
| The strip and menu | `hand.street`, `paper`, `loans` | `src/app/room/RoomStrip.tsx` and `Menu.tsx`, with what `roomStrip` takes from the table |
| A free place | | `free`, `others` for who sits where |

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

The client follows the same rule on screen. It never draws a number that the chips beside it do not add up to, and a number changes when the chips arrive, not before.

## Pacing: one thing at a time

At a table one thing happens, everyone sees it, and then the next. Messages from the server can arrive faster than that.

- `play` puts each new table into a queue of steps. A step is a table plus how long to hold it (`PACE`: a check is shorter than a raise).
- Between the table before and the table after, `play` makes in-between tables: the table right after someone's move and before the turn passes (`acted`), the new card landed before anyone is asked to act, the cards turned over with the result readable before the pile moves (`over.still`).
- While a step is held, `landing` is set and nothing can be pressed. `rest` and `settled` keep the buttons back until everything they depend on has come to rest.
- A consecutive deal received while the preceding hand is still being shown waits behind its reading, award and deck pass. The return pile then joins the deck before the deal. Old actions are unavailable once the newer hand has arrived. The queue still accepts the room’s next acts.
- If the page was hidden, or too much was missed, it skips straight to the present.
- Things a person does to their own chips are not held back. You can take the next chip while the last one is still moving.

## How chips find their way

- `lie` records every place chips can be: each person's stacks, the place in front of you, each person's side of the pile, the heap.
- `settle` works out what each stack gained and lost and what the pile gained and lost, and decides which journey that was: person to pile, pile to person, or two people exchanging (both halves move at once).
- `toss` flies one stack per colour from where the chips were to the exact place they now lie. The chips already drawn at the destination stay hidden until the flying ones arrive, so nothing is ever in two places or in none.
- `shove` pushes the whole heap to the winner as it lies. `drop` sets down stacks out of the case. `muck` gathers folded cards. At the next hand, React has a `tidy` step into the return pile and a `return` step onto the deck. The room has a return animation stage before drawing the new hand. Both keep the same crosswise pile geometry.
- `sides` splits the pile into the heap and what each person put in this round. When the next card comes, what stood on the sides goes into the heap it was touching.

## Taking hold of things

Two layers.

- **interact.js** (`interactjs` on npm) keeps hold of a pointer from the moment it goes down until it lets go, on mouse and touch, in every browser. It replaced hand-written pointer code, which was the source of several drag faults.
- **What a drag means is ours**: `take`, `pull`, `letGo` for chips, cards and the deck; `lift`, `curl`, `flat` for peeling up your hidden cards.

Chips: `deep` turns where you point on a stack into how many come (one at the top, all at the foot). `paint` shows that before you take them. `offers` lists what the chips you carry could do at each place (bet, call, exchange, lend, wait in front of you). `announce` shows the outline of those chips at the place where they would lie. Letting go over your own stacks always means "back".

The place in front of you has a fixed spot for each colour, shares its ground with no text, and does not rearrange when you let go. That was a fault once; keep it so.

Everything that can be dragged can also be done with a tap, a button or a key. On the React table, `targetAt` supplies both the mouse response and the actual grip on pointer down. A hover only draws the slight card lift or a shallow private bend. The actual peek amount and the table's choices stay separate. In a room, the card mark button can be gripped only if it is already chosen or a spot is free. The button bar keeps its appearance while one hand holds the private edges, with presses blocked until it lets go. Both clients silently put the edges down if the page is hidden or leaves the screen. A late release from the interrupted hand cannot do anything.

## Words

All words are in one table, `W`, in `src/client.ts`, English and Korean side by side. The words of the parts React draws are in `src/app/words/`. Korean is not a translation of the English: a raise is said the way it is said at a Korean card table. Any change to Korean needs a native reader.

## Looks

The chips, case and cloth are drawn from photographs of the family's own set. The real chips are matte: no highlight, the side a little darker than the face, colour blocks running from the face over the rim, chips sitting slightly out of line. The card faces come from a traced real deck; the back and inks were measured from photographs. If you redraw any of it, work from the photographs and compare side by side.

Size, colour and tilt already mean something on a table (a smaller stack is fewer chips). So a chip is never drawn smaller, and a stack is never taller than ten.

## Going live

`npm run build` makes `dist/`, everything a browser gets. Each file in it has a name that changes when it does, so a phone keeps it for good, and only the small `index.html` is asked for again. The server isn't built: Node runs its TypeScript as it is, by leaving the types out. The host makes an image of both from `master` after every push (`Dockerfile`), once the checks have passed. It's told `TABLE_KEY`, the secret part of the family's link, which is never written in this repository, and `REDIS_URL`.

Every run of the checks starts by looking up whether exactly these files have passed all of them before (`.github/workflows/check.yml`). If so, nothing else runs, and the run's summary links to the one that passed. Documents don't count. No check in this workflow gets to see them, so no result can rest on one, and a check of the documents needs a workflow of its own. A result holds for a week, because the machines the checks run on change too. To check the same files again sooner, delete the artifact `passed-…` from the run that passed.

## Traps

- **What ships isn't what `npm run dev` shows.** A build packs the client and leaves out what's only for trying things. The browser tests run on the build, so build before you run them.
- **Only what is a type may be TypeScript in the server's files.** Node takes the types out and runs the rest: no `enum`, no `constructor(public x)`, and imports say `.ts`. `npm run lint` complains.
- **Nothing is shown before the client has drawn the table** (`blocking="render"` in `vite.config.ts`), and the cloth is inside the styles, so there's no empty page first and no bare one. Keep it so when the client gets bigger.
- **The page may only use what comes from its own server.** Its security policy (`src/server.ts`) allows no script, font or picture from anywhere else, and no script written into the page.
- **The stills hide your hand of four.** In the stills, the four cards you choose from sit mostly below the edge, because they rise when a pointer is near. That is the still, not a bug.
- **Two engines.** Run the drag test in Firefox and WebKit. Every browser on an iPhone is WebKit, and it has laid things out differently from Chrome more than once.
- **A mix is `[black, red, white]`**, and black is 50, not 100.
- **`data-k` is identity.** `morph` matches elements by it. Change a key and the element is rebuilt, and whatever was moving jumps. What lies inside a `data-island` belongs to React, and `morph` leaves it alone.
- **Reduced motion.** With that setting on, nothing flies. Things fade in where they end up, at the same moments, with the same sounds. Check both.
- Both tables use [the same speaker](../src/app/sound/speaker.ts), which decodes the tape before the first touch. **Sound starts only after a touch**. The first contact waits at most 400 ms after the first frame opportunity for the engine to run and the recording to be ready. One touch can cause several browser events, so a refused resume request does not stop later attempts during that touch. On a return to a page, the old engine is asked to resume. If it stays stuck, the next touch starts a new one. A touch browser can wait until the finger is released to permit audio. A first drag that bends a hidden card still makes its return sound when released.
- **Single player has nobody else in it.** A fault that shows only with real people needs more than one browser to see: `npx playwright test together`.
