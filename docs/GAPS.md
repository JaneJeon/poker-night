# Where the app and the plan break the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks. Worst first: how badly a person would be misled, or stopped.

- **App** means today's app, judged from the phone stills of 29 December (440 by 728, English). P and a number is the moment in `test/moments.ts`. Only stills were looked at, so nothing here is about movement.
- **Plan** means the rebuild in progress on the branch `things`: every chip and card one object in one place, taking chips with a finger, picking two by dragging or tapping, bets on a fixed spot, a won heap, rooms.
- A break stays listed until someone has looked at a new still, or a test carrying the name passes.

**Do first: 1 to 6.**

Not checked in any still: whether a dragged chip or card is the thing itself the whole way, or a copy while the real one waits and then jumps (`drag.is-the-thing`, `drag.never-a-signal`). It needs two frames in the middle of a drag: the place it left, and the hand.

---

## 1. One person has every chip and the evening stops (app)

- **Breaks:** `out.one-has-everything`, `end.something-to-do`, `word.never-overlaps`, `out.name-not-grey`
- **Where:** P19.
- **Gets:** a sentence saying who has every chip, and no button. The winner's 1200 has melted into one smear of chips, "Won 120" is cut off by the cards, the others' names are grey, and the outline at their places is one white chip.
- **Should be:** the won heap beside the winner's stacks, the outline of a stack at each empty place, and nothing else. Carrying chips onto an outline is what there is to do.

## 2. The heap's number counts chips that are not in the heap (app)

- **Breaks:** `number.counts-its-place`, `chip.one-place`, `end.pile-goes-whole`
- **Where:** P8 (16 beside four whites), P13 (318 beside a heap of whites and one red), P18 (1200 beside a heap of whites while every chip stands in the rows as "All in 295").
- **Gets:** a number that adds in the bets standing elsewhere, and a heap drawn from stock chips, not from the chips that went in.
- **Should be:** the number counts the heap. Each bet has its own word and number. The heap is made of the very chips.

## 3. The engine has one pile, the plan has a heap and bet spots (plan)

- **Breaks:** `exchange.never-with-bet-spot`, `bet.spot-holds-what-was-bet`, `exchange.from-real-chips`
- **Where:** `src/engine.ts`: `hand.pot` holds this round's bets too, and `seat.put` is only an amount. An exchange "with the pile", and change for a chip that is too big, can be paid out of chips the screen shows on someone's bet spot. P17 offers ten whites from a pile that shows four.
- **Should be:** an exchange with the pile reaches only the heap: the pot less what stands on bet spots. If the heap cannot make it, the exchange is with a person.

## 4. The pile means "bet" on your turn and "exchange" otherwise (decided, with a risk)

- **Names:** `pile.on-turn-is-a-bet`, `pile.off-turn-is-an-exchange`, `pile.outline-says-which`
- **Decided on 29 December:** on your turn chips put on the pile are a bet. So the same gesture means two things, by whose turn it is.
- **What keeps it honest:** while the chips are over the heap, the place shows which it will be. On your turn there is no way to exchange with the heap by carrying; the main button and other people's stacks remain.

## 5. What somebody won melts into their stacks (app). The plan's heap locks it away (plan)

- **Breaks:** `end.won-stays-a-heap`, `stack.none-covered`, `stack.ten-at-most`, `end.won-heap-can-be-stacked`
- **Where:** P14 (605), P15 ("Won 4" beside 303), P24 (630). The winner's stacks become an overlapping smear and "Won" labels nothing.
- **Plan:** a heap that stays until the next deal is right, but the winner may need those chips before the deal, to lend. Touching the heap has to stack it.

## 6. While you pick two, your cards lie over your chips, and the spots are not where the cards will lie (app, plan)

- **Breaks:** `stack.none-covered`, `finger.top-thing-gets-touch`, `pick.two-outlines`, `pick.show-moves-nothing`, `pick.others-hold-still`
- **Where:** P3. The four cards cover your stacks and half their number. The two outlines stand in the middle, and the open row is at the left, so "Show these two" has to move the cards.
- **Plan:** says nothing about where the spots are.
- **Should be:** the spots are the first two places of the open row. The hand of four lies over nothing that can be taken.

## 7. Folded leaves nothing behind (app). The plan has no place for folded cards (plan)

- **Breaks:** `fold.cards-stay-folded`, `end.folded-stays`, `back.still-table-tells`
- **Where:** P13 ("Folded" by a name with no cards). P14 and P15: the word is gone as well, so those people look as if never dealt in.

## 8. Things and words cut off or lying over each other (app)

- **Breaks:** `thing.all-on-screen`, `word.never-overlaps`
- **Where:** P14, P19, P24: lifted cards of the top row are cut off by the screen, and lifted cards of one row lie over the row above. P17, P22: "Exchange with the pile" runs out of its button on both sides. P24: long names are cut to a few letters and dots.

## 9. Sentences that explain the app (app)

- **Breaks:** `word.no-explaining`, `owe.no-hint`, `wait.no-sentence`
- **Where:** "Take chips to raise" (P8, P13), "Take chips to bet" (P25), the sentence about who has every chip (P19).

## 10. Out of chips is told by grey and by words (app)

- **Breaks:** `out.outline-of-a-stack`, `out.name-not-grey`, `sign.shade-only-at-end`
- **Where:** P20: a grey name and "Out of chips", no outline. P19: the outline is a single white chip.

## 11. All in stands in two different places (app)

- **Breaks:** `allin.chips-on-bet-spot`, `other.bet-by-their-chips`
- **Where:** P18. The others' all-in chips stand where their stacks were, under the name. Yours stand on your bet spot.

## 12. Chips ride above the finger, so which place answers has to be decided (plan)

- **Breaks:** `chip.lands-where-it-is`, `finger.answer-is-above`
- **Risk:** if the fingertip decides, the chips sit over one place and land in another. If the chips decide, check that they can still reach your own stacks, which are the lowest things on a phone.

## 13. The pause while holding is by amount, but the outline is by colour (plan)

- **Breaks:** `finger.hold-pauses-at-owed`, `owe.outline-is-exact`
- **Where:** the plan pauses "where the amount owed is reached". With 137 owed, no one stack reaches 137. P13 draws the outline as one stack per colour of unclear height.
- **Should be:** the outline is the exact chips, and a hold pauses when that colour's part of it is full.

## 14. More stacks than fit (plan, app)

- **Breaks:** `stack.none-covered`, `stack.ten-at-most`, `thing.all-on-screen`
- **Where:** one person can hold 16 black, 32 red and 80 white: 14 stacks of ten. A phone row fits about five. P14 already overlaps at 605.
- **Needs a still before building.** A second row behind the first is the model's answer; overlap is not.

## 15. Where chips go when they leave the table (plan)

- **Breaks:** `chip.only-listed-moves`, `chip.count-is-constant`, `place.no-second-helping`, `free.back-with-what-they-had`
- **Where:** the plan says a chip leaves the case only when somebody sits down. It does not say chips go back when somebody leaves or a new evening starts, nor that coming back is not sitting down.

## 16. Small things

- **A button under the finger** (plan): "Call" and then "Deal" can stand in the same spot. Breaks `button.must-have-stood`.
- **Two raps for a check** (app): on a phone two quick taps on bare cloth say "Check" for good. Keep it only if a tap that misses a stack cannot count as a rap. Decided: raps count only with a mouse (`check.two-raps`).
- **The unit sign** (app): buttons still carry a small ring after the number (P8, P25) and the table no longer does.
- **Unsaid chips of someone who dropped off** (app, not checked): do the others still see them lifted? Breaks `lost.others-see-away` if so.

---

## Open from the earlier list, not looked at again

These were found on 29 December from laptop stills and the code. Nobody has re-checked them against the new model.

- A name is lit right after its owner acts (`sign.lit-only-waited-for`).
- The door is a picture and nothing in the case can be lifted (`title.case-can-be-touched`). The case shows colours the table does not have.
- The deck is cut off at the left edge when the left place deals, and changes size (`deck.lies-with-dealer`).
- Your hidden cards are reordered when the last one comes (`card.order-kept`).
- Korean: one word for a bet and for a round; the word after an act is not the word that was pressed (`other.word-is-what-was-said`); dealing is called a turn (`deal.is-not-a-turn`); a line with a name and no particle that reads as its opposite. All Korean needs one native reader.
- Three looks of button with no stated meaning, and buttons drawn as slabs (`thing.only-theirs-look-solid`).

## Not checked, because stills cannot show it

Each needs two frames, before and after one act.

- Do the hands lie readable before the pile moves? (`end.read-before-chips`)
- Do both halves of an exchange travel from real chips? (`exchange.both-halves-move`)
- While carrying, is the sign on the place itself? (`chip.outline-where-it-can-go`)
- Does a card dragged to a spot leave the others still? (`pick.others-hold-still`)

## The room, the evening and the paper, against what is built

Judged from `src/room.ts` and `src/engine.ts` on the branch `arriving`, read on 29 December. Smallest change first.

1. **A freed person vanishes from the paper.** `leave` in the engine, which `remove` calls, deletes the player. Their result is gone from the night's rows, the sheet no longer adds up, and sitting down again gives a fresh 300. Keep their line on the table (name, what they got up with, lent) and count it in the night's rows. Breaks `free.line-stays`, `paper.adds-up-to-zero`, `chips.table-equals-case`.
2. **Sitting down again is a second helping.** `sit` always gives 300. With a kept line of that name it gives back what they got up with. Breaks `free.back-with-what-they-had`, `place.no-second-helping`.
3. **A close hands 300 to everyone seated**, also to people who have not been there for a week, and their places stay taken. `endNight` needs to know who is here: 300 and a new line for them, the others freed. Breaks `evening.close-seats-who-is-here`.
4. **"night" can be sent at any moment between hands.** Allow it only while one person has every chip. Breaks `evening.no-other-close`, `evening.start-over-not-otherwise`.
5. **Sitting out is still a message** (`away`). Remove it. Breaks `corner.no-sit-out`.
6. **Leaving lays down your cards** when the table is waiting for you. An accidental back then costs the hand; the others can already go on without someone not here. Take the fold out of leaving. Breaks `leave.moves-nothing`.
7. **The view has no paper.** The corner needs, per line: here or not, has now or got up with, lent, up or down; and last time's rows with their day. Only the kept lines of 1 are new data. Breaks `paper.line-says`, `paper.live-in-corner`.

**Can wait**

- Putting a name right at your own place (`name.can-be-put-right`). Today a wrong name means stepping out.
- More than one past sheet.
- A test that carries `paper.adds-up-to-zero` and `chips.table-equals-case` after every act of a played evening. Cheap, and it would have caught 1 and 2.
- `stacks` on a player is always 1 once 2 is in; it can go.

**Only the person this is for can say** (each a word):

1. When someone goes to bed early at home, do their chips stay on the table, or are they counted and put away? (stay / away)
2. When a borrower wins, do they hand the chips back at the table, or is it only settled on the paper? (hand back / paper)
3. Is each evening forgotten once it is over, or is there a running score over the weeks? (forgotten / running)

Until 1 is answered the app does both: chips stay, and are put away only when the place is needed.

## The room side, against the plan for it

Not ranked against the list above. Each is a hole in the plan of 29 December for rooms, with the line that fills it.

- **Back as Leave cannot be final.** A swipe from the edge is an accident, and from a chat app "back" often just closes the view. `leave.moves-nothing`.
- **Coming back on "another device" is the usual case on a phone**, because chat apps open links in a browser of their own. `place.take-back-when-not-here`, `name.one-of-each`.
- **The title has to list your rooms**, or an accidental Leave cannot be undone. `title.lists-your-rooms`.
- **Language is needed before the corner exists.** `language.before-sitting`.
- **Alone in a new room there is nothing to do.** `room.alone-shows-send`.
- **The corner can hide your turn.** `corner.never-covers-you`.
- **"Start over" while someone not here still has chips.** `evening.start-over-not-otherwise`.
- **Today's app** still has "Finish for everyone" and leaving that takes your chips at once (`RULES.md` says so too). `corner.no-finish-for-all`, `leave.moves-nothing`. `RULES.md` now says the new way; the engine does not yet.
