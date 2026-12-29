# Working on Poker night

A private card table for one family. They play their own seven card poker at home with real chips and cards, and this lets them play it online. Up to four people, Korean or English, plus single player against bots.

The whole design rests on one idea: **the family already knows what a chip, a card and a deck will do. The app is right when what happens is what they expected, and nothing had to be explained.** Almost every mistake made so far broke that idea. Most were made by someone who went to the code first.

## Read in this order

1. `MODEL.md`: what lies on the table, what people expect of each thing, the four signs, every word and the thing it labels. **Read it before any code.** Code read first makes you think in data, and the people at the table think in things.
2. `RULES.md`: the house rules.
3. `docs/GAPS.md`: what is known to be wrong, worst first.
4. `docs/CRITIQUE.md`: how to judge a design here.
5. `docs/PROCESS.md`: how to work so the same mistakes do not come back.
6. `docs/IMPLEMENTATION.md`, then `src/`.

## The loop for any change

1. **Someone says something.** Write one line: which expectation broke. A thing, a sign, a word, or a moment?
2. **Model first.** Either the model already says it (the app breaks the model: add it to `docs/GAPS.md`) or the model is wrong or silent (change `MODEL.md` before anything else).
3. **Which kind is it?** The kinds are in `docs/PROCESS.md`. What was pointed at is one example of something wider: look for it in the stills of every situation, on the laptop and on the phone.
4. **Decide on paper or on a still**, not in code. If it changes how something looks or lies, show a still before building.
5. **Build the smallest thing.** How a part feels is tried on the parts page (`test/part.ts`) first.
6. **Check, cheapest first**: `bun test`, stills of every moment, a fresh reader, the drag test, whole hands. See `docs/CRITIQUE.md`.
7. **Open a pull request and answer what it asks.** A check reads the change and asks for what's missing. The lines for the answers are in the template.
8. **Look at it live.** Done means live and seen.

## Never

- Never draw something as a solid object unless it lies on the family's real table. Chips, cards and the deck do. A dealer button does not.
- Never make or destroy a chip. Never let a thing appear, vanish, change size, or move without someone having moved it.
- Never reorder cards, and never mark or name anything in a hand while it is being played.
- Never add a word that explains the app. A word is a label on a thing that lies there, or something a person at the table would say.
- Never add a fifth sign, a setting, a time limit, or a sound a table does not make.
- Never fix only the place that was pointed at.
- Never state a cause you have not shown. Measure first.
- Never write your own version of something a maintained library does, without looking first and saying so.
- Never say done about something that is not live.
- Never write the table's link, key or address, or anything about the family, into this repository. It is public.

## Where things are

| | |
|---|---|
| `src/engine.ts` | the rules, and the truth about them |
| `src/server.ts` | the table server |
| `src/client.ts`, `src/page.ts` | everything in the browser |
| `src/bot.ts` | the practice players |
| `lib/`, `art/` | the drag library; cards, sounds, pictures |
| `test/` | rule tests, stills, the parts page, drag and play checks |
| `README.md` | how to run, test and put live |
