# Where the app breaks the model

The model is `MODEL.md`. Each break names the line of `docs/EXPECTATIONS.md` it breaks.

This page names observed breaks in the live app and the status of candidate corrections. Issues use the same names from the expectations.


## Following a chip across the pile

Entering the pile could move a carried chip to the far side of the count. Moving back could send the chip across the table again. Breaks `drag.is-the-thing`. The count must leave room for the hand. The hand cannot move to make room for the count.

## Reading your hand at the end

The name of your hand appeared below the cards on an upright phone. High stacks could cover the end of the name. Breaks `end.hand-is-named`. The phone now sets aside space above your cards, clear of the winnings.

## When a player has no chips

An outline at an empty stack suggested chips could go there during a hand. Breaks `sign.outline-only-awaited`. The count now says 0. The lending outline waits for a legal handful and shows those chips.

## Preparing or paying a bet

In practice two identical outlines beside the heap could mean different things. A player who wanted to set a chip aside could pay it instead. Breaks `cloth.apart-from-bet-spot` and `chip.outline-where-it-can-go`. Carrying now shows one intended landing at a time for those two acts. The middle accepts chips near the pile. The stacks already bet, words and outstanding call remain at their owners’ places.

## Hearing chips and checks together

A check stood out sharply next to chips and cards. In a WebKit rendering of twenty variations, the strongest tenth of a second of a check was typically 10 dB above a chip landing on a stack. Picking up a chip was another 10 dB below that landing. The two tables now use the same quieter knocks and a clearer pickup. Breaks `sound.balance`.

## Seeing the maximum in round one

The heap alone leaves out bets in front of players. The right button was missing, so a player had to add up the table to find the largest raise. Breaks `button.keeps-its-place`. The button now quotes the limit for the round and, after an earlier payment, the amount to add.

## Counting chips between hands

After a loss, pressing Next hand made a count of 297 drop to 288, rise to 297, then drop to 296 for the ante. Nine chips had changed spots within the same stacks. Breaks `number.counts-its-place`. The candidate keeps those chips in the count while incoming chips still wait to land.

## What a press will pay

A player who had paid three, faced twelve and picked four could see Call 9 but could not tell whether the button would supply the other five. Breaks `bet.payment-before-press`. The call and raise now show the payment from the same move the button sends. A drag still offers only what the hand carries and has laid out. In a room, Arrow Up could take several whites at once to fill a call. It now takes one per press.

## Checking in single player

A check sounds twice but the checker’s stacks and cards stay still in single player. The room moves them with the knocks. Breaks `check.things-bounce`. The candidate moves the checker’s things in single player too, with the knocks. Browser tests cover your check, a bot’s check, returning and reduced motion. Live verification remains open.

## Keeping the corner in reach

With Scores open, widening a practice table from 390 to 1440 pixels could leave the sheet 1026 pixels away from the corner. Breaks `strip.corner-is-three-lines`. The practice sheet now uses the same corner insets as its opener. A room still follows its own strip, which can move to the left.

## Turning the phone sideways

Practice laid three rows across a short screen. The stacks covered the names and ran into one another, and the buttons fell off the lower edge. Breaks `table.sideways` and `chip.off-the-table-never`. The wide layout now fits above the full button row. The room has its own sideways layout.

## Buttons at the start of a turn

An enabled button could still look disabled. Breaks `button.ready`. A button may dim while waiting for a reply. When it becomes available again it returns to full color immediately.

## Choosing a room

The title once put finished games beside games you could still play and cut off the list on small screens. Breaks `title.lists-your-rooms` and `title.past-results`. The title now offers the most recent open room first. Other Rooms and Past Results each open their own list. A saved practice hand changes the Single Player choice to Resume Single Player. A list that only listened for Back left an invisible page after Forward or reload. The browser entry now identifies the open list.

## Opening the corner

Hand rankings and the Start over confirmation replace the scores while they are open. The candidate opens each over the unchanged score sheet and returns there on dismissal. Breaks `corner.modal`. Live verification remains open.

On a 402 × 681 phone the three lines start 2 pixels below the edge. Close appears 12 pixels lower. The last score heading touches the cross, the scores run together, and the language switch shares a line with the order of hands. On a laptop neither the lines nor a row responds to the pointer before a press. Breaks `strip.corner-is-three-lines`, `corner.what-it-holds` and `paper.line-says`. See #152 and #206. The candidate gives the lines and cross the same 44-pixel target on both tables and keeps Enter and Space on the focused control. Each score now has a ruled row, with notes under the name and both amounts aligned. The language switch has its own row and starting practice over asks before clearing the saved game.

On a sideways phone (745 × 393), the room had only 86 pixels above your place. The paper shrank to zero and the remaining menu rows covered your hand. Breaks `corner.never-covers-you`. Use the space above the opponents in portrait and over their column in landscape. In a 745 × 393 practice game the paper looked complete while hiding every action below it. On a 568 × 320 room screen the Korean headings left only 52 pixels for the names. The candidate places the practice controls beside the scores on short screens and lets column headings wrap on a narrow sheet.

The room's fan of four cards could also extend outside the player's column on a sideways phone. The sheet missed the column but covered a card. The fan and the two spots now use the space in that column. `corner.never-covers-you` checks the visible cards as well as their container. Compare the same sheet with zero scores, after a hand and with loans in the [gallery](GALLERY.md).

## Leaving single player

- **Leave can reopen a sealed room instead of the title.** A stale title flag, an old history entry with that flag, or a corner entry without an uncovered solo page behind it can lead back to a previous result. Reproduced with real browser navigation in Chromium, WebKit and Firefox. Breaks `leave.goes-to-title`. The candidate verifies the title entry’s browser identity before using Back and passes only same-document corner entries. If an old entry cannot be verified, Leave opens the title directly. Without history-entry inspection, an ordinary Close can still close a corner opened here, but Leave never traverses a restored covered entry whose predecessor cannot be verified. The existing practice game stays saved. Normal Back and Forward, direct links and seat return passed in synthetic browser tests. Live verification remains open.

- **Leave closes the corner without leaving the table.** The corner has a history step of its own. A first press on Leave goes back to the uncovered table, and reload or Forward can restore a corner history step without showing the corner. Breaks `leave.goes-to-title` and `corner.follows-history`. The single-player candidate follows the actual history entry and leaves the game intact. Duplicate corner entries already created by older builds may still require another browser Back press. Close and single-player Leave pass those entries in one press. See #108.

- **A room can restore an open corner history entry with the corner closed.** The candidate follows the same corner history as single player, including an open hand rankings dialog. Breaks `corner.follows-history`. Live verification remains open. The direct invitation door has a separate Back issue, #190.

## What a carried chip can say

- **A moved drop target can change what you say.** On a phone, when a third person sits down during a hand, the heap can move under chips you were laying out. A one-pixel movement bets them. If the newcomer takes another person’s place on screen, letting go can exchange with the old person, while one pixel of movement exchanges with the newcomer. An exchange over the heap can also turn into a bet while you hold it there. A newer room view can arrive while the old exchange is still shown, so releasing it can return a different mix. Releasing while disconnected can leave a new request to be sent on reconnection. Breaks `chip.keeps-entered-offer` and `pile.keeps-the-offer`. The room client released through #217 preserves an exact entered offer while it remains valid and withdraws it when the place or act changes. A withdrawn offer needs a new entry. Release checks the latest known view and does not send a new act while disconnected. The React single-player table released through #219 withdraws the held offer when the viewport changes under the hand, including when there was no offer at all. The practice table checks the quoted return against the actual chips before applying the whole exchange. Both withdrawal and exact exchange passed synthetic deployed checks.

- **An unsaid bet is lost when you drop it nowhere.** In single player, taking all the chips off your cloth and letting go where they cannot land returns them to your stacks, and the same happens when the pointer is cancelled. Breaks `chip.back-if-nowhere` and `cloth.carried-as-one`. Released through #219 in single player. The React table puts them back on the cloth while the same turn is valid. Putting them on your own stacks still brings them home. When that turn ends, any chips held from the cloth go home. The return after a refused request from the table still needs work.

- **Taking a chip just after resizing can take a card instead.** The resting things were still moving to their new screen positions while the hand already used the new positions. Breaks `drag.is-the-thing`. Released through #219. The React table redraws resting things together when the layout itself changes, leaving actual chip and card movements to their own trips.

## Coming back to a hand already in progress

If the room had reached the second round while you still saw the opening four cards, the client could replay movements from a hand you had already missed. Breaks `back.no-replay`. A large gap in the same hand now drops stale movements just as it does during the previous award.

## Seeing who is here

The room could receive a departure, then wait for the entire award and deck pass before showing Away. It also dimmed the name and chips. Breaks `leave.others-see-away`. The name and paper now use the latest presence for that person. Their cards and chips still follow the hand you are seeing. A shown hand keeps its name while Away or the choice to free the place appears next to the player. Free still needs a current view.

## Returning to a place

- **Taking back an existing place replays its chips arriving.** A reload already shows the chips at rest, but the door treated taking back a place just like sitting at a new place. Breaks `place.take-back-when-not-here`. The candidate remembers which places were already occupied at the door.

- **An obsolete Free or Not me request can remove a place.** Issue #132. The candidate pins the request to the observed room revision and actor, and checks the target absence again at the save. Tests cover refused and accepted retries, reclaimed seats and reconnect races. Breaks `free.current-place`.

- **Not me can erase an existing person’s line.** A claimed unused place or a player back at 300 after previous hands looks like a new name to the old room. The candidate cancels a newly entered name whose chips have never moved and releases the device from other places while their chips stay put. Breaks `place.not-me-keeps-the-person` and `paper.one-line-each`.

- **The final player saying Not me can seal the room at once.** Removing the link between a device and its place also loses its latest time here. An hour after the last deal, that can end a room before its players have been gone for an hour. Breaks `seal.after-one-hour-empty`. The candidate preserves the latest accepted act of a seated person, so a person at the door can return before the hour passes.

## The room strip

- **An invitation leaves the strip when you are alone or when a hand is in progress.** The lone player sees a large invitation on the cloth, and during play the invitation is hidden inside the corner even when a place is free. Breaks `room.alone-shows-send` and `strip.holds-what-is-about-the-table`. The candidate offers the room's link beside the corner while a place is free, including during a hand. The corner still offers it when all places are occupied. A person returning to a freed place can need the link even when the case cannot offer a new 300.

## Starting the next hand in single player

- **After a bot wins, the bot is lit even though you start the next hand.** The winning bot holds the deck and has a lit name while you have the "Next hand" button. The tab does not show the awaited action. Breaks `solo.you-start-next-hand`, `end.something-to-do` and `tab.names-the-game`. The candidate lights your name and marks the next hand in the tab. The deck stays with the winner. Checked English endings on laptop and phone-sized screens, and returning to a bot’s win in English and Korean. Live verification remains open.

## Browser tab

An action such as “Pick two” used to replace the game’s name in the tab. Both clients now keep the name and mark the chip icon when they ask you to act. A player who can deal may still miss that cue when the dealer is away in a room. That case remains open under `tab.names-the-game` (#27, #123).

## Chips for returning players

**A free place can cost more chips than the case holds.** After a late player leaves, the table can already hold all 80 whites. The old buy-in issues another 20. Breaks `place.case-reserves-returns`. The room now checks each colour and every saved amount before seating anyone. Older rooms keep their balances even when the case cannot cover them. An unpaid amount stays on the paper.

## Betting words and payments

**A raise could more than double the pile in round 1.** Breaks `bet.round1-limits`. The opening followed the pile after #224, but raises still ignored it. The same limit now applies on every turn. With three antes and an opening of three, the next person can pay six in all, including the three to call.

Issue #188 breaks `button.each-is-sayable` and `allin.chips-on-bet-spot`: the right button says All in even when the legal cap leaves chips in your stacks. The room button can also round the payment down, or select a different mix when it cannot complete a staged call. Breaks `button.says-the-cloth` and `bet.button-uses-the-chosen-chips`. Released through #217. Both clients check the remaining chips and name the exact action. A synthetic two-seat deployed test confirmed a capped Bet 298 leaving two chips and a separate All in 298 leaving none. A staged Call that needs an oversized payment with change remains unavailable if there is no separate exchange to supply the exact mix. In an older sparse table, calling 15 with two reds and taking five whites back may strip three whites from another paid bet. The paid-source recovery still belongs to #9 and #87. Taking back the selected chips lets the ordinary payment controls be seen again.

## The paper

**The paper hides current holdings and zero scores.** The shared room and practice menu shows the chips won or lost only when somebody is up or down. The candidate keeps both amounts visible, includes loans on both lines, and distinguishes chips someone took away. Longer papers scroll above the player’s place with the headings and controls visible. Breaks `paper.line-says` and `paper.live-in-corner`. See #136.

## Returning cards before the next deal

Once the loose top card became hidden, its movement could continue into the return. The deck itself stayed with the winner. Only the visible lift now moves. This keeps the deck still for `card.returns-separately`.

On a slow screen, practice could begin gathering the deck before the browser had drawn the return pile at rest. The pile and the rejoined deck now each wait for their own settled frame. Breaks `card.returns-separately`.

The old cards move straight to the deck, and the source of the next deal can be confused with them as they arrive. Breaks `card.returns-separately`. The candidate gathers the old cards into a crosswise return pile in both clients, lets it land, then joins the cards to the deck in their former order. Single player keeps every physical card identity. The room gathers the rendered backs, including the squared folded piles, before it draws the next hand. Phone and laptop browser tests cover normal and reduced motion, folded cards, and interrupted returns. In the room a screen rotation during the return retargets the existing cards to the current deck, and pending return sweeps are cancelled on interruption. Collection and joining have separate presentation checkpoints, so a slow screen still shows the settled return pile before the cards join the deck. Live verification remains open.

## Choosing a card before the deal has landed

In a room the number keys could take a card from the next hand while the dealer was still giving it out. Breaks `pick.after-landing`. Choosing by number now waits for the same free hand and settled table as a pointer.

## Physical feedback

On a wide room table a loose deck could take a press meant for the chips on the opposite side of your hand. Its larger touch area used the whole player area as its reference. Breaks `hover.possible-grip` and `deal.by-pulling`. The deck now owns that touch area at every size.

A hidden card can turn face up without changing its place. The React table scheduled sound from trips between places, so a showdown with the cards already lying in their rows was silent. Breaks `sound.card-turns` (#216). The candidate uses the presented faces to play each turned card once, from its owner’s place. The React table’s showdown and all-in reveal were silent before the correction. On both the single-player and room tables, the built tests hear six card sounds at the showdown and four at the all-in reveal, with no repeat after reload. The integrated candidate also retains the sound of a public turn if a later chip grip occurs while the recording is still decoding. A built browser test delays the actual recording and hears all six turned cards and a chip pickup. Live verification remains open.

Lifting the edge of a hidden card is silent in single player because the sound follows trips between places. A room plays a card sound at the start of a drag even if the flat edge cannot move that way, and it misses the return to the cloth. Breaks `sound.card-bends` (#200). Released through #214. Both screens connect the real bend and return to the existing card recording. Reconstructed views remain silent. In a synthetic deployed single-player table the browser produced audio on the tap and return. Public card-turn sound remains #216.

A browser trace caught the recording and the speaker ready 100 ms after the first visible frame. The next frame check arrived 658 ms after the first, too late for the tap. Breaks `sound.first-contact`. A ready speaker or recording now wakes the waiting sounds. Each delayed contact keeps its own landing time, and several events from one touch belong to one attempt. Looking away or replacing a contact still stops the old sound.

Both clients can also lose the first contact while the speaker starts. On a WebKit phone, rejecting one resume request left the first real peek silent in single player, though the next gesture worked. A late readiness poll in a room missed the first peek even when the recording was ready within 100 ms of the touch. Breaks `sound.first-contact` and `sound.card-bends`. Returning to a table must let new contacts be heard without replaying sounds from before the return. The two clients now share the same speaker and wait for the actual engine and recording to become available. A refused resume or a late timer no longer loses those first contacts in the controlled WebKit tests. The tests also return to both screens and interrupt the engine, measuring native sound from the next touch.

Pointing into your stacks parts them silently in single player, unlike the earlier table. In a room, rebuilding or closing a parted stack can replay its click even when the hand did not choose a new grip. Breaks `sound.stack-parts`. A room also sounds a card when picking up chips. The candidate sounds only a new pointed grip, suppresses clicks within 60 ms of one another, and uses a chip rather than a card sound for taking chips. Native output tests cover both WebKit and Chromium. Firefox can select the same grip there, but in the local Firefox test harness both audio decoding contexts never returned results for MP3, WAV, Ogg or FLAC. Live Firefox sound remains unverified.

Single player lost the private edge bend and the response from available cards when the pointer moves over them. Peeking dims the betting buttons before the finger moves, and removes them during a drag. Equivalent synthetic hands on either side of the React migration show these breaks of `hover.possible-grip` and `peek.choices-stay` (#205). In the current room, dragging a third card onto an occupied choice replaces that card, breaking `pick.third-card-stays` and `pick.others-hold-still`. The room's loose deck is also under a CSS rule that blocks pointer actions, breaking `deal.by-pulling`. The candidate uses the real grip to decide which things respond, keeps the same visible buttons while peeking, refuses to replace an occupied choice and permits the loose deck to be pulled. The card and edge response was compared on both the old layout and the #221 layout. Live verification remains open.

Hiding a room during a held hidden-card peek leaves the edges bent and the hand still occupied after returning, so Fold and Check are blocked. The earlier room before the shared controls also retained the bend, but its buttons stayed available. The single-player visibility handler puts the edges down, but a pagehide followed by pageshow can still leave them held. Breaks `peek.puts-down-when-hidden` and `back.their-turn-is-plain`. The candidate silently releases the peek on both page events. The late release of an interrupted pointer does nothing. Built mouse and finger tests retain the chosen wager words and hand, then hear a new tap and an ordinary visible cancellation. Live verification remains open.

## Read off the code

**Remote gestures (#137).** One remote hold used to replace another, and a missed release could leave card edges lifted. Breaks `unsaid.others-see-lifted`, `peek.others-see-looking` and `lost.others-see-away`. The candidate keeps each player's observed gestures separately and expires them when news stops.

1. **A wrong name can't be put right after the first hand.** "Not me" in the menu gives the place up (`returnSeat` in `src/return-proof.ts`). Somebody who has played keeps the name they typed. Breaks `name.can-be-put-right`.

2. **The exchange can return different chips from the ones shown.** A black offered to a holder with four reds and twenty whites shows four reds and ten whites coming back. The two swaps sent return three reds and twenty whites. Breaks `exchange.both-halves-before` and `exchange.from-real-chips`. The room client still sends separate swaps. Server-side quoted exchange and recovery remain open under #87. Single player released through #219 applies the whole exchange only if the actual table can still return the quoted chips.

   In a multiplayer room, an ordinary heap swap can also change another person's paid chips when the incoming mix makes an older recorded bet fit again. The candidate records the visible paid mixes before a room swap that can be funded entirely by the loose heap. The wider paid-bet issue is #9.

3. **A stack count can still show what was left behind after the chips have returned.** The chip flights finish on the animation clock, but the number waits on a separate timer. Breaks `number.counts-its-place`. The same counter code serves other players and the heap. The candidate updates the count when each animation finishes. The delayed-timer test passed with flights and reduced motion in both laptop browsers. Released through #85 after the hosted checks passed; no family-room test was performed.

4. **A drag can reveal chips that are still on their way to another person.** When the outline of an exchange is drawn anew, the arriving chips can appear in the stacks as well as in the air. With reduced motion, the new drawing can end their fade before they arrive. Breaks `chip.one-place`, `chip.moves-from-where-it-is` and `number.counts-its-place`. The candidate keeps each animation on its chip through preview and table redraws. The three-client test covered both motion modes, partial arrivals, interruption and release. Released through #85 after the hosted checks passed; no family-room test was performed.

5. **Chips left in another stack move when you pay with chips from this one.** The old browser counted out every colour anew after a payment. The released browser keeps your own observed stack places when the table accepts the chosen chips. It also keeps the return places for one accepted exchange. The server still records denomination totals, and other seats and a page that comes back reconstruct their stacks from those totals. The temporary arrangement ends when the browser loses track of a change or comes back to the room. Chips held from an uncertain stack go back, without a new payment. Breaks `drag.is-the-thing` and `chip.moves-from-where-it-is`. Released through #89 after hosted checks passed and deployed. Family-room verification remains open. A follow-up candidate also clears another player’s lifted-chip preview when an observed change touches its colour, keeps it through changes to other colours, and rejects holds that are impossible in the current view (`unsaid.untouched-by-others`). The #137 candidate adds a chip-news stamp to new clients’ holds, so a delayed hold from an earlier change is rejected. Older clients still send unstamped holds.

6. **Two cards can disappear while their owner turns them face down.** If another person chooses at the same time, the new drawing removes the visible side while the other side is still hidden. Breaks `pick.show-moves-nothing` and `card.turns-once`. The released browser keeps the visible side until the turn reaches its halfway point. The three-seat test followed the cards through the other person's actual choice in both laptop browsers. Released through #89 after hosted checks passed and deployed. Family-room verification remains open.

7. **Long names can leave too little room for another word.** Generated last-round stills show a Korean "Go on without" button extending past the right edge on a phone, and "Away" lying on a card on a laptop. Breaks `word.never-overlaps`. The candidate gives the Skip button room across the bar and keeps the across-seat label clear of the cards. Both faults passed the same generated views in English and Korean on the standalone recovery branch, and their exact exceptions have been removed. Live verification remains open.

8. **A player who folded while choosing can see a blank place.** `src/client.ts` hides the folded label before the first betting round. A generated still shows the player with no chips, no cards and a Deal button while the dealer is away. Breaks `fold.cards-stay-folded` and `back.still-table-tells`. The standalone recovery candidate showed the squared face-down pile and Folded until the next deal, independently of the dealer's permission to deal. The same generated viewer passed on phone and laptop in both languages. Integrated browser and live verification remain open.

9. **Collecting a won heap can erase who won the finished hand.** Both screens remove the "Won" word with the heap, even though another person may now hold the deck. Breaks `back.still-table-tells` and `end.won-heap-can-be-stacked`. The standalone legacy candidate kept the result at the winner's place after collection, with a four-seat test of two separate pot winners. Integrated browser and live verification remain open.

10. **A chip returned from the cloth can float above its own stack.** After three whites are laid out from a full stack, taking one back places it at the old top, leaving two empty levels below it. Breaks `chip.moves-from-where-it-is` and `stack.keeps-its-spot`. The local React candidate returns it to the first free level in its source stack. The regression checks that returning each chip leaves the other stack and every other chip in place. Live verification remains open.

11. **Keyboard focus can hide the press on Call.** In a room, tabbing to Call draws a second edge inside the button. The focus style also replaces the shade that shows a press while the table answers. Breaks `press.down-at-once-and-until-done`. The candidate keeps focus outside the button and the shade on its face. The selected language also needs a visible ring. Its text matches the background around it, so the ring uses the colour of the switch’s border.

12. **A keyboard hint can cover the words on a button.** The same break occurs in the room and single player because they share the table buttons. Breaks `word.never-overlaps`. The candidate gives the hint its own place on the button face.

## Incoming chip exchanges

**A red chip jumps to your stacks when another player exchanges with you.** A Firefox parts-table run showed an incoming red skip its flight and your previously observed red stacks being packed again. Breaks `chip.moves-from-where-it-is` and `stack.keeps-its-spot`. Released through #217. A single observed exchange and matching balance keep the known stack places and move the incoming chip there.

## The parts page

**A parts-table bot stops playing when it cannot pay a bet with its chips.** Both its first move and its fallback Call can ask for unavailable change, stopping the hand. Breaks `owe.short-of-a-colour` and `exchange.both-halves-move` (#183). Released through #217. The parts table makes the same payment and exchange decisions as single player, showing each exchange before the bet. Five seeded local hands completed with the recovered logic.

## How the React table lies on the screen

At 1490 × 1040 in practice the Deal button sat 8.45 pixels left of center. The wider controls in #221 put it 11.26 pixels left. Unequal space for the two side actions broke `button.centered` even before either action existed. The same grid positions Show these two, Check, Call and Next hand. The opposite player's name and stacks stood well left of the heap before the deal and the side hands spread from different points under their names. Breaks `place.faces-the-pile` (#151).

`test/app/lies-clear.test.ts` checks resting moments of games with two, three, and four people against a phone and two laptop sizes in both languages. Open:

- **The first-bettor label can stay after betting is over for the hand.** Issue #32 was fixed in the legacy client in #44. React now has the same check in the candidate, covered by a test of `first.label-by-name` for equal and unequal all-in stacks. Browser and live verification remain open.
- **The React table’s unsaid and paid chips shared a place.** The candidate separates cloth, paid spot and heap, and keeps those three places fixed when another person sits down. At rest, the paid word and additional amount stand by their chips for either viewer. On your turn the whole exact Call mix comes from the same wager choice as the button. While carrying, the resting promise gives way to the legal landing outlines. A refused short drag restores the original selected chips and exact Call outline. No exact Call outline is offered when the action would exchange chips or pay with change. The built solo tests cover staging, undoing, a short drag, pressing Call and a drag that commits a raise. The legacy room and the React room integration still need to be checked live. Breaks `cloth.apart-from-bet-spot`, `cloth.fixed-spots`, `owe.outline-is-exact`, `other.bet-by-their-chips`, and `back.last-acts-stand`.
- **Seats other than your own can move when someone joins.** With two or three people, their cards and chips use more of the available space. The resting checks now include these seats and enough room for the name, stock and bet. Their places still close up on arrival. The React interaction guard is exercised by the single-player resize tests. Rooms still use their earlier renderer. An actual room joining test is needed when that route adopts the React table.
- **A tag can touch a chip stack on a narrow phone.** A tag with no room beside a name goes under it. At 320×568 the first player’s "1st" tag touched the black stack in both the released single-player table and the new layout. "Away" beside a long name needs the same check.
- **A long name is cut with "…".** At least four letters of it stay.
- **Things on their way aren't tested.** What lies over what is only checked at rest, not in a flight or while something is carried.
- **The words for a refused move aren't in the test.** They could lie on something in your own place.
- **Little air between the others' rows on a phone.** About eight pixels lie between one person's cards and the next. The candidate keeps the previous card width at 402 pixels and leaves the menu corner free by placing the dealer’s deck in its own outer column. On narrower phones the card size leaves room for all seven ranks and the winner’s words to stay readable.
- **The heap count on a phone stood under another person's cards.** The candidate lays it beside the actual landed chips. The built solo tests cover a loose heap of 4, the gathering to 56, a compact phone with 400 and 1,000, and the 1,200 heap as it is won and collected.
- **On a laptop the heap's number stands very close under a big heap.** Your own bet's number comes right after it.

## What moves on the React table

- **Cards hidden from a returning browser can open without turning.** A synthetic room where the caller had taken their seat back showed all six backs before the final call, but turned over only the other player’s three. Breaks `card.turns-once` and `sound.card-turns`. The private faces must stay concealed until the table shows them to everyone. The room candidate matches each unseen card’s index to its original back, separate from the drawing’s fan position. A real claim of a prior browser’s seat preserves the concealed backs and open-card order, then turns and sounds all six cards once. Reopening the finished hand is silent. The Redis privacy tests also passed. Live verification remains open.

- **Putting the loose card back on the deck can deal and take everyone's ante.** Breaks `deal.by-pulling` (#207). Released through #213. The React table checks where the carried card lies when released and keeps the deal available after a return. In a synthetic deployed single-player table putting the card back preserved all 52 cards and holdings of 300, while a deliberate pull dealt. The room still uses the earlier renderer.

- **A hand name and its marked cards can show while hidden cards are still turning.** Breaks `end.hand-is-named` and `word.stands-by-its-thing` (#187). The candidate waits for the presented card sides before naming and marking the hands. A stalled turn settles at rest. Leaving during the turn skips to the current result. The hosted phone tests in #219, #220 and #221 missed part of the turn or recorded too little reading time. In the #221 trace, the pile starts moving 221ms after the first captured still of the fully lifted and shaded hands. Breaks `end.read-before-chips`. A controlled test that slows the shade transition to 1.8 seconds leaves just 383ms to read the settled hands. The deployed practice table now starts the full reading interval after the shown cards have settled into their markings and the names have appeared (#223).

- **A faster viewer can begin the next hand while another viewer still reads.** A connected caller with a slower shade transition lost the entire visible award when the winner pressed Next hand. Breaks `end.read-before-chips`, `end.deck-goes-to-winner` and `end.pile-goes-whole`. A viewer who is present can finish the end of the hand and then see the consecutive deal. A page that was hidden or missed too much must catch up without replay. The room candidate keeps the full old award and deck pass ahead of the return pile and queued deal, and keeps old actions quiet. Synthetic tests with a delayed room view and a slow shade preserve the award and deck landing before the next cards appear, including a further real pick received while the viewer is behind. Hiding the page or missing several acts in the next hand shows the current table at rest, including if the return pile is still moving. Live verification remains open.

- **The deck reaches the winner while the pile is still crossing the table.** Breaks `end.deck-goes-to-winner` (#186). Released through #214. The React table keeps the dealer through the award and passes the deck in its own step once the pile has landed. This also covers a last card that ends an all-in hand and a win by folds. The dealer who wins keeps the deck.

The single-player fixes above leave the separate room renderer in `src/client.ts`. A two-seat synthetic room showed the same hand names and markings beside six visible old card backs on both screens, for 300ms. The Won word and the transfer of the deck also began before the pile moved. Slowing the shade transition to 1.8 seconds left only 350–367ms for the settled hands to be read. The room candidate now shows the faces first, lets the marks and names settle, holds the full reading interval, awards the pile and waits for it to arrive before passing the deck. Reduced motion leaves each already open face visible while its markings appear. Both seated views passed the same synthetic showdown in WebKit and Chromium, with and without motion, including a 1.8-second shade transition. Fold, final all-in card, dealer win, paused turn and looking away also passed. Live verification remains open.

- **Chips nobody matched can come out of somebody else's bet.** The rules count them out of everything in the middle. If the small chips for it lie only in another person's bet, they go from there to their new owner. It happened once in 240 random evenings of `test/app/things.test.ts`, which follows 60.

## The title screen

- **An earlier room-list reply can reopen a result or forget a newer visit.** The title takes a list of keys, then applies the answer to the current records even if another page has since seen the sealed paper or entered the room. Breaks `title.lists-room-results` (#138). The candidate applies a complete, valid reply only to the unchanged records it describes. Another tab’s sealed paper immediately updates the title, and an open reply cannot turn a known result back into an open room. The real two-tab checks cover English and Korean, a late reply, a temporary failure, and returning from the result. Live verification remains open. A delayed open-room message could also overwrite the sealed entry or erase it when the viewer had no seat. The room client now leaves an already sealed entry intact through live messages and a late missing-room socket closure. A fresh title refresh can still confirm that a link is gone.

- **Taking the top card on the title takes the whole deck.** The case already lets the front chip of every row come with the hand. Its deck is drawn as a single draggable group. Breaks `title.case-can-be-touched` and `drag.what-can-be-dragged`. The candidate leaves the deck in the case and carries only its top card. Live verification remains open.

## Not looked at on `master`

The expectations were written from stills of 29 December and from the model. Since then the table got fixed places and rooms. Nobody has compared the lines below with `master`:

- Everything under "Taking, carrying and putting down chips" that is marked for a finger.
- `drag.is-the-thing` and `drag.never-a-signal`: they need two frames in the middle of a drag, the place the thing left and the hand.
- `end.read-before-chips`, `exchange.both-halves-move`, `chip.outline-where-it-can-go`, `pick.others-hold-still`: each needs two frames, before and after one act.
- `pile.outline-says-which`: on your turn chips put on the pile are a bet, off turn an exchange, and the place has to show which.
