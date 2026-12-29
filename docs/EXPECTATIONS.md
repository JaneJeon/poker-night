# What a person expects, moment by moment

`MODEL.md` says what lies on the table and which moves exist. This page walks an evening and says, for each moment, what a person expects to see, to be able to do, and to happen when they do it.

Each line is one sentence that can be checked, with a name that stays the same. A test that checks a line carries its name. `docs/GAPS.md` lists the lines the app breaks.

**How to read a line**

- **With**: `both`, or `mouse`, or `finger` where the two differ.
- **D** in the last column: derived from the model, and nobody has confirmed it. Lines without it come from what the person this is for has said, or from `RULES.md`.
- "Your bet spot", "the cloth", "the heap", "a won heap" and the other places are defined in `MODEL.md`.

Sections: [Always](#always) · [Arriving](#arriving) · [Waiting](#waiting-before-a-hand) · [Dealt four](#dealt-four) · [A card is dealt](#a-card-is-dealt) · [Your turn](#your-turn) · [Taking chips](#taking-carrying-and-putting-down-chips) · [Somebody else's turn](#somebody-elses-turn) · [Owing](#owing) · [Exchanging](#exchanging) · [All in](#all-in) · [The end](#the-end) · [Out of chips](#out-of-chips) · [Leaving](#leaving) · [Coming back](#coming-back-after-looking-away) · [Lost connection](#a-lost-connection)

## Always

True at every moment, on every screen.

| Name | Expectation | With | |
|---|---|---|---|
| `chip.one-place` | Every chip is in exactly one of the places in `MODEL.md`, and is drawn exactly once. | both | |
| `chip.count-is-constant` | The chips on the table add up to 300 for each person who sat down this evening, less what left with people who went, and never change otherwise. | both | |
| `chip.moves-from-where-it-is` | A chip that moves starts where it lay and ends where it will lie, on one path, and is at no moment shown twice or not at all. | both | |
| `chip.only-listed-moves` | Every move of a chip is one of the moves listed in `MODEL.md`. | both | D |
| `number.counts-its-place` | Every number equals the chips of the one place it stands by on that screen, and changes when chips arrive or leave, not before. | both | |
| `number.one-per-group` | Each group of chips has at most one number. | both | |
| `stack.keeps-its-spot` | A stack that grows, shrinks or empties never makes another stack move. | both | |
| `stack.ten-at-most` | No stack is higher than ten chips, so a full stack reads as ten at a glance. | both | D |
| `stack.none-covered` | Every stack shows its top chip whole, and no stack, card, word or number lies over it. | both | D |
| `stack.remade-only-at-deal` | Stacks are levelled and winnings stacked only at the deal or when the owner touches a won heap, never at another time. | both | D |
| `card.order-kept` | Cards lie left to right in the order they came, and the app never reorders them. | both | |
| `card.turns-once` | A card turns over at most once for one act. | both | |
| `card.face-after-landing` | A card that travels shows its back until it has landed. | both | |
| `thing.all-on-screen` | Every thing lies wholly on the screen, and the table does not scroll. | both | |
| `thing.only-theirs-look-solid` | Only chips, cards, the deck and the case are drawn as objects; everything else is flat. | both | |
| `word.stands-by-its-thing` | Every word and number stands by the thing it labels, as in the word table of `MODEL.md`. | both | |
| `word.never-overlaps` | No word or number overlaps a thing or another word, is cut off by the screen, or runs out of its button. | both | |
| `word.own-language` | Each person reads the table in Korean or English, as they chose at the door. | both | |
| `word.no-explaining` | No sentence on the table explains how the app works. | both | |
| `sign.outline-only-awaited` | A dashed outline appears only where exactly that thing is awaited or could land now. | both | |
| `sign.lit-only-waited-for` | A name is lit only while the table waits for that person, and no name is lit while something is moving. | both | |
| `sign.lifted-only-held` | During a hand nothing is lifted except what its owner has taken up and not yet said. | both | |
| `sign.shade-only-at-end` | Shade is used only for cards that do not count, at the end of a hand. | both | |
| `table.same-for-all` | Two people see every thing in the same place, except the faces of hidden cards and what someone has not yet said. | both | D |
| `app.no-thinking` | During a hand the app names no hand and marks no card. | both | |
| `app.no-clock` | Nothing counts down and nothing happens because time passed. | both | |
| `sound.table-only` | The only sounds are the ones chips, cards and knuckles make on a table. | both | |
| `act.gives-feedback` | Every touch on something of yours shows an answer at once, also when the answer is "not now". | both | |
| `act.not-offered-if-impossible` | A button is there only while what it says can be said now. | both | |
| `act.forbidden-goes-back-with-why` | A thing put where the house rules forbid it goes back where it was, and the reason stands by it in table words until you touch something else. | both | |
| `button.must-have-stood` | A press counts only on a button that was there when the finger or the mouse button went down. | both | D |
| `keys.say-what-buttons-say` | A key does exactly what the button it stands for would do, and nothing when that button is not there. | mouse | D |

## Arriving

| Name | Expectation | With | |
|---|---|---|---|
| `door.is-their-case` | The door shows the family's own open case and one field for your name. | both | |
| `door.case-can-be-touched` | A chip lifted out of the case comes with the hand and drops back when let go. | both | |
| `room.make-gives-link` | Making a room puts you at its table and gives you one link to pass on. | both | D |
| `room.link-leads-to-door` | Opening a room's link shows that room's door: who sits there and whether a place is free. | both | D |
| `room.four-places` | A room has four places and never seats a fifth person. | both | |
| `room.full-says-so` | Someone who opens the link of a full room is told the table is full, in words a person would say. | both | D |
| `place.sit-brings-300` | Sitting down brings 4 black, 8 red and 20 white from the case to your place, and you see them arrive. | both | |
| `place.sit-mid-hand-waits` | Someone who sits down during a hand gets cards from the next deal, and the running hand is not changed. | both | D |
| `place.back-to-your-own` | Opening the link again on the same device puts you in your own place with what lies there, without asking your name. | both | D |
| `place.no-second-helping` | Nobody gets a second 300 from the case in one evening, also not by coming in on another device. | both | D |
| `place.away-can-be-taken-back` | At the door an away place shows its name, and the person it belongs to can sit back down in it from another device. | both | D |
| `practice.not-a-room` | The practice table has no link, nobody can join it, and it can be started afresh from the menu. | both | |

## Waiting, before a hand

| Name | Expectation | With | |
|---|---|---|---|
| `deck.lies-with-dealer` | The deck lies at the place of whoever deals, whole, the same size at every place. | both | |
| `deck.loose-means-deal` | The top card of the deck is loose only for its holder and only while dealing is the next thing to happen. | both | |
| `wait.dealer-is-lit` | While everyone waits for the dealer, the dealer's name is the lit one and nobody else has a button. | both | |
| `wait.no-sentence` | No sentence says who deals. | both | |
| `deal.one-press` | One press of "Next hand" by the deck's holder takes the antes and deals four cards each. | both | |
| `deal.needs-two` | With fewer than two people who have chips, no deal is offered. | both | D |
| `deal.is-not-a-turn` | "Your turn" is never shown for dealing, also not to a dealer who has folded. | both | |
| `first-hand.who-starts-it-deals` | Before the first hand the deck lies with whoever made the room. | both | D |

## Dealt four

| Name | Expectation | With | |
|---|---|---|---|
| `ante.one-white-each` | One white goes from each player's stacks to the heap, seen moving, before the cards come. | both | |
| `ante.exchange-shown` | A player with chips but no white has one exchanged first, and both halves of that exchange are seen. | both | D |
| `ante.takes-from-stack` | If the white the ante needs is in your fingers or on your cloth, your unsaid chips go home first and then the ante leaves. | both | D |
| `card.four-face-you` | Four cards come from the deck to your hand and face you once they have landed; everyone else's show four backs. | both | |
| `pick.two-outlines` | Two card outlines wait at the first two places of your open row. | both | D |
| `pick.card-under-finger` | A card you drag stays under the finger the whole way. | finger | D |
| `pick.spot-answers` | While a card is over a free spot, that spot shows the card would land there. | both | D |
| `pick.back-to-own-place` | A card let go anywhere but a free spot goes back to its own place in the hand. | both | |
| `pick.others-hold-still` | When a card leaves the hand or returns to it, no other card moves. | both | |
| `pick.tap-does-the-same` | A tap on a card in the hand puts it in the first free spot, and a tap on a card in a spot puts it back in its own place. | both | D |
| `pick.third-card-stays` | With both spots full, a third card tapped or dragged stays in the hand. | both | D |
| `pick.private` | Until you say "Show these two", everyone else sees four backs at your place, and no words say so. | both | |
| `pick.show-needs-two` | "Show these two" is there only while both spots are full. | both | |
| `pick.show-moves-nothing` | On "Show these two" the two cards stay exactly where they lie, and the other two turn face down once and become your hidden cards. | both | D |
| `pick.show-is-final` | After "Show these two" the two cannot be taken back. | both | |
| `pick.own-pace` | Everyone chooses in their own time, and the names of those who have not yet shown are lit. | both | |

## A card is dealt

| Name | Expectation | With | |
|---|---|---|---|
| `deal.dealer-presses` | Each round of cards comes with one press of "Deal" by the dealer, one card to each person still in, each from the deck to its place. | both | |
| `deal.waits-for-dealer` | When the betting is done, the dealer's name is lit and the deck is loose, so everyone sees why it has stopped. | both | |
| `bet.joins-heap-at-deal` | When the next card is dealt, the chips on every bet spot go into the heap by themselves, and the heap's number grows by exactly that. | both | |
| `first.label-by-name` | A flat "1st" stands by the name of whoever starts the betting, from the card landing until the next deal. | both | |
| `first.no-object` | Nothing that looks like an object marks who is first. | both | |
| `round.shows-in-cards` | Three open cards mean the first round, four the second, and a third hidden card the last. | both | |
| `round.word-by-heap` | The word for the round stands by the heap and reads as easily on a phone as on a laptop. | both | |
| `round.no-counter` | No squares, dots or other counter show the round. | both | |
| `card.last-is-hidden` | The last card lies face down, and only its owner sees it, by lifting the near edge. | both | |
| `peek.others-see-looking` | When someone lifts the edge of their hidden cards, the others see that they look and not what they see. | both | |

## Your turn

| Name | Expectation | With | |
|---|---|---|---|
| `turn.lit-line` | "Your turn" stands lit where your name would be, exactly while the table waits for your bet. | both | |
| `turn.only-betting` | "Your turn" is never shown for choosing two, dealing, or anything but betting. | both | |
| `button.each-is-sayable` | Every button is one thing you could say now: Fold, Check or Call, a bet or raise, All in. | both | |
| `button.says-the-cloth` | The main button names what lies on your cloth: nothing there is "Check" or "Call 4", chips there are "Bet 6" or "Raise to 12". | both | D |
| `bet.said-goes-to-spot` | When you say a bet, the chips go from your cloth or stacks to your bet spot, and the word for it stands by them there. | both | |
| `bet.spot-holds-what-was-bet` | The chips on a bet spot are worth exactly what that person bet this round. | both | D |
| `bet.no-taking-back` | Chips on a bet spot cannot be touched by anyone. | both | |
| `bet.one-press` | One press says a bet; nothing asks you to confirm. | both | |
| `bet.round1-limits` | In round 1 a first bet over 4, a black chip and All in are not offered, and chips that would break this go back with the reason. | both | |
| `bet.cap` | Chips beyond what the richest other player still in could match go back. | both | |
| `check.two-raps` | Two raps on the bare cloth in front of you say "Check", only while Check is there. | both | D |
| `fold.cards-stay-folded` | When someone folds, their cards lie face down and squared at their place, with "Folded" by them, until the next deal. | both | D |
| `fold.beside-check` | Fold is offered also when you could check. | both | |
| `turn.passes-at-once` | When you have said it, your line stops being lit and the next person's name lights when the chips have landed. | both | |

## Taking, carrying and putting down chips

| Name | Expectation | With | |
|---|---|---|---|
| `chip.own-only` | Only your own stacks, cloth and won heap answer your touch. | both | |
| `chip.top-first` | Chips leave a stack from the top down and never from the middle. | both | |
| `chip.missing-from-its-stack` | What you take from a stack is missing from that stack and from the number by your stacks at once. | both | |
| `chip.held-has-number` | The chips you carry show their own count the whole time. | both | |
| `chip.held-stays-visible` | The chips you carry are never hidden under the finger or the arrow. | both | D |
| `chip.lands-where-it-is` | The place that answers and takes the chips is the one the carried chips are over. | both | D |
| `chip.outline-where-it-can-go` | While you carry, each place that would take the chips shows their outline on itself, with no boxes, zones or separate labels. | both | |
| `chip.home-shows-while-carried` | While you carry chips, the stack they came from shows their outline, also when it is now empty. | both | D |
| `chip.empty-spot-is-bare` | An emptied stack leaves a bare spot with no outline when nothing is carried. | both | D |
| `chip.back-if-nowhere` | Chips let go where nothing takes them go back to the stack they came from. | both | |
| `chip.one-colour-in-fingers` | The fingers hold chips from one stack at a time; colours are mixed on the cloth. | both | D |
| `cloth.fixed-spots` | Each colour has one fixed spot on your cloth, no words share that ground, and nothing there moves unless you move it. | both | |
| `cloth.only-on-turn` | The cloth takes chips only on your turn, and only chips that may be bet now. | both | D |
| `cloth.has-one-number` | The chips on your cloth show one number, their worth. | both | |
| `cloth.apart-from-bet-spot` | Your cloth and your bet spot are two places that cannot be mistaken for each other. | both | |
| `cloth.carried-as-one` | Dragging from the cloth carries everything on it, all colours, and it can go only to your bet spot or home. | both | D |
| `cloth.to-spot-says-it` | Putting the cloth's chips on your bet spot says the same as the main button. | both | D |
| `cloth.empties-when-turn-ends` | When your turn ends by anything other than betting those chips, every chip on your cloth goes back to its stack, seen moving. | both | D |
| `unsaid.others-see-lifted` | Chips another person has taken up show as lifted on that person's own stacks, and their number does not change. | both | D |
| `unsaid.untouched-by-others` | What you hold is not moved by anything another person does, unless their act needs those very chips; then yours go home first. | both | D |
| `finger.touch-brings-one` | Touching one of your stacks brings its top chip up above the fingertip, with the number 1, at once. | finger | D |
| `finger.hold-brings-more` | While the finger stays, one more chip joins about every 130 ms. | finger | D |
| `finger.hold-pauses-at-owed` | The count pauses once when it reaches the number of chips of that colour in the outline of what you owe. | finger | D |
| `finger.hold-ends-with-stack` | A hold takes only from the stack touched and stops when that stack is empty. | finger | D |
| `finger.let-go-lays-out` | Letting go without having moved lays the chips on your cloth on your turn, and puts them back when it is not. | finger | D |
| `finger.move-carries` | Moving the finger carries the chips it holds. | finger | D |
| `finger.wobble-is-not-a-move` | A finger that shifts less than a quarter of a chip's width has not moved. | finger | D |
| `finger.cloth-tap-gives-one-back` | A tap on a stack on your cloth sends its top chip back to the stack it came from. | finger | D |
| `finger.fast-taps-all-count` | Five quick taps on a stack lay out five chips, also while the earlier ones are still moving. | finger | D |
| `finger.one-hand` | While one finger is down, any other finger does nothing, and nothing zooms or scrolls. | finger | D |
| `finger.answer-is-above` | Everything that answers a touch on your stacks lies above the fingertip, never beside or below it, so either hand sees it. | finger | D |
| `finger.no-browser-gestures` | A long press opens no menu, selects no text and magnifies nothing, and no drag starts the browser's back swipe or reload. | finger | D |
| `finger.top-thing-gets-touch` | A touch takes the thing that is on top under it and never reaches through to a thing beneath. | both | D |
| `mouse.point-parts-stack` | Pointing into a stack parts it at that chip, with the wider gap only there and no sideways shift. | mouse | |
| `mouse.click-takes-from-there-up` | A click takes that chip and all above it to the cloth on your turn. | mouse | |
| `mouse.drag-carries` | Dragging from a stack carries that chip and all above it. | mouse | |
| `pointer.decided-per-touch` | Whether a touch is a finger or a mouse is decided each time it goes down, not once for the device. | both | D |

## Somebody else's turn

| Name | Expectation | With | |
|---|---|---|---|
| `other.one-name-lit` | Exactly one name is lit: the person the table waits for. | both | |
| `other.bet-by-their-chips` | What someone bet this round stands on their bet spot, by their chips and not by their cards, with the word for it on it. | both | |
| `other.word-is-what-was-said` | The word on a bet is the one the person pressed: "Raise to 12" becomes "Raised to 12". | both | |
| `other.checked-by-name` | "Checked" stands by the name, and goes with the next bet or card. | both | |
| `other.you-have-no-bet-buttons` | You have no betting buttons, and your chips can still be taken up for an exchange. | both | D |
| `owe.outline-for-everyone` | After a bet or raise, everyone who still has to answer shows the outline of what they owe on their own bet spot. | both | |

## Owing

| Name | Expectation | With | |
|---|---|---|---|
| `owe.outline-on-bet-spot` | The outline of what you owe stands on your bet spot, on top of what you already put in this round. | both | |
| `owe.outline-is-exact` | The outline shows the very chips "Call" would pay, colour by colour, and its number is the number on the Call button. | both | D |
| `owe.call-one-press` | "Call 4" with nothing laid out takes exactly those chips from your stacks to your bet spot. | both | |
| `owe.short-of-a-colour` | If your chips cannot make the amount, the main button offers the exchange that makes it possible and says what for what and with whom. | both | |
| `owe.too-big-chip-is-two-acts` | Paying with a chip that is too big shows as an exchange first and then the call, in that order. | both | D |
| `owe.less-than-you-have` | From round 2, someone with fewer chips than the bet is offered "All in" with what they have. | both | |
| `owe.no-hint` | No line tells you to take chips in order to raise. | both | |

## Exchanging

| Name | Expectation | With | |
|---|---|---|---|
| `exchange.always-allowed` | You can exchange at any moment, also when it is not your turn and in the middle of a hand. | both | |
| `exchange.by-carrying` | Carrying chips onto another person's stacks or onto the heap exchanges them with that holder. | both | |
| `exchange.both-halves-before` | While your chips are over that stack or the heap, the chips that would come back show there as lifting off it. | both | |
| `exchange.both-halves-move` | On letting go, your chips go there and the others come back to your stacks, both seen moving. | both | |
| `exchange.from-real-chips` | The chips that come back are chips that lay in that stack or the heap. | both | |
| `exchange.not-possible-goes-back` | If that holder cannot make the amount, nothing shows there and the chips go back to your stack. | both | |
| `exchange.heap-takes-no-bet` | Chips put on the heap are an exchange at every moment, and never a bet. | both | D |
| `exchange.never-with-bet-spot` | An exchange never takes chips from a bet spot or puts chips on one. | both | D |
| `exchange.from-stacks-only` | An exchange starts from your stacks, not from your cloth. | both | D |
| `exchange.worth-unchanged` | After an exchange both holders are worth what they were before. | both | |
| `exchange.button-picks` | The exchange on the main button picks by itself the chip you need broken and a holder who can do it. | both | |
| `exchange.word` | The word is "Exchange", with whom, and never "gives" or "change". | both | |
| `exchange.no-menu` | No menu item exchanges chips. | both | |

## All in

| Name | Expectation | With | |
|---|---|---|---|
| `allin.not-in-round1` | "All in" is not there in round 1. | both | |
| `allin.one-press` | One press of "All in" says it. | both | |
| `allin.chips-on-bet-spot` | All of that person's chips stand on their bet spot with "All in 295" on them, and their stack spots are bare. | both | |
| `allin.by-laying-out` | Laying every chip you have on the cloth makes the main button say "All in". | both | D |
| `allin.cards-open` | When everyone is all in, or only one person still has chips, every card is turned face up at once. | both | |
| `allin.dealer-still-deals` | After that the dealer still deals each remaining round with one press. | both | |
| `allin.unmatched-comes-back` | Chips nobody matched go from the bet spot back to their owner's stacks before the hands are read, with no "Won" on them. | both | D |

## The end

| Name | Expectation | With | |
|---|---|---|---|
| `end.all-turn-at-once` | After the last bet all hidden cards of everyone still in turn over together. | both | |
| `end.cards-stay` | Every card stays in the place and order it lay in. | both | |
| `end.counting-cards-lifted` | In each shown hand the five cards that count are lifted and the other two are in shade. | both | |
| `end.hand-is-named` | The name of each shown hand stands by its lifted cards. | both | |
| `end.read-before-chips` | No chip of the pile moves until the hands lie lifted and named. | both | |
| `end.pile-goes-whole` | The very chips of the pile go to the winner's place as one heap. | both | |
| `end.won-stays-a-heap` | The won heap lies beside the winner's stacks with "Won 136" on it until the next deal, and the winner's own stacks and their number are unchanged. | both | |
| `end.won-heap-can-be-stacked` | The winner touching the won heap stacks it onto their stacks. | both | D |
| `end.split-is-several-heaps` | When more than one person takes part of the pile, each gets their own heap with their own "Won". | both | D |
| `end.folded-stays` | Folded cards and the word by them stay until the next deal. | both | |
| `end.everyone-folded` | When everyone else has folded, no cards are shown and the pile goes to the one left. | both | |
| `end.deck-goes-to-winner` | The deck moves to the winner, seen moving, after the pile. | both | |
| `end.one-press-next` | One press of "Next hand" by the winner clears the cards, stacks the winnings, takes the antes and deals. | both | |
| `end.something-to-do` | At the end everyone can tell whether they have to do something, and the one who has to has a button. | both | |

## Out of chips

| Name | Expectation | With | |
|---|---|---|---|
| `out.outline-of-a-stack` | Where the stacks of someone with no chips stood, the outline of a stack stands, and no words say they are out. | both | |
| `out.name-not-grey` | The name of someone out of chips looks like every other name. | both | |
| `out.lend-by-carrying` | Someone with chips who is not in a hand can carry chips onto that outline, and that is lending. | both | |
| `out.lender-keeps-some` | Carrying everything you have onto the outline sends the chips back. | both | |
| `out.not-dealt-in` | Someone with no chips gets no cards and puts in no ante. | both | |
| `out.one-has-everything` | When one person has every chip, the outlines at the other places are what there is to do, and no sentence says who has everything. | both | D |
| `out.no-case` | Nothing brings chips from the case to someone who is out. | both | |

## Leaving

| Name | Expectation | With | |
|---|---|---|---|
| `leave.is-said` | Leaving happens only by saying so in the menu, never by closing the page. | both | D |
| `leave.mid-hand-folds` | Leaving during a hand folds first. | both | D |
| `leave.chips-go-with-you` | Your stacks leave the table with you, after your small chips have been exchanged for big ones with the others, both halves seen. | both | |
| `leave.place-is-free` | The place you left is free for someone else. | both | D |
| `leave.deck-moves-on` | If the person leaving has the deck, it moves to the next person clockwise. | both | |
| `leave.back-with-what-you-left-with` | Someone who left and comes back the same evening sits down with what they left with, not with a new 300. | both | D |
| `room.outlives-leaving` | The link keeps working for everyone until the evening is over. | both | D |

## Coming back after looking away

The person looked at a call, the kitchen or another app. The page was hidden or just not watched.

| Name | Expectation | With | |
|---|---|---|---|
| `back.still-table-tells` | From the still table alone they can tell who is waited for, what each person did this round, who folded, who is out, and who won the last hand and how much. | both | |
| `back.last-acts-stand` | Each person's last act of this round stands as a word on their bet spot, or by their name for a check, until the next card. | both | |
| `back.no-log` | Nothing has to be scrolled or read as a list to find out. | both | |
| `back.their-turn-is-plain` | If it became their turn meanwhile, their line is lit and their buttons are there. | both | |
| `back.no-replay` | A page that was hidden shows the table as it is now, and does not play back what was missed. | both | D |
| `back.hidden-is-not-away` | Hiding the page for a moment does not fold, check or move anything of theirs. | both | D |

## A lost connection

| Name | Expectation | With | |
|---|---|---|---|
| `lost.yours-stay` | While your connection is lost, what you hold and what lies on your cloth or in your two spots does not move. | both | D |
| `lost.nothing-to-say` | While your connection is lost, no button is there. | both | D |
| `lost.says-so-plainly` | Your screen says in a few plain words that the table cannot be reached, and stops saying it when it can. | both | D |
| `lost.others-see-away` | After a few seconds the others see "Away" by your name, your lifted chips settle on your stacks, and nothing else of yours changes. | both | D |
| `lost.go-on-without` | When the table waits for someone away, the others can go on with two taps: a check if checking is free, a fold if not, and a fold while choosing two. | both | |
| `lost.anyone-can-deal` | If the dealer is away, anyone still in the hand can deal. | both | |
| `lost.back-in-your-place` | When the connection returns you are in your place with the table as it now is, and if it is still your turn your cloth is as you left it. | both | D |
| `lost.went-on-means-turn-ended` | If the others went on without you, your cloth's chips go back to your stacks as at any end of turn. | both | D |
| `lost.said-once` | Something said just as the connection dropped happens once or not at all, and the table shows which when you are back. | both | D |
