# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page holds only breaks that were read off the code on `master` and that no issue covers. A fault with an issue is tracked there, under the same name. When a break here gets an issue, it leaves this page.

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with five reds and twenty whites shows four reds and ten whites coming back. If another seat takes a red before the exchange, the two requests return three reds and twenty whites. Breaks `exchange.both-halves-before`, `exchange.both-halves-move`, and `exchange.from-real-chips`. The server now accepts one exact quoted exchange and binds its receipt to the original player and their accepted exchange count (`lost.said-once`). The page still sends individual swaps, including after a reload during this server-only phase. A lost half can still leave a partial exchange. The server cannot infer the rest of the offer. This risk stays until the updated page is served and the old page reloads. Live verification remains open.

3. **An exchange with the loose heap can change a paid bet.** A red exchanged for ten whites can leave the loose heap looking the same while another player's paid bet loses a red and gains ten whites. Breaks `exchange.bet-spot-only-as-last-resort` and `exchange.from-real-chips`. The local correction preserves each actual paid mix before exchanging with the loose heap. Both the old swap and new quote left every paid spot intact in the two reproduced games, including after a reload. Live verification remains open.

4. **A stack count can still show what was left behind after the chips have returned.** The chip flights finish on the animation clock, but the number waits on a separate timer. Breaks `number.counts-its-place`. The same counter code serves other players and the heap. The candidate updates the count when each animation finishes. The delayed-timer test passes with flights and reduced motion in both laptop browsers. Released through #85 after the hosted checks passed; no family-room test was performed.

5. **A drag can reveal chips that are still on their way to another person.** When the outline of an exchange is drawn anew, the arriving chips can appear in the stacks as well as in the air. With reduced motion, the new drawing can end their fade before they arrive. Breaks `chip.one-place`, `chip.moves-from-where-it-is` and `number.counts-its-place`. The candidate keeps each animation on its chip through preview and table redraws. The three-client test covers both motion modes, partial arrivals, interruption, and release. Released through #85 after the hosted checks passed; no family-room test was performed.

6. **A player can be unable to make a legal raise when change is still available.** When a paid allocation is incomplete, its unassigned chips are not all loose. The server checks the last-resort change rule if the loose heap cannot supply the exchange. A new quote cannot take those chips as ordinary heap change. Breaks `owe.short-of-a-colour` and `exchange.bet-spot-only-as-last-resort`. The local correction is checked against the 20,000-hand sequence that exposed the failure. Live verification remains open.

7. **Chips left in another stack move when you pay with chips from this one.** The old browser counted out every colour anew after a payment. The candidate keeps your own observed stack places when the table accepts the chosen chips. It also keeps the return places for one accepted exchange. Other seats and a page that comes back still lack the saved stack places. The temporary arrangement ends when the browser loses track of a change or comes back to the room. Chips held from an uncertain stack go back, without a new payment. Breaks `drag.is-the-thing` and `chip.moves-from-where-it-is`. Live verification remains open.

8. **Two cards can disappear while their owner turns them face down.** If another person chooses at the same time, the new drawing removes the visible side while the other side is still hidden. Breaks `pick.show-moves-nothing` and `card.turns-once`. The candidate keeps the visible side until the turn reaches its halfway point. The three-seat test follows the cards through the other person's actual choice in both laptop browsers. Live verification remains open.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
