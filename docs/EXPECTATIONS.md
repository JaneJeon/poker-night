# What a person expects, moment by moment

`MODEL.md` says what lies on the table and which moves exist. This page walks a room from arriving to sealing and says, for each moment, what a person expects to see, to be able to do, and to happen when they do it.

Each line is one sentence that can be checked, with a name that stays the same. A test that checks a line carries its name. `docs/GAPS.md` lists the lines the app breaks.

**How to read a line**

- **With**: `both`, or `mouse`, or `finger` where the two differ.
- **D** in the last column: derived from the model, and nobody has confirmed it. Lines without it were decided by the owner, or come from `RULES.md`.
- "Your bet spot", "the cloth", "the heap", "a won heap" and the other places are defined in `MODEL.md`.

Sections: [Always](#always) · [Arriving](#arriving) · [The strip and the corner](#the-strip-and-the-corner) · [Waiting](#waiting-before-a-hand) · [Dealt four](#dealt-four) · [A card is dealt](#a-card-is-dealt) · [Your turn](#your-turn) · [Taking chips](#taking-carrying-and-putting-down-chips) · [Somebody else's turn](#somebody-elses-turn) · [Owing](#owing) · [Exchanging](#exchanging) · [All in](#all-in) · [The end](#the-end) · [Out of chips](#out-of-chips) · [Leaving](#leaving) · [The paper and sealing](#the-paper-and-sealing) · [Coming back](#coming-back-after-looking-away) · [Lost connection](#a-lost-connection)

## Always

True at every moment, on every screen.

| Name | Expectation | With | |
|---|---|---|---|
| `chip.one-place` | Every chip is in exactly one of the places in `MODEL.md`, and is drawn exactly once. | both | |
| `chip.count-is-constant` | The chips on the table add up to 300 for each person who sat down in the room, less what was put away for freed places, and never change otherwise. | both | |
| `chip.moves-from-where-it-is` | A chip that moves starts where it lay and ends where it will lie, on one path, and is at no moment shown twice or not at all. | both | |
| `chip.only-listed-moves` | Every move of a chip is one of the moves listed in `MODEL.md`. | both | D |
| `heap.number-is-the-heap` | The number by the heap counts the heap alone, on every device, and no total of the pile is shown during a round. | both | |
| `drag.is-the-thing` | A thing being dragged is the thing itself: it is gone from its place from the moment it is taken, it is the only picture of itself on the screen, and it is under the hand until let go. Crossing a pile in either direction never shifts the grip to the far side of the pile. | both | |
| `drag.never-a-signal` | Nothing jumps or flies from its old place to a new one after a drag ends where it was dropped; it is already there. | both | |
| `drag.what-can-be-dragged` | Chips, cards, the top card of the deck, cards thrown in to fold, and the things in the case on the title are all dragged this way. | both | |
| `number.counts-its-place` | Every number equals the chips of the one place it stands by on that screen, and changes only when chips arrive or leave. Closing gaps in the stacks leaves the count alone. | both | |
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
| `tab.names-the-game` | The browser tab keeps the game’s name in your language. It adds a dot to the icon and the awaited action to the title only while the table waits for you. | both | D |
| `word.no-explaining` | No sentence on the table explains how the app works. | both | |
| `sign.outline-only-awaited` | A dashed outline appears only where exactly that thing is awaited or could land now. | both | |
| `sign.lit-only-waited-for` | A name is lit only while the table waits for that person, and no name is lit while something is moving. | both | |
| `sign.lifted-only-held` | During a hand nothing is lifted except what its owner has taken up and not yet said. | both | |
| `sign.shade-only-at-end` | Shade is used only for cards that do not count, at the end of a hand. | both | |
| `table.same-for-all` | Two people see every thing in the same place, except the faces of hidden cards and what someone has not yet said. | both | D |
| `app.no-thinking` | During a hand the app names no hand and marks no card. | both | |
| `app.no-clock` | Nothing counts down and nothing happens because time passed. | both | |
| `sound.table-only` | The only sounds are the ones chips, cards and knuckles make on a table. | both | |
| `sound.balance` | A pickup is quieter than a chip put down, and a check is easy to hear beside the sound of moving chips. | both | D |
| `sound.first-contact` | Once someone has touched the page, a newly made contact can be heard even while the speaker is waking. Returning to a table replays no earlier sounds. | both | D |
| `sound.card-bends` | Bending or settling your hidden cards makes a quiet card sound once for each deliberate bend and each return to flat, even though the cards stay in the same place. Nothing is heard on a rejected touch or from a restored view. | both | D |
| `sound.card-turns` | When hidden cards turn face up for everyone, each card sounds once as it comes to rest. A restored view of open cards is silent. | both | D |
| `hover.possible-grip` | The mouse indicates and gives feedback only on a thing you could take hold of now, using the same grip as a touch. The card and its hit target stay together as a hover becomes a grip. | mouse | D |
| `act.gives-feedback` | Every touch on something of yours shows an answer at once, also when the answer is "not now". | both | |
| `act.not-offered-if-impossible` | A button is there only while what it says can be said now. | both | |
| `act.forbidden-goes-back-with-why` | A thing put where the house rules forbid it goes back where it was, and the reason stands by it in table words until you touch something else. | both | |
| `button.ready` | When a button accepts a press it already has its full color. | both | D |
| `button.must-have-stood` | A press counts only on a button that was there when the finger or the mouse button went down. | both | D |
| `press.down-at-once-and-until-done` | Whatever can be pressed goes down the moment it is touched, comes up again if the finger slides off it, and stays down until what it does can be seen. | both | |
| `keys.say-what-buttons-say` | A key does exactly what the button it stands for would do, and nothing when that button is not there. | mouse | D |

## Arriving

The screens are the title, a room's door, a table (a room's, or the single player one) with its strip and corner. `MODEL.md` lists every way between them.

| Name | Expectation | With | |
|---|---|---|---|
| `title.is-their-case` | The title shows the family's own open case, with New Room, Single Player and a way to reach every room this device still has a place in. | both | |
| `title.case-can-be-touched` | The front chip of every row and the top card of the deck come with the hand and drop back when let go. The rest of the row or deck stays in the case. | both | |
| `title.lists-your-rooms` | The most recently visited open room has the other players’ names on the title. One tap returns you there. Other Rooms holds every other open place. | both | D |
| `title.past-results` | Only Past Results lists finished rooms, by people and last visit. Opening one shows its paper. Going back from the list leaves you on the title. Forward and reload restore the same list if it still has rooms. | both | D |
| `title.practice-continues` | Single Player says Resume once this browser has played a hand. It opens the saved game. | both | D |
| `title.lists-room-results` | A remembered sealed room remains a past result when an older title refresh arrives. A newer visit survives that older reply, and a failed refresh keeps the known rooms. | both | D |
| `language.before-sitting` | The title and the door can be read in Korean or English before you have a name or a place, starting in the browser's language. | both | D |
| `language.only-your-screen` | Changing the language changes your screen and nobody else's. | both | |
| `name.asked-once` | Your name is asked once, when you first make or sit in a room, and this device remembers it. | both | D |
| `name.always-fits` | A name is short enough to be shown whole wherever it stands. | both | D |
| `name.one-of-each` | No two places in a room carry the same name. | both | D |
| `room.make-gives-link` | New Room puts you at a new table with the deck, and the address shown is the room's link. | both | D |
| `room.alone-shows-send` | While you are alone in a room, "Send the link" stands in the strip, without anything having to be opened. | both | |
| `room.send-answers` | "Send the link" opens the phone's share sheet, or copies the link where there is none or it fails, and says that it was copied. | both | D |
| `room.link-has-no-names` | The link and what a chat app shows for it contain no name and nothing about the people. | both | |
| `room.link-leads-to-door` | Opening a link where you have no place shows that room's door: who sits there, who is not here, and whether a place is free. | both | D |
| `room.link-leads-to-your-place` | Opening a link where this device has a place puts you straight at your place, without asking anything. | both | D |
| `room.four-places` | A room has four places and never seats a fifth person. | both | |
| `room.full-says-so` | At the door of a full room you are told the table is full and who sits there, and you see nothing of the game. | both | D |
| `place.free-is-an-outline` | Until the first hand is dealt, each free place shows the outline of the chips that will stand there. | both | |
| `place.sit-brings-300` | A new player sees 300 arrive from the case, normally 4 black, 8 red and 20 white. | both | |
| `place.case-reserves-returns` | The case keeps enough chips to pay every saved amount. If it cannot also pay a new 300, the door says so and still accepts returning names. | both | |
| `place.sit-mid-hand-waits` | Someone who sits down during a hand gets cards from the next deal, and the running hand is not changed. | both | D |
| `place.no-second-helping` | Nobody gets a second 300 from the case in one room. | both | |
| `place.take-back-when-not-here` | At the door, a place whose person is not here can be sat in under its name ("That's me"), with everything that lies there. | both | |
| `place.cards-stay-hidden` | A place taken back in another browser during a hand shows the hidden cards it was dealt before face down until the hand is over. The browser they were dealt to still shows them. | both | |
| `door.two-ways-in` | The door tells "That's me" at a named place apart from sitting down as a new person. | both | D |
| `place.newest-device-wins` | When a place is taken back, the device that held it before shows the door. | both | D |
| `place.one-person-one-place` | The same person on two tabs or devices is one place seen twice. | both | D |
| `solo.not-a-room` | Single player has no room link or room paper, nobody can join it, and the corner shows the practice scores and lets you start afresh. | both | |
| `reload.stays` | Reloading shows the same screen, with your place and everything said as it was. | both | |

## The strip and the corner

| Name | Expectation | With | |
|---|---|---|---|
| `strip.holds-what-is-about-the-table` | The word for the round, "Send the link" and the sign for the corner stand in the strip along the edge, and none of them on the cloth. | both | |
| `strip.corner-is-three-lines` | Three lines open the corner. The cross takes the same 44-pixel square. Both answer the pointer, a press and keyboard focus. | both | |
| `corner.what-it-holds` | A room's corner holds the paper, "Send the link", the order of hands, the language, and, set apart, "Fold and leave". | both | |
| `corner.solo` | The single player corner shows the scores, hand rankings, language, Start over and Leave. Leave saves the game. Only confirming Start over resets it. | both | D |
| `corner.modal` | Hand rankings and the Start over confirmation open over the scores. Cancel, Escape, a press outside, or Back returns to the scores. Reload or Forward restores the open dialog. | both | D |
| `corner.scores-and-actions` | The headings line up with their amounts. The order of hands, the language and the ways out each have their own space. | both | D |
| `corner.nothing-else` | Nothing that acts on a chip, a card or one person's place is in the corner. | both | |
| `corner.never-covers-you` | The open corner covers neither your own place nor your buttons, and what is said on the table goes on showing. | both | D |
| `corner.no-finish-for-all` | Nothing in the corner ends the room for everyone. | both | |
| `corner.no-sit-out` | Nothing offers to sit out. | both | |
| `corner.follows-history` | Browser Back closes an open corner, Forward opens it again, and reload preserves whether it is open. | both | D |

## Waiting, before a hand

| Name | Expectation | With | |
|---|---|---|---|
| `deck.lies-with-dealer` | The deck lies at the place of whoever deals, whole, the same size at every place. | both | |
| `deck.loose-means-deal` | The top card of the deck is loose only for its holder and only while dealing is the next thing to happen. | both | |
| `wait.dealer-is-lit` | While everyone waits for the dealer, the dealer's name is the lit one and nobody else has a button. | both | |
| `wait.you-deal` | When you have the deck and everyone waits for you, "You deal" stands lit where your name would be. | both | |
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
| `pick.after-landing` | While the room deals the four cards, a number key cannot take one out of the moving hand. Once they lie there you can choose two in succession. | both | D |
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
| `deal.starts-at-best-open` | Every round of cards is dealt clockwise from whoever shows the best face-up cards at that moment, also when that isn't the dealer. Suits decide a tie. | both | |
| `deal.by-pulling` | The dealer pulling the top card off the deck deals that round, the same as "Deal". Laying the carried card back on the deck deals nothing. | both | D |
| `deal.waits-for-dealer` | When the betting is done, the dealer's name is lit and the deck is loose, so everyone sees why it has stopped. | both | |
| `bet.joins-heap-at-deal` | When the next card is dealt, the chips on every bet spot go into the heap by themselves, and the heap's number grows by exactly that. | both | |
| `first.label-by-name` | A flat "1st" stands by the name of whoever starts the betting, from the card landing until the next deal or the hand ends. It goes early if the remaining hands turn face up because nobody can bet any more. | both | |
| `first.no-object` | Nothing that looks like an object marks who is first. | both | |
| `round.shows-in-cards` | Three open cards mean the first round, four the second, and a third hidden card the last. | both | |
| `round.word-in-strip` | The word for the round stands in the strip and reads as easily on a phone as on a laptop. | both | |
| `round.no-counter` | No squares, dots or other counter show the round. | both | |
| `card.last-is-hidden` | The last card lies face down, and only its owner sees it, by lifting the near edge. | both | |
| `peek.choices-stay` | Bending the near edges of your hidden cards leaves the betting buttons in their own places, drawn as before. A second finger or a key cannot say a bet while the first hand is still holding the edges. | both | D |
| `peek.puts-down-when-hidden` | When the page goes out of sight, the hidden edges settle even if the hand did not let go. Coming back leaves the same choices available and replays no earlier contact. | both | D |
| `peek.others-see-looking` | When someone lifts the edge of their hidden cards, the others see that they look and not what they see. | both | |

## Your turn

| Name | Expectation | With | |
|---|---|---|---|
| `turn.lit-line` | "Your turn" stands lit where your name would be, exactly while the table waits for your bet. | both | |
| `turn.only-betting` | "Your turn" is never shown for choosing two, dealing, or anything but betting. | both | |
| `button.each-is-sayable` | Every button is one thing you could say now: Fold, Check or Call, a bet or raise, All in. | both | |
| `button.keeps-its-place` | Fold always stands at the left, what goes on in the middle and the legal cap at the right when you can pay it exactly. Round 1 shows the maximum bet or raise in that same place, without using black chips. No button moves or grows when its words change or another one is missing. | both | D |
| `table.sideways` | Turn the phone on its side in practice. Each player still has a separate place, and all the buttons remain in reach below your cards. | both | D |
| `button.centered` | The center of the middle button is the center of the table. The keys, the words and the presence or absence of a side button do not move it. | both | |
| `place.faces-the-pile` | On a laptop the far player's name, chips and cards each sit across from you, centered over the heap. The side places are equally far from it. | both | D |
| `button.says-the-cloth` | The main button names what lies on your cloth: nothing there is "Check" or "Call 4", chips there are "Bet 6" or "Raise to 12". | both | D |
| `bet.button-uses-the-chosen-chips` | A wager button commits the stated amount using every chip already selected. If the rest cannot be counted from your stacks, a different wager is not offered in its place. | both | D |
| `bet.payment-before-press` | The button distinguishes the amount owed now from the total bet for the round. A partial call shows both the chosen amount and the rest it will take. Each arrow press adds or removes one white. In practice holding Call lifts the extra chips the press would take. Letting go elsewhere pays nothing. | both | D |
| `bet.said-goes-to-spot` | When you say a bet, the chips go from your cloth or stacks to your bet spot, and the word for it stands by them there. | both | |
| `bet.spot-holds-what-was-bet` | The chips on a bet spot are worth exactly what that person bet this round. | both | D |
| `bet.no-taking-back` | Chips on a bet spot cannot be touched by anyone. | both | |
| `bet.one-press` | One press says a bet; nothing asks you to confirm. | both | |
| `bet.round1-limits` | In round 1 the opening and every raise can at most double the pile. Count the call in the payment. Chips already paid by this player count in the pile and in their bet for the round. The table refuses any excess, black chips and All in, and gives the reason. | both |
| `bet.cap` | Chips beyond what the richest other player still in could match go back. | both | |
| `check.things-bounce` | When someone checks, their stacks and cards lift and settle twice with two knocks. Returning does not replay it; reduced motion keeps them still. | both | D |
| `check.two-raps` | Two raps with the mouse on the bare cloth in front of you say "Check", only while Check is there; taps of a finger never do. | mouse | |
| `fold.cards-stay-folded` | When someone folds, their cards lie face down and squared at their place, with "Folded" by them, until the next deal. | both | D |
| `fold.by-throwing-in` | Dragging your cards away from your place toward the middle says "Fold", and they lie folded where the model says. | both | D |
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
| `chip.keeps-entered-offer` | While you carry chips, a change to the table can withdraw the offer you chose, but cannot choose a new place or act for you. Letting go or a wobble cannot say the new act. Bringing the chips to a place again asks for a fresh offer. Letting go says the entered act only while the table can still make it. | both | |
| `chip.outline-where-it-can-go` | While you carry, the table shows where the chips would land. In practice, putting chips aside and paying them never offer two indistinguishable outlines at once. A legal payment presses the betting button before release. No boxes, zones or separate labels. | both | |
| `chip.home-shows-while-carried` | While you carry chips, the stack they came from shows their outline, also when it is now empty. | both | D |
| `chip.empty-spot-is-bare` | An emptied stack leaves a bare spot with no outline when nothing is carried. | both | D |
| `chip.back-if-nowhere` | Chips let go where nothing takes them go back to where you took them from, while they can still lie there. | both | |
| `chip.one-colour-in-fingers` | The fingers hold chips from one stack at a time; colours are mixed on the cloth. | both | D |
| `cloth.from-several-stacks` | Tap or bring chips from several stacks to your side. They form one unsaid bet. Tap one colour to return one of it. The next chip pushed into the middle pays together with the whole group. No chips leave your ownership until that payment. | both | D |
| `cloth.fixed-spots` | Each colour has one fixed spot on your cloth, no words share that ground, and nothing there moves unless you move it. Your cloth, bet spot and the heap keep their ground when someone joins. | both | |
| `cloth.only-on-turn` | The cloth takes chips only on your turn, and only chips that may be bet now. | both | D |
| `cloth.has-one-number` | The chips on your cloth show one number, their worth. | both | |
| `cloth.apart-from-bet-spot` | Your cloth and your bet spot are two places that cannot be mistaken for each other. | both | |
| `cloth.carried-as-one` | What lies on the cloth is one bet: touch it anywhere and drag, and all of it comes along, all colours, and it can go only back to your cloth, to your bet spot, to the heap, or home. | both | |
| `cloth.to-spot-says-it` | Putting the cloth's chips on your bet spot or the heap says that exact bet if it is legal. If it is too little for a call, those chips return. The Call button can bring the missing chips from your stacks. | both | |
| `cloth.empties-when-turn-ends` | When your turn ends by anything other than betting those chips, every chip on your cloth, including chips taken up from it, goes back to its stack, seen moving. | both | D |
| `unsaid.others-see-lifted` | Chips another person has taken up show as lifted on that person's own stacks, and their number does not change. | both | |
| `unsaid.untouched-by-others` | What you hold is not moved by anything another person does, unless their act needs those very chips; then yours go home first. | both | D |
| `finger.touch-brings-one` | Touching one of your stacks brings its top chip up above the fingertip, with the number 1, at once. | finger | |
| `finger.deeper-brings-more` | Running the finger down the stack brings one more chip for each chip it passes, so the fingers hold everything above the deepest point reached. | finger | |
| `finger.only-deepest-counts` | Going back up gives no chip back: only the deepest point counts, and moving up is lifting. | finger | |
| `finger.holding-still-changes-nothing` | However long the finger rests, the number of chips it holds stays the same. | finger | |
| `finger.takes-from-one-stack` | A grip takes only from the stack touched, and below its bottom chip nothing more comes. | finger | |
| `finger.tap-lays-out` | A tap on a stack lays its top chip on your cloth on your turn, and puts it back when it is not. | finger | |
| `finger.let-go-on-stack-is-back` | Several chips gripped and let go on the stack are back in the stack. | finger | |
| `finger.move-carries` | Moving the finger away from the stack carries the chips it holds. | finger | |
| `finger.wobble-is-not-a-move` | A finger that shifts less than a quarter of a chip's width has not moved. | finger | D |
| `finger.cloth-tap-gives-one-back` | A tap on a chip on your cloth sends that one chip back to the stack it came from. | finger | |
| `finger.fast-taps-all-count` | Each tap on a stack lays out one chip: five quick taps lay out five, also while the earlier ones are still moving. | finger | |
| `finger.one-hand` | While one finger is down, any other finger does nothing, and nothing zooms or scrolls. | finger | D |
| `finger.answer-is-above` | Everything that answers a touch on your stacks lies above the fingertip, never beside or below it, so either hand sees it. | finger | D |
| `finger.no-browser-gestures` | A long press opens no menu, selects no text and magnifies nothing, and no drag starts the browser's back swipe or reload. | finger | D |
| `finger.top-thing-gets-touch` | A touch takes the thing that is on top under it and never reaches through to a thing beneath. | both | D |
| `sound.stack-parts` | Pointing into your own stack makes a small chip sound once for each deliberately different grip. Wobbling, leaving the stack and redrawing the same grip are quiet. | mouse | D |
| `mouse.point-parts-stack` | Pointing into a stack parts it at that chip, with the wider gap only there and no sideways shift. | mouse | |
| `mouse.click-takes-from-there-up` | A click takes that chip and all above it to the cloth on your turn. | mouse | |
| `grip.same-rule-for-both` | With a finger as with a mouse, what you take is everything above the point you grip. | both | |
| `mouse.drag-carries` | Dragging from a stack carries that chip and all above it. | mouse | |
| `pointer.decided-per-touch` | Whether a touch is a finger or a mouse is decided each time it goes down, not once for the device. | both | D |

## Somebody else's turn

| Name | Expectation | With | |
|---|---|---|---|
| `other.one-name-lit` | Exactly one name is lit: the person the table waits for. | both | |
| `others.as-big-as-the-room-allows` | The other people's cards, numbers and chips are as big as the number of people sitting allows: with fewer people each gets more room. | both | |
| `other.bet-by-their-chips` | What someone bet this round stands on their bet spot, by their chips and not by their cards, with the word for it on it. | both | |
| `other.word-is-what-was-said` | The word on a bet is the one the person pressed: "Raise to 12" becomes "Raised to 12". | both | |
| `other.checked-by-name` | "Checked" stands by the name, and goes with the next bet or card. | both | |
| `other.you-have-no-bet-buttons` | You have no betting buttons, and your chips can still be taken up for an exchange. | both | D |
| `owe.outline-for-everyone` | After a bet or raise, everyone who still has to answer shows the outline of what they owe on their own bet spot. | both | |

## Owing

| Name | Expectation | With | |
|---|---|---|---|
| `owe.outline-on-bet-spot` | The outline of what you owe stands on your bet spot, on top of what you already put in this round. | both | |
| `owe.outline-is-exact` | The outline shows the very chips "Call" would pay, colour by colour, and its number is the number on the Call button even after you lay out chips. A prior paid bet keeps its act's word, with the additional amount marked by a plus sign. If the main action is an exchange or a payment with change, your bet spot has no exact Call outline. | both | D |
| `owe.call-one-press` | "Call 4" with nothing laid out takes exactly those chips from your stacks to your bet spot. | both | |
| `owe.short-of-a-colour` | If your chips cannot make the amount, the main button offers the exchange that makes it possible and says what for what and with whom. | both | |
| `owe.too-big-chip-is-two-acts` | Paying with a chip that is too big shows as an exchange first and then the call, in that order. | both | D |
| `owe.less-than-you-have` | From round 2, someone with fewer chips than the bet is offered "All in" with what they have. | both | |
| `owe.no-hint` | No line tells you to take chips in order to raise. | both | |

## Exchanging

| Name | Expectation | With | |
|---|---|---|---|
| `exchange.always-allowed` | You can exchange at any moment, also when it is not your turn and in the middle of a hand. | both | |
| `exchange.by-carrying` | Carrying chips onto another person's stacks, or onto the heap when it is not your turn, exchanges them with that holder. | both | |
| `exchange.both-halves-before` | While your chips are over that stack or the heap, the exact colours and counts that would come back show there as lifting off it. | both | |
| `exchange.both-halves-move` | On letting go, your chips go there and the others come back to your stacks, both seen moving. | both | |
| `exchange.from-real-chips` | The chips that come back are chips that lay in that stack or the heap. | both | |
| `exchange.not-possible-goes-back` | If that holder cannot make the amount, nothing shows there and the chips go back to your stack. | both | |
| `pile.on-turn-is-a-bet` | On your turn, chips freshly brought to the heap or your bet spot are offered as a bet. | both | |
| `pile.off-turn-is-an-exchange` | When it is not your turn, chips put on the heap are an exchange with it. | both | |
| `pile.outline-says-which` | While you carry chips over the heap, what shows there tells which it will be: your bet's outline on your bet spot, or the chips that would come back lifting off the heap. | both | D |
| `pile.keeps-the-offer` | A heap exchange already offered stays exactly that exchange through a turn change while the chips remain over it. If it cannot return the same chips now, release puts the held chips back. Leaving and entering the heap again asks for a fresh offer. | both | |
| `exchange.bet-spot-only-as-last-resort` | An exchange takes chips from a bet spot only when neither the heap nor any other person can make the change, and the bet stays worth what it was. | both | |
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
| `allin.unmatched-comes-back` | Chips nobody matched go from the bet spot straight back to their owner's stacks as soon as that round of betting is over, never by way of the heap, and with no "Won" on them. | both | |

## The end

| Name | Expectation | With | |
|---|---|---|---|
| `end.all-turn-at-once` | After the last bet all hidden cards of everyone still in turn over together. | both | |
| `end.cards-stay` | Every card stays in the place and order it lay in. | both | |
| `end.counting-cards-lifted` | In each shown hand the five cards that count are lifted and the other two are in shade. | both | |
| `end.hand-is-named` | Once every shown card lies face up, the name of each shown hand stands by its lifted cards. On an upright phone each hand name is above its cards, including yours. | both | |
| `end.read-before-chips` | No chip of the pile moves until the hands lie lifted and named. | both | |
| `end.pile-goes-whole` | The very chips of the pile go to the winner's place as one heap. | both | |
| `end.won-stays-a-heap` | The won heap lies beside the winner's stacks with "Won 136" on it until the next deal, and the winner's own stacks and their number are unchanged. | both | |
| `end.won-heap-can-be-stacked` | The winner touching the won heap stacks it onto their stacks. A chip they pull off it comes along in their fingers. Everyone sees the stacks, also after coming back. The same "Won" word stays by the winner's place until the next deal. | both | D |
| `end.split-is-several-heaps` | When more than one person takes part of the pile, each gets their own heap with their own "Won". | both | D |
| `end.folded-stays` | Folded cards and the word by them stay until the next deal. | both | |
| `end.everyone-folded` | When everyone else has folded, no cards are shown and the pile goes to the one left. | both | |
| `end.deck-goes-to-winner` | The deck moves to the winner, seen moving, after the pile. | both | |
| `end.one-press-next` | One press of "Next hand" by the winner in a room, or by you in single player, clears the cards, stacks the winnings, takes the antes and deals. | both | |
| `solo.you-start-next-hand` | After a bot wins, when "Next hand" is available, your name is lit while the deck stays with the winner. | both | D |
| `card.returns-separately` | On the next deal, the old dealt cards first gather face down in a crosswise pile near the middle, well apart from the deck. After the pile has landed, the same cards slide together onto the deck in their order. No card for the new hand leaves before they have joined the deck. | both | |
| `end.something-to-do` | At the end everyone can tell whether they have to do something, and the one who has to has a button. | both | |

## Out of chips

| Name | Expectation | With | |
|---|---|---|---|
| `out.outline-of-a-stack` | A player with no chips has a count of 0 and bare cloth. Only chips someone can lend and is carrying have an outline there. | both | |
| `out.name-not-grey` | The name of someone out of chips looks like every other name. | both | |
| `out.lend-by-carrying` | A player outside the hand can lend chips by carrying them to someone else outside the hand who has none. | both | |
| `out.lender-keeps-some` | If you carry every chip you have, no loan is possible. The other place stays bare and dropping there returns the chips. | both | |
| `out.not-dealt-in` | Someone with no chips gets no cards and puts in no ante. | both | |
| `out.one-has-everything` | When one person has every chip, they can lend chips to the others or choose "Start over", and no sentence says who has everything. | both | |
| `out.no-case` | Nothing brings chips from the case to someone who is out. | both | |

## Leaving

| Name | Expectation | With | |
|---|---|---|---|
| `leave.goes-to-title` | "Fold and leave" in a room and "Leave" in single player show the title in one press. Single player keeps the game for the next visit. With the corner closed, browser Back goes to the title from a room and to the previous page from single player. | both | |
| `leave.fold-and-leave-folds` | "Fold and leave" lays down your cards if you hold any and are not all in, and moves nothing else. | both | |
| `leave.moves-nothing` | The browser's back, closing the page and losing the connection fold nothing, move no chip and no card, and keep your place under your name. | both | |
| `leave.others-see-away` | The others see "Away" by your name, and nothing of yours is dimmed or moved. | both | D |
| `leave.back-is-dealt-in` | Coming back puts you in your place, and you get cards from the next deal. | both | |
| `leave.last-one-changes-nothing` | When the last person leaves, every place and every chip stays as it is. | both | D |
| `away.not-dealt-in` | Someone who is not here when a hand is dealt gets no cards and puts in no ante. | both | D |
| `away.mid-hand` | When the table waits for someone not here, the others can go on without them with two taps. | both | |
| `away.deck-moves-on` | If the person not here has the deck, between hands it lies with the next person clockwise, and during a hand anyone still in can deal. | both | |
| `free.at-their-place` | Freeing a place is offered at the place of someone who is not here, to anyone at the table, only while that person holds no cards. | both | D |
| `free.current-place` | A delayed Free or Not me request cannot affect a different place or a new absence. Look at the changed room before choosing again. | both | |
| `place.not-me-keeps-the-person` | Not me releases this device's place. The person and their paper stay unless the device just entered a new, unused name. That mistake sends its original chips back to the case. | both | |
| `free.chips-to-case` | Freeing exchanges that person's small chips for big ones with the others, both halves seen, and then their stacks go to the case. | both | |
| `free.line-stays` | After a place is freed, that person's line is still on the paper, with what they got up with. | both | D |
| `free.back-with-what-they-had` | Someone whose place was freed and who sits down again gets what they got up with, and their line goes on. | both | D |
| `free.newcomer-is-new` | Someone who sits where another person sat gets their own name, their own line and 300, and nothing of the other's. | both | D |
| `door.updates-by-itself` | Someone waiting at the door of a full room sees a place become free without reloading. | both | D |
| `back.from-door-is-title` | The browser's back from a door shows the title. | both | D |
| `room.outlives-leaving` | The link keeps working whoever has left. | both | D |

## The paper and sealing

| Name | Expectation | With | |
|---|---|---|---|
| `chips.table-equals-case` | In an open room the chips on the table are 300 for each line on the paper, less what went back to the case for freed places. | both | |
| `paper.adds-up-to-zero` | Between hands, and for good once the room is sealed, the ups and downs on the paper add up to zero. | both | |
| `paper.one-line-each` | Each person who sat down in the room has exactly one line, also if they left, were freed, or changed device. | both | D |
| `paper.line-says` | A line says the name, whether they are here, what they have now or got up with, what they lent or borrowed, and how far they are up or down. | both | D |
| `paper.writes-itself` | Nobody types, counts or confirms anything for the paper. | both | |
| `paper.live-in-corner` | The paper stands in the corner as long as the room is open and is right at every moment. | both | D |
| `paper.this-room-only` | The paper shows this room and nothing from any other. | both | |
| `paper.nobody-owes` | Nothing on the paper says one person owes another; a loan shows on both lines and in up or down. | both | D |
| `paper.same-for-everyone` | Everyone in the room reads the same paper. | both | D |
| `lend.never-handed-back` | Nothing offers to hand borrowed chips back during play; a loan is settled on the paper when the room is sealed. | both | |
| `early.chips-stay` | The chips of someone who went early stay at their place until somebody new needs it. | both | |
| `seal.after-one-hour-empty` | A room where nobody has been for one hour is sealed by itself. | both | |
| `seal.midnight-means-nothing` | A room that runs past midnight is one room and one paper. | both | D |
| `seal.unfinished-hand-given-back` | A hand still running when the room is sealed is given back first: everyone takes back what they put in. | both | |
| `seal.counts-and-settles` | At sealing every chip is counted onto its owner's line and goes to the case, and each line shows its final up or down with borrowing settled. | both | |
| `seal.start-over-when-one-has-all` | While one person has every chip on the table, everyone here has "Start over". The other stacks are bare until someone carries chips they can lend. | both | |
| `seal.start-over-seals` | "Start over" seals the room with one press. | both | |
| `seal.start-over-not-otherwise` | "Start over" is not there while a second person has a chip, also one who is not here. | both | D |
| `seal.no-other-way` | Nothing else seals a room: no other button, no leaving, no midnight. | both | |
| `room.sealed-stays-as-it-ended` | A sealed room never changes again: its link shows the paper as it was sealed, to anyone, every time. | both | |
| `room.sealed-leads-to-one-next-room` | A sealed room offers one way on, and everyone who takes it lands in the same new room, with its own paper and 300 for each who sits down. | both | |
| `room.sealed-shows-to-those-there` | People who are at the table when it is sealed see how it ended and go on to the next room by their own tap. | both | D |
| `room.rooms-are-separate` | Nothing done in one room shows in or changes another. | both | |
| `name.can-be-put-right` | A wrong name can be put right at your own place, and your line keeps going. | both | D |
| `place.wrong-person-steps-out` | Someone who took a place that is not theirs can step out again, and the place waits for its person as it was. | both | D |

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
| `lost.yours-stay` | While your connection is lost, what you hold and what lies on your cloth or in your two spots does not move. | both | |
| `lost.nothing-to-say` | While your connection is lost, no button is there. | both | D |
| `lost.says-so-plainly` | Your screen says in a few plain words that the table cannot be reached, and stops saying it when it can. | both | D |
| `lost.others-see-away` | After a few seconds the others see "Away" by your name, your lifted chips settle on your stacks, and nothing else of yours changes. | both | D |
| `lost.go-on-without` | When the table waits for someone away, the others can go on with two taps: a check if checking is free, a fold if not, and a fold while choosing two. | both | |
| `lost.anyone-can-deal` | If the dealer is away, anyone still in the hand can deal. | both | |
| `lost.back-in-your-place` | When the connection returns you are in your place with the table as it now is, and if it is still your turn your cloth is as you left it. | both | |
| `lost.went-on-means-turn-ended` | If the others went on without you, your cloth's chips go back to your stacks as at any end of turn. | both | D |
| `lost.said-once` | Something said just as the connection dropped happens once or not at all, and the table shows which when you are back. Letting go of held chips while the table cannot be reached says nothing. | both | D |
