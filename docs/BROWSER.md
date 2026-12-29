# The new browser side: the plan

The page is being rebuilt with React and TypeScript in `src/app/`, beside the old client (`src/client.ts`), which stays live until this one can do everything it can. `MODEL.md` says what must be true, `docs/EXPECTATIONS.md` says it as sentences a test can check. This page says how the code makes those sentences hard to break.

## The one idea

**There is one list of things, and it is the state.** All 160 chips of the case and all 52 cards are in it from the first moment to the last. Each has an id and exactly one place. The list never gets longer or shorter, so a chip cannot appear, vanish or double. What the table says and what your hand does both only change places in that list, through two pure functions. Everything on screen is worked out from it.

    what the table says ─ pace ─> settle ─┐
                                          ├─> things ─> where each lies ─> one component each
    finger or mouse ─────────────> hand ──┘       └──> numbers, words, outlines, lit names, buttons, sounds

Chips in your fingers, chips on your cloth and cards in the two spots are places like any other. Nothing has a second copy anywhere.

## The parts

Each folder may import only from the ones above it, and ESLint checks that. Down to `touch`, nothing knows about React or the page.

| Folder in `src/app/` | What it holds | Tested with |
| --- | --- | --- |
| `things/` | The places. `moves.ts`: the two lists of moves from `MODEL.md`, as data. `settle.ts`: moves things to where the table says they lie, using only listed moves. `hand.ts`: what your own hand may do. `offers.ts`: what each place would do with the chips you carry | random whole hands |
| `pace/` | Two tables in, the steps between them out: one thing happens at a time. How long each thing travels | random whole hands |
| `draw/` | One chip, one card, the deck, the case. Pictures without any state | the gallery |
| `layout/` | Where every place is, for any screen size, as plain numbers. Which spot in it a thing gets. What lies under a point | many screen sizes |
| `talk/` | What can be said to a table, over a socket or to the rules and bots inside the page. The table cannot tell which | fake time |
| `state/` | Everything one table knows at one moment, and the queue that plays the steps | fake time |
| `signs/` | What is lit, outlined, lifted and shaded, which word stands at which place, which buttons there are | situations |
| `words/` | Korean and English. Both have the same type, so a missing word does not compile | the compiler |
| `sound/` | What arrives makes a sound; the player | a list of what would be heard |
| `touch/` | A finger or a mouse goes down, moves and comes up: what the hand does. The only part that knows a finger from a mouse | a hand that goes where the layout says things lie |
| `ui/` | What isn't a thing on the table: buttons, sheets, fields. From React Aria Components; only the look is ours | the gallery |
| `table/` | The layer of things, and a component for each place with its words | the gallery |
| `room/` | Title, door, menu, the final score | the gallery |

`situations/` plays hands with the real rules and bots and names the moments worth looking at. The gallery and the tests take their tables from there.

## Decisions, and what they rest on

**Things lie in one layer and move by CSS transition.** Measured with 130 chips in Chromium at a sixth of the speed of the machine it ran on:

|                                                   | Blocked when all start moving | Slowest frame while carrying ten chips | Added to the page |
| ------------------------------------------------- | ----------------------------- | -------------------------------------- | ----------------- |
| One layer, CSS transitions                        | 4 ms                          | 3 ms                                   | nothing           |
| One layer, Motion's `animate`                     | 21 to 34 ms                   | 5 ms                                   | 52 kB             |
| Motion's shared layout, chips inside their places | 53 to 62 ms                   | 27 ms                                  | 52 kB             |

A transition also starts from wherever the chip is at that moment, so an interrupted move needs no code. React itself is 67 kB, zustand (the store) 0.5 kB.

**Places are computed, not measured.** A place is a box that follows from the size of the screen and the number of people. So a chip and the outline of a chip that is awaited come from the same function and cannot lie in different spots, nothing has to be read back from the page, and layout faults are found in milliseconds for every screen size.

**Dragging has no library.** With places computed, what is left for one is telling a tap from a drag. dnd-kit (32 kB) wants an element for each target, interact.js (29 kB) is what the old client uses, use-gesture (7 kB) has had no release since March 2024, and Pragmatic drag and drop uses the browser's own dragging, which shows a copy. How a hand takes one chip, then more, has to be ours in any case. So there is one listener, and a part without React that is told where the pointer is.

**Buttons, sheets and fields come from React Aria Components.** They bring what is easy to get wrong: a press that ends when the finger slides off, the keyboard, screen readers. A button stays down while what it said is on its way (`isPending`). The button alone adds 12 kB, with popover, dialog, field and radio buttons it is 33 kB. Its `useMove` is not enough for chips: it tells how far a pointer has moved, but not where it is.

**The gallery is Storybook.** Its component and table stories run and take their pictures on a push or pull request. The Gallery workflow also builds nine whole-table comparisons from two actual revisions, using the earlier version's synthetic table states and the same screen sizes for both. Download the before-and-after artifact from the run summary, unzip it and open `index.html`. Component-only stories still have their gallery measurements and pictures; they are not part of the paired table comparison yet. Run the same comparison locally with `npm run gallery:compare -- BEFORE AFTER DIRECTORY`, using Git refs for revisions that have the React table.

**Landing is part of the state.** A thing on its way is marked as such until it lands. Numbers count what has landed, a card shows its face only then, no name is lit before then, and the sound comes from the same mark.

## How tests and expectations meet

A test carries the name of its line in `docs/EXPECTATIONS.md`. Playwright is left for what needs a real browser: fonts that must fit their boxes, real touch, two people at one table.

## Order

1. One table on phone and laptop, playing real hands against bots in the page: `things`, `pace`, `layout`, `draw`, `state`, `touch`, `table`.
2. Side by side, once that stands: `signs` and `words`, `sound`, `layout`, `room`, the socket, the gallery, peeling cards, the keyboard.
3. The old client goes when every line of `docs/EXPECTATIONS.md` that it keeps is kept here.
