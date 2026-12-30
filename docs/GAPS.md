# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page names observed breaks in the live app and the status of candidate corrections. Issues use the same names from the expectations.

## Read off the code

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`giveBack` in `src/room.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with four reds and twenty whites shows four reds and ten whites coming back. The two swaps sent return three reds and twenty whites. Breaks `exchange.both-halves-before` and `exchange.from-real-chips`. The current client sends separate swaps. Quoted exchange and its recovery are separate server and client work; this branch still sends the earlier swaps.

## How the table lies on the screen

`test/app/lies-clear.test.ts` holds every resting moment of evenings with two, three and four people against a phone and a laptop, also with somebody away and somebody newly come. Open:

- **The model still has two places for your bet.** `MODEL.md` names the cloth and the bet spot. On the table, chips you lay out stand on top of your bet, so saying the bet moves nothing.
- **"Away" can take the place of what somebody did.** With no room beside a long name it stands where their bet would, and there it stands instead of "Called" or a number. The chips still say it.
- **"Away" can be missing at the end of a hand.** It is, if the person won, and their name and what their cards make leave no room beside them.
- **A long name is cut with "…".** At least four letters of it stay.
- **Things on their way aren't tested.** What lies over what is only checked at rest, not in a flight or while something is carried.
- **The words for a refused move aren't in the test.** They could lie on something in your own place.
- **Little air between the others' rows on a phone.** About eight pixels lie between one person's cards and the next.
- **On a laptop the heap's number stands very close under a big heap.** Your own bet's number comes right after it.

## What moves on the table

- **Chips nobody matched can come out of somebody else's bet.** The rules count them out of everything in the middle. If the small chips for it lie only in another person's bet, they go from there to their new owner. It happened once in 240 random evenings of `test/app/things.test.ts`, which follows 60.

## Not looked at

Nobody has compared these lines with the table as it is now:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
