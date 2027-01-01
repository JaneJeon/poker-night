# The rules

Seven card poker the way one family plays it at home. `src/engine.ts` is the truth; this page says the same in words. If the two ever differ, the engine is right and this page needs fixing.

## The house rules

| Rule | How it goes |
|---|---|
| Chips | Black, red and white. 1 red = 10 white, 1 black = 5 red. Everything is counted in whites. |
| What you start with | 4 black, 8 red and 20 white: 300. |
| Ante | 1 white each, every hand. |
| The deal | Four cards each, face down. You look at them, choose two, and turn those two face up. Everyone does this in their own time. Once shown, there is no taking back. |
| Round 1 | One more card each, face up, dealt clockwise from whoever shows the best two cards. Then the best face-up hand bets first, and the betting goes clockwise from there. |
| Round 1 limits | The first bet is at most the worth of all chips already in the middle, including everyone’s ante. A raise may still be any size within the other limits while the call’s part in the new pile limit is unsettled. No black chips go in, and nobody goes all in. |
| Round 2 | One more card each, face up, dealt clockwise from the best face-up hand. Any size of bet. Black chips and all in are allowed. |
| Round 3 | One more card each, face down, dealt clockwise from the best face-up hand. No limit. |
| Best face-up hand | Four of a kind, three of a kind, two pair, pair, high card. Straights and flushes cannot count with four cards. If two are the same, the suit decides. |
| Who wins | The best five of your seven cards. |
| Suits | Spade, diamond, heart, club, strongest first. They only decide when two hands are the same all the way down. Then the suit of the leading card decides: the pair, the top of the straight, the highest card. So there is never a tie. |
| A-2-3-4-5 | The lowest straight. |
| Dealer | Whoever won the last hand. The same person deals every card of a hand, also after folding. |
| Changing chips | Always allowed at those rates, also in the middle of a hand. You exchange with another person, or with the pile. Nobody is worth more or less afterwards. |
| Chips are real | Nothing makes chips and nothing destroys them. They are in somebody's stacks or in the pile. The winner gets the very chips that are in the pile. |
| Out of chips | Somebody lends you some. There is no second helping from the case. |
| Showing off | Nobody shows their cards after everyone else has folded. |
| Time | No time limits. People talk it out. |

## What the app does where the house rules say nothing

| Question | What happens |
|---|---|
| Who puts the antes in? | One press of "Next hand" by whoever has the deck: every player's white goes in and the cards come. Someone with chips but no white has one exchanged for them first. |
| Who deals the very first hand? | Whoever starts it. |
| The winner has left, or is out of chips. Who deals? | The next person clockwise. During a hand, if the dealer's phone is gone, anyone still playing can deal. |
| Smallest raise | 1 white more than the bet. |
| Calling and raising | As many chips as the call is a call. More is a raise. Nothing counts until you say it with the button. |
| Not the right chips for a call | The main button offers to exchange one chip first and says what for what. A chip that is too big also works if the pile can give the change. |
| Can I bet more than the others have? | No. The most you can bet is what the richest other player still in could match. |
| "Nobody goes all in" in round 1 | Nobody can bet more than the player with the fewest chips could call and still keep one. |
| "No black" in round 1, when nobody can change a black any more | Then only the reds and whites you have can go in. |
| Someone has fewer chips than the bet (round 2 and 3) | They put in what they have and are all in. They can win from each person only as much as they put in themselves. The rest is a side pot for the others. |
| Chips nobody matched | Go straight back to whoever bet them as soon as that round of betting is over, from where they stand. They never join the pile. |
| Everyone is all in, or only one person still has chips | Every card is turned face up. The dealer still deals the cards to come, one round at a time. |
| The end | After the last bet, everybody's cards turn over at once. The winner has the chips at once. The cards stay to be looked at until the next deal. |
| Everyone else folded | The one left wins. No cards are shown. |
| Splitting a pile, or giving chips back | The amount is counted out of the pile. If the chips there cannot make it, one is exchanged for the receiver first. |
| Who deals after a side pot? | Whoever had the best hand, even if someone else took more chips. |
| Lending | Only to someone who has no chips at all. Not by or to someone who is still in a hand. You cannot lend everything you have. The scores remember who lent what. |
| Sitting down later | A new person gets 300 only if the case can still pay everyone who got up. The colours can vary with what is left and the change the table needs. A returning player gets the amount on their line. |
| Leaving | Your place and your chips stay, and the link brings you back. Going back, closing the page and a dead phone lay down nothing. "Fold and leave" in the menu lays down your cards if you hold any; what you put in stays in the pile, and if you are all in your cards stay in the hand. Chips of someone who went early stay where they are until somebody new needs the place. |
| Looking at your hidden cards | Lift the near edge. The others see that you are looking, not what you see. |
| Someone's phone has dropped off | After a few seconds the others can go on without them, with two taps. That is a check if checking is free, and a fold if not. While choosing two, it is a fold. |
| Someone takes their place back in another browser during a hand | They play on at once. The hidden cards they had already been dealt stay face down there until the hand is over, because anybody with the link could say "that's me". The browser they were dealt to still shows them. Whoever had not chosen their two yet cannot choose, and the others can go on without them at once. |
| A hand nobody came back to | Everyone takes back what they put in. |
| All four places are taken, somebody new comes, and one of the four is not there | Anyone at the table can free that place, as long as its person holds no cards. Their small chips are first exchanged for big ones with the others, because the table needs the small ones. Then their chips are counted, written down and put in the case. If somebody with the same name sits down again, they get exactly that back, not a new 300. The table goes by the name alone. |
| Someone else sits in a place another person had | They are a new person: their own name, 300 from the case. They never get the other person's chips or score. |
| The scores | One line each for this room: took 300, lent or borrowed, has now or got up with. Up or down is what you have, plus what you lent, less 300. Nobody writes it, and nobody hands borrowed chips back during play. One room never touches another. |
| The room is sealed | After one hour with nobody there, or by "Start over", which is only offered while one person has every chip. A hand still running is given back. Every chip is counted and goes back to the case, borrowing is settled, and from then on nothing in the room can change. Its link shows how it ended and leads to one new room, the same for everyone, where each person who sits down gets 300. |
| How many people | Two to four. |
| Single player | The same rules, against three bots. You choose when the next hand starts. The winner still deals. |
