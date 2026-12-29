# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page records observed breaks in the live app, changes checked locally or released, and remaining problems in the preview. Each entry states its verification status. Issues use the same names from the expectations.

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with five reds and twenty whites shows four reds and ten whites coming back. If another seat takes a red before the exchange, the two requests return three reds and twenty whites. Breaks `exchange.both-halves-before`, `exchange.both-halves-move` and `exchange.from-real-chips`. Both candidate clients send one request for the shown mix. The candidate server advances the original player's exchange count for accepted individual swaps as well, so a held quote becomes stale after that player makes another exchange. Old servers preserve the count but cannot advance it for individual swaps. Already-open old pages still send separate swaps and can lose an unsent half until they reload. A quote cannot use chips in an incomplete paid allocation as if they were loose. When an exact payment is missing, the candidate offers one safe exchange at a time. Whether a call is legally possible without such a quote remains open. Live verification remains open.

3. **Somebody can miss another person’s lifted chips or cards.** The old screen drew one player’s unsaid chips at a time and only on that player’s turn. An old player could keep looking at their cards after the new receivers had put the edges down. Breaks `unsaid.others-see-lifted` and `peek.others-see-looking`. The candidate checks both kinds of screen at four seats with simultaneous grips. Live verification remains open.

4. **A stack count can still show what was left behind after the chips have returned.** The chip flights finish on the animation clock, but the number waits on a separate timer. Breaks `number.counts-its-place`. The same counter code serves other players and the heap. The candidate updates the count when each animation finishes. The delayed-timer test passes with flights and reduced motion in both laptop browsers. Released through #85 after the hosted checks passed; no family-room test was performed.

5. **A drag can reveal chips that are still on their way to another person.** When the outline of an exchange is drawn anew, the arriving chips can appear in the stacks as well as in the air. With reduced motion, the new drawing can end their fade before they arrive. Breaks `chip.one-place`, `chip.moves-from-where-it-is` and `number.counts-its-place`. The candidate keeps each animation on its chip through preview and table redraws. The three-client test covers both motion modes, partial arrivals, interruption, and release. Released through #85 after the hosted checks passed; no family-room test was performed.

6. **An exchange with the loose heap can change a paid bet.** A red exchanged for ten whites can leave the loose heap looking the same while another player's paid bet loses a red and gains ten whites. Breaks `exchange.bet-spot-only-as-last-resort` and `exchange.from-real-chips`. The local correction preserves each actual paid mix before exchanging with the loose heap. Both the old swap and new quote left every paid spot intact in the two reproduced games, including after a reload. Live verification remains open.

7. **A player can be unable to make a legal raise when change is still available.** When a paid allocation is incomplete, its unassigned chips are not all loose. The server checks the last-resort change rule if the loose heap cannot supply the exchange. A new quote cannot take those chips as ordinary heap change. Breaks `owe.short-of-a-colour` and `exchange.bet-spot-only-as-last-resort`. The local correction is checked against the 20,000-hand sequence that exposed the failure. Live verification remains open. In the captured hand 3970, safe last-resort quotes restore a complete paid allocation, but the next exact call or raise can lose paid bet spots because their recorded mixes are still the old ones. The chips still add up. Preserving the actual paid mixes across those quotes and the next wager remains open.

8. **Collecting a won heap can erase who won the finished hand.** Both screens remove the "Won" word with the heap, even though another person may now hold the deck. Breaks `back.still-table-tells` and `end.won-heap-can-be-stacked`. The candidate keeps the result at the winner's place after collection. A four-seat room with two separate pot winners was checked on both built screens, including while both winners were away and another person had the deck. Live verification remains open.

9. **The deck can extend past the right edge of a laptop table.** The candidate moves that seat's deck within the cloth and above its count, at the same size. Its settled position and the next dealer's actual deal were checked in a room whose winners left. The next action now waits for the deck's existing movement to finish. In the actual check a press while the deck was moving had no effect. The deck can still cross a word during the transfer. Breaks `deck.lies-with-dealer`, `word.never-overlaps` and `sign.lit-only-waited-for`. Live verification remains open.

## React preview

- `exchange.from-real-chips` and `exchange.not-possible-goes-back`: React offered ordinary heap change from an incomplete paid allocation. The local correction uses the same completeness check as the server, so the returning chips, landing outline and release agree. The other holders remain available.

- `drag.is-the-thing` and `exchange.both-halves-move`: if a reconnect misses the accepted exchange view entirely and receives a newer view after another move, the table can recover the holdings but lose the carried chip’s path. The request counts once. Its original chip may appear back in the owner’s stack. A received exchange view keeps the carried chip through skipped playback.
- `sound.on-landing`, `sound.not-afterwards`: the React candidate uses the recorded table sounds on physical contacts and suppresses refused, interrupted and reconstructed moves. An optimistic drop that has already landed before the table confirms it stays silent locally. An accepted quoted exchange sounds when both halves land. A local combined check confirmed that a change in stack capability cancels queued contacts and recovers the actual chip counts silently. Live verification remains open.

- `free.chips-to-case`: the React table shows the exchanges before the chips return to the case when the remaining paid bets and won heaps keep their chips. If the server changes a paid bet or an uncollected won heap when freeing a place, that sequence still needs work.
- `title.case-can-be-touched`: the candidate fixes the title case's missing drag. The built preview was checked with a phone-sized finger gesture and a laptop mouse. Live verification remains open.
- `word.never-overlaps`, `stack.none-covered`, `deck.lies-with-dealer`: the four-seat phone candidate gives the four starting stocks room in two rows and separates the deck from the hidden cards. The right edge of the largest won heap still lies under the deck. Richer rooms with freed and replaced places and larger paid bets need further checks. Live verification remains open.
- `stack.none-covered`, `chip.own-only` and `word.never-overlaps`: after a four-person hand won with three uncalled whites, starting the next practice hand leaves 302 chips, including 22 whites. The two rear whites can lie under the owner's cards so that touching the visible top reaches a card. The candidate keeps both rows of stocks clear, puts paid chips in their own shallow pile, and gives the active line a separate place. The built practice table and an actual four-seat room checked the same rear chip returning to its original place, including the next hand, and paid amounts of 20, 100 and 388. Live verification remains open.
- `table.phone-right-edge`: the candidate brings the complete opponent card rows to the existing local deck and button margin. The legacy buttons share the inset of the cloth and strip. Live verification remains open.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
