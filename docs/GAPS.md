# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page holds only breaks that were read off the code on `master` and that no issue covers. A fault with an issue is tracked there, under the same name. When a break here gets an issue, it leaves this page.

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with five reds and twenty whites shows four reds and ten whites coming back. If another seat takes a red before the exchange, the two requests return three reds and twenty whites. Breaks `exchange.both-halves-before`, `exchange.both-halves-move`, and `exchange.from-real-chips`. The server now accepts one exact quoted exchange and binds its receipt to the original player and their accepted exchange count (`lost.said-once`). The page still sends individual swaps, including after a reload during this server-only phase. A lost half can still leave a partial exchange. The server cannot infer the rest of the offer. This risk stays until the updated page is served and the old page reloads. Live verification remains open.

3. **An exchange with the loose heap can change a paid bet.** A red exchanged for ten whites can leave the loose heap looking the same while another player's paid bet loses a red and gains ten whites. Breaks `exchange.bet-spot-only-as-last-resort` and `exchange.from-real-chips`. The local correction preserves each actual paid mix before exchanging with the loose heap. Both the old swap and new quote left every paid spot intact in the two reproduced games, including after a reload. Live verification remains open.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
