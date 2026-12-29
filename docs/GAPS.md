# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page holds only breaks that were read off the code on `master` and that no issue covers. A fault with an issue is tracked there, under the same name. When a break here gets an issue, it leaves this page.

## Read off the code

1. **A room is reset, not sealed.** `endNight` in `src/engine.ts` writes the night's rows and hands 300 to everyone seated in the same room, so nothing is ever final and the link never shows how it ended. Breaks `room.sealed-stays-as-it-ended`, `room.sealed-leads-to-one-next-room`, `seal.counts-and-settles`.
2. **The room can be ended at any moment between hands.** `src/room.ts` accepts `night` from anyone, and the menu offers "Finish for everyone". Breaks `seal.no-other-way`, `seal.start-over-not-otherwise`, `corner.no-finish-for-all`.
3. **Sitting out is offered.** The menu has "Sit out for a bit" and `src/room.ts` accepts `away`. Breaks `corner.no-sit-out`.
4. **The paper has no lines.** The view carries last night's rows and nothing for the open room: not who lent what, not what a freed person got up with, not who is up or down now. Breaks `paper.line-says`, `paper.live-in-corner`.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
