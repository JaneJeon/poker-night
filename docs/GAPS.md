# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page names observed breaks in the live app and the status of candidate corrections. Issues use the same names from the expectations.

## Browser tab

An action such as “Pick two” used to replace the game’s name in the tab. Both clients now keep the name and mark the chip icon when they ask you to act. A player who can deal may still miss that cue after a bot wins or when the dealer is away. These cases remain open under `tab.names-the-game` (#27, #123).

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with four reds and twenty whites shows four reds and ten whites coming back. The two swaps sent return three reds and twenty whites. Breaks `exchange.both-halves-before` and `exchange.from-real-chips`. The current client sends separate swaps. Quoted exchange and its recovery are separate server and client work; this branch still sends the earlier swaps.

   In a multiplayer room, an ordinary heap swap can also change another person's paid chips when the incoming mix makes an older recorded bet fit again. The candidate records the visible paid mixes before a room swap that can be funded entirely by the loose heap. The wider paid-bet issue is #9.

3. **A stack count can still show what was left behind after the chips have returned.** The chip flights finish on the animation clock, but the number waits on a separate timer. Breaks `number.counts-its-place`. The same counter code serves other players and the heap. The candidate updates the count when each animation finishes. The delayed-timer test passed with flights and reduced motion in both laptop browsers. Released through #85 after the hosted checks passed; no family-room test was performed.

4. **A drag can reveal chips that are still on their way to another person.** When the outline of an exchange is drawn anew, the arriving chips can appear in the stacks as well as in the air. With reduced motion, the new drawing can end their fade before they arrive. Breaks `chip.one-place`, `chip.moves-from-where-it-is` and `number.counts-its-place`. The candidate keeps each animation on its chip through preview and table redraws. The three-client test covered both motion modes, partial arrivals, interruption and release. Released through #85 after the hosted checks passed; no family-room test was performed.

5. **Chips left in another stack move when you pay with chips from this one.** The old browser counted out every colour anew after a payment. The released browser keeps your own observed stack places when the table accepts the chosen chips. It also keeps the return places for one accepted exchange. The server still records denomination totals, and other seats and a page that comes back reconstruct their stacks from those totals. The temporary arrangement ends when the browser loses track of a change or comes back to the room. Chips held from an uncertain stack go back, without a new payment. Breaks `drag.is-the-thing` and `chip.moves-from-where-it-is`. Released through #89 after hosted checks passed and deployed. Family-room verification remains open. A follow-up candidate also clears another player’s lifted-chip preview when an observed change touches its colour, keeps it through changes to other colours, and rejects holds that are impossible in the current view (`unsaid.untouched-by-others`). The source-free protocol still cannot distinguish a delayed feasible hold from a fresh one.

6. **Two cards can disappear while their owner turns them face down.** If another person chooses at the same time, the new drawing removes the visible side while the other side is still hidden. Breaks `pick.show-moves-nothing` and `card.turns-once`. The released browser keeps the visible side until the turn reaches its halfway point. The three-seat test followed the cards through the other person's actual choice in both laptop browsers. Released through #89 after hosted checks passed and deployed. Family-room verification remains open.

7. **Long names can leave too little room for another word.** Generated last-round stills show a Korean "Go on without" button extending past the right edge on a phone, and "Away" lying on a card on a laptop. Breaks `word.never-overlaps`. The candidate gives the Skip button room across the bar and keeps the across-seat label clear of the cards. Both faults passed the same generated views in English and Korean on the standalone recovery branch, and their exact exceptions have been removed. Live verification remains open.

8. **A player who folded while choosing can see a blank place.** `src/client.ts` hides the folded label before the first betting round. A generated still shows the player with no chips, no cards and a Deal button while the dealer is away. Breaks `fold.cards-stay-folded` and `back.still-table-tells`. The standalone recovery candidate showed the squared face-down pile and Folded until the next deal, independently of the dealer's permission to deal. The same generated viewer passed on phone and laptop in both languages. Integrated browser and live verification remain open.

9. **Collecting a won heap can erase who won the finished hand.** Both screens remove the "Won" word with the heap, even though another person may now hold the deck. Breaks `back.still-table-tells` and `end.won-heap-can-be-stacked`. The standalone legacy candidate kept the result at the winner's place after collection, with a four-seat test of two separate pot winners. Integrated browser and live verification remain open.

10. **A chip returned from the cloth can float above its own stack.** After three whites are laid out from a full stack, taking one back places it at the old top, leaving two empty levels below it. Breaks `chip.moves-from-where-it-is` and `stack.keeps-its-spot`. The local React candidate returns it to the first free level in its source stack. The regression checks that returning each chip leaves the other stack and every other chip in place. Live verification remains open.

11. **Keyboard focus can hide the press on Call.** In a room, tabbing to Call draws a second edge inside the button. The focus style also replaces the shade that shows a press while the table answers. Breaks `press.down-at-once-and-until-done`. The candidate keeps focus outside the button and the shade on its face. The selected language also needs a visible ring. Its text matches the background around it, so the ring uses the colour of the switch’s border.

## How the React table lies on the screen

`test/app/lies-clear.test.ts` holds every resting moment of six evenings with four people against a phone and two laptop screen sizes. Open:

- **The React migration scattered the laptop table.** The candidate restores the grouped seats, counts beside stacks, wider card rows, and positions that follow the screen height. Legacy and React stills of the same hand cover 1470×800 and 1490×1040. Browser glyph rounding no longer cuts short names and betting words. Checked stands by the name, Folded by the squared cards, and the across seat’s hand rank below its cards. Live verification remains open. Breaks `others.as-big-as-the-room-allows`.
- **The first-bettor label can stay after betting is over for the hand.** Issue #32 was fixed in the legacy client in #44. React now has the same check in the candidate, covered by a test of `first.label-by-name` for equal and unequal all-in stacks. Browser and live verification remain open.
- **The React table's unsaid and paid chips shared a place.** The single-player table now gives the cloth its own fixed ground and count. The same chips travel to the bet spot when said. A Call outline stands on the paid spot and shows the actual chips that would arrive. Its count stands just above the outline. Checked on phone and laptop WebKit with two already paid, eleven laid out, a return, an ordinary Call and a drag that says a raise. Other players' browser previews in rooms remain to be checked when this table moves to multiplayer.
- **Two and three people haven't been checked.** Their rows on a phone have a layout of their own that no picture and no test covers.
- **"Away" beside a long name isn't tested.** A label with no room beside the name goes under it, where the top of a fifth stack can be.
- **A long name is cut with "…".** At least four letters of it stay.
- **Things on their way aren't tested.** What lies over what is only checked at rest, not in a flight or while something is carried.
- **The words for a refused move aren't in the test.** They could lie on something in your own place.
- **Little air between the others' rows on a phone.** About eight pixels lie between one person's cards and the next.
- **The phone heap count sits below the cards of the person above it, away from the heap itself.** In the built #178 candidate, the four-white heap in round 2 is separated from its count by 56 pixels horizontally; after gathering the bets the value correctly increases to 56 but the count stays at the right edge. Centering the number above the heap also hides it behind the chips at 375×553 when 400 lies there. The candidate keeps a fixed place for the heap, with room for its count beside the actual landed chips. The built Chromium phone checks cover 4 with 52 still paid at the seats, the gathering to 56, a compact phone with 400 and 1,000, and the whole 1,200 before award. The actual held chip can still exchange or wager at this place. Breaks `word.stands-by-its-thing` (#202). Hosted checks and live verification remain open.
- **On a laptop the heap's number stands very close under a big heap.** Your own bet's number comes right after it.

## What moves on the React table

- **Chips nobody matched can come out of somebody else's bet.** The rules count them out of everything in the middle. If the small chips for it lie only in another person's bet, they go from there to their new owner. It happened once in 240 random evenings of `test/app/things.test.ts`, which follows 60.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
