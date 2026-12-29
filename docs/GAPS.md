# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page holds only breaks that were read off the code on `master` and that no issue covers. A fault with an issue is tracked there, under the same name. When a break here gets an issue, it leaves this page.

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with five reds and twenty whites shows four reds and ten whites coming back. If another seat takes a red before the exchange, the two requests return three reds and twenty whites. Breaks `exchange.both-halves-before`, `exchange.both-halves-move`, and `exchange.from-real-chips`. An exchange must deliver the chips shown together, or the carried chips go home. The React adapter sends one request for the shown mix and waits for the table to accept it. Live verification remains open.

## React preview

- `drag.is-the-thing` and `exchange.both-halves-move`: if a reconnect misses the accepted exchange view entirely and receives a newer view after another move, the table can recover the holdings but lose the carried chip’s path. The request counts once. Its original chip may appear back in the owner’s stack. A received exchange view keeps the carried chip through skipped playback.

- `title.case-can-be-touched`: the title shows the original case illustration, which cannot yet be picked up or dragged.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
