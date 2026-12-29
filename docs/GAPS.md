# Where the app breaks the model

The model is `MODEL.md`. L and P numbers are the stills that `test/moments.ts` and `test/moments.mjs` make: L is the laptop, P is the phone in Korean. This list was made from the stills of 29 December; things fixed since stay listed until someone has looked at a new still.

Ranked by how badly a person would be misled. L = laptop picture, P = phone picture, "code" = src/client.ts line.
I only saw stills. Anything about movement is listed at the end as not checked.

**Do first: 1, 2, 3, 4, 5.**

Updated 29 December after decisions on the coin, the word "Exchange", the end of a hand and staging. Closed: the brass marker (gone), the four cards below the laptop edge (a still taken before they rise; to be confirmed once), Fold beside Check (wanted: you can leave without showing your cards).

---

### 1. Someone is out of chips and the evening stops
- **Where:** L19, P19, L20, P20. Code 439–440, 384.
- **Expects:** something to do. At home someone slides chips over.
- **Gets:** L19: "Dad has every chip" and no button. Nothing on Dad's screen says he can carry chips to anyone. L20: one dashed white chip under "Out of chips". It stands in the spot where chips owed to the pile always stand, so it reads "Sis owes 1". When everyone is out, there is no outline at all.
- **Should be:** an outline of a stack where that person's stacks stood. Same sign as everywhere: chips are awaited here. Anyone with chips can carry some onto it. No sentence needed.
- Also: the Korean line "Dad 칩을 다 땄어요" has no particle after the name. It reads as "won all of Dad's chips", the opposite. Have a native speaker check.


### 2. The three small squares
- **Where:** L6–13, L16–18, L20–21, same on phone. Code 404.
- **Expects:** card-shaped boxes are cards. An empty box is the outline sign: something is expected here.
- **Gets:** a counter to decode. Is one filled square "one done" or "in the first"? The word beside it says the same thing again. The person it's for found it the most confusing thing on the table.
- **Should be:** gone. The round shows in the cards: three up, four up, third hidden card. If more is wanted, show the cards still to come as outlines in your own row only. That sign is already known to work.


### 3. Short of whites: wrong hint, and the phone button is broken
- **Where:** L17, P17. Code 407, 461, 463.
- **Expects:** to call 4.
- **Gets:** the line says "Take chips to raise", the button says "Change red → 10 white" (now "Exchange", with both sides shown at once: check that the still shows from whom), and there is no Call. The button does not say who the whites come from. On the phone the word "바꾸기" spills out of the button over the Fold button, and the white chip hangs outside it on the right.
- **Should be:** no hint here. The button fits its box. It shows whose whites: an outline of ten whites lifting off that person's stack, or off the pile, while the button is there.


### 4. The unit ring reads as a zero
- **Where:** every number. L3 "4○", L7 "Bet 4○", P8.
- **Expects:** "4o" is 40.
- **Gets:** a small blue ring that has to be learned. The Change button uses a real chip picture for the same idea, so there are two symbols for "whites".
- **Should be:** one symbol: the small white chip as drawn on the table, with its edge marks. Or leave the unit off where the number stands on top of chips.


### 5. The end of a hand does not tell the story to someone coming back
- **Where:** L14, P14, L15.
- **Expects:** who was in, who won, how much, what now.
- **Gets:** the winner's stacks become one long smear of chips (605). The pot and what they had before cannot be told apart. On the phone the cards lie on top of it. "Folded" has gone from Sis, who now looks as if never dealt in. "Won 455○" is the only trace of the pot.
- **Should be:** the winner's stacks stay as they were. The pile lies beside them as the heap it was, until the next deal. "Folded" stays until then.

- Also the same kind as sorting cards: the app rearranges the winner's chips by itself. And code 490 reorders your own hidden cards when the last one comes.

### 6. Shade and grey still mean three things
- **Where:** L19, P19, L20 and the end of any hand. Styles `.absent`, `.told .spare`, `.lost`, hint text.
- **Settled on 29 December:** nothing is raised or named during play. At the end nothing is sorted. Only the winner's deciding cards move up, everything else stays where it lay, in shade. So "lifted" is no longer a gap, as long as it is used for nothing else during play but a thing being held.
- **What is left:** shade now means "these cards did not win". Grey is also the name of someone out of chips, and the hint line. In L19 three people have grey names and shaded cards for two different reasons.
- **Should be:** shade for cards only. Someone out of chips is told by having no stacks, not by a grey name. Check too that the last hidden card, which lies askew when new, does not read as raised.

### 7. A lit name also means "just did something"
- **Where:** code 363 (`if (h.just) return [h.just.id]`).
- **Expects:** lit = we are waiting for them.
- **Gets:** right after someone acts, their name is the lit one.
- **Should be:** nobody is lit while something is moving. What they did is told by their word and by the chips.


### 8. The door is a picture
- **Where:** code 248–264, 514. No still of it.
- **Expects:** chips and a deck in an open case can be touched.
- **Gets:** a drawing. Nothing responds. It is the first screen, so it teaches "these are pictures".
- **Should be:** the same chips and deck as on the table. Lift a chip and it comes, let go and it drops back. Lift the top card edge. No words about it. Also: the case shows blue and green chips and the table has none. Fine if that is how they play at home. Check.


### 9. The new "1st" label (check, I have not seen it)
- **Settled:** the coin is gone. Nobody at their table knows a dealer button. "First" is a flat label by the name.
- **Check three things:** its edge is a plain line, not the dashed outline, which means "a thing is expected here". It is in the same spot for you as for the others. It is simply absent when nobody starts, and does not rest in the middle or in the menu row.

### 10. The deck leaves the screen and changes size
- **Where:** L15 (deck cut off at the left edge when the left seat deals). L9 against L10 and L13 (deck is bigger when Dad has fewer stacks).
- **Should be:** one size, always fully on the cloth.


### 11. Sentences that explain
- **Where:** "Take chips to bet / raise" (L8, L12, L16, L21). "Dad deals" (L1, L15). "카드 돌리는 건 Dad 차례예요" (P1, P15). "칩을 집으면 레이즈" (P8).
- **Expects:** nothing. A lit name and a loose deck already say who deals.
- **Should be:** drop "X deals": it repeats two signs. The chip hint is how the app works, not table talk. If people do not find raising, that is a fault in how the chips look, and belongs on the parts page.


### 12. Korean words
- "베팅" is two things on one screen: the act ("베팅 4") and the round ("첫 베팅"). P8.
- You say "4 받고 8 더" on the button, and afterwards the table says "레이즈 12". The word after should be the word said.
- "내 차례" is you speaking. "두 장 고르세요" is the app speaking to you. Pick one voice.
- Dealing is still called a "차례" ("카드 돌릴 차례"), the same word as the betting turn. English was fixed, Korean was not.
- "칩 없음" is a label, not something anyone says.
- All of these need one native reader.


### 13. Words and numbers on top of things
- P19: "땄어요" is printed over "1200". L18, L13: the pile covers the top of its own number. P3: your four cards cover your stacks and their number. P14: cards cover the chips.
- **Should be:** a word or number never overlaps a thing or another word.


### 14. Three kinds of button
- L12, L13: Fold is dark, Check is cream with blue bars, All in is white with a blue line.
- **Expects:** a different look means a different kind of act.
- **Should be:** say what each look means, or use one.


### 15. Buttons drawn as slabs lying on the cloth
- **Where:** every button, L2, L8, L12. They have a thick edge and a drop shadow like the chips.
- **Expects:** by the rule that came out of the coin, what looks solid is a thing from their table.
- **Should be:** ask. The labels so far have read as labels, so this may be fine. If not, flatten them.

### 16. Words with no thing to label
- **Where:** "Folded" (the cards are gone), "Out of chips" (the stacks are gone), "Won 455" (the heap has melted into the stacks), "Round 1" (nothing).
- **Expects:** a word points at something.
- **Should be:** see the word table in `MODEL.md`. Folded cards lie face down where they were. An outline stands for missing stacks. The winner's heap stays a heap. The round word goes.

### 17. Bets on the phone
- The model says a bet is in the pile at once, on its owner's side. The phone has the others in rows and the pile has no sides. Keeping bets in each person's row brings back chips that are neither with the person nor in the pile, and the pile's number then either leaves them out or counts chips that are not there. Make one phone still of each way and show it before building.

---

## Added 29 December, when dragging was found buggy on the live site

- While choosing two, the cards left in your hand slide back to the centre when one leaves (code 499, `i - (l.length - 1) / 2`). Same fault as the staging area re-centring: things moving that nobody moved.
- After the move to a drag library: check on the parts page, on a phone, that taking from the top, sliding down for more, "over your own stacks means back" and the outlines at the pile and on other people's stacks all still work. Then on the live site.
- One number per group of chips. If the carried chips and their spot both show a number, say which is which or drop one.

## Added 29 December: a bet has nothing to point at

- For the others, "Bet 1" is a word with no chips behind it, and the outline of what someone owes stands in front of them, where no chip ever lies. Model now: a bet stands on its owner's side of the pile until the next card, and the outline stands in that same spot. The phone layout is the weak part. Make one still of each (laptop, phone) and show it before building.

## Not checked, because stills cannot show it

Each needs two frames, before and after, not a film.

- Do the hands lie readable before the pile moves to the winner?
- Where do a folded person's cards go? They should go to the dealer, not vanish.
- When Space changes a chip, do the chips travel from a real stack or the pile?
- While carrying chips, is the "can land here" sign on the place itself, with no separate label and no boxes?
- Does anything show that someone else has lifted chips and not yet said?
