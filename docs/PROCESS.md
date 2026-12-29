# How a mistake is kept from coming back

`docs/CRITIQUE.md` says how to judge the table. This page says what makes sure that every change is judged, in every situation, and how anyone would notice if that stopped.

## Why a rule needs something that holds it

**A rule that's only written down doesn't act.** `MODEL.md` said that who starts is not a thing and gets no mark of its own. Two hours later there was a brass coin for it on the table. Nothing had compared the two. The rule that chips are never made has held, because `src/engine.ts` has no way to make one.

**Whoever builds a thing looks where they were thinking.** The moments picked by hand had four people, all of them there, on a laptop with a mouse. That's how the work was imagined, so the check had the same gaps as the work. Nobody had seen somebody alone at the table, a lost line, or the deck in your hands after you've folded.

So the rules below are held by something that runs by itself, and what it looks at is generated wherever that's possible.

## The kinds of mistake

When something is wrong, say which kind it is. A new kind gets a name and a row here.

| Kind | What it is | What catches it by itself | What that doesn't see |
|---|---|---|---|
| `mark` | Something is drawn that isn't on a real table, or has to be learned: a coin, squares for the round, zones while dragging | `test/asked.ts` asks what every new look and button is | Whether the answer is a good one. An old look that gets a second meaning |
| `hand` | A thing does what no thing can do: comes from nowhere, turns twice, is taken from the middle | `test/engine.test.ts` counts every chip after every step | Where chips and cards go on the screen |
| `moment` | Nobody stood in that moment: what just happened, what now, whose turn, in which order | `test/situations.test.ts` makes sure there's a still of every situation | What the still says to a person. Somebody has to look |
| `situation` | Right where it was tried, wrong on another device, with other people there, with a finger | `test/changed.ts` notices a change on one device only. `test/fit.mjs` measures every situation on every screen, and lets no fault through that isn't in `test/known.txt` | Whether both are good. Anything about a finger |
| `lost` | It was right before | `test/asked.ts` asks about every check, named expectation and thing to keep that's gone. The stills before and after are on every pull request | A thing that's gone from the stills and has no name |
| `likeness` | It doesn't look, sound or read like the real one: chips, cloth, Korean | Nothing. A person with the photographs, or somebody whose language it is | |

## The rules

`test/process.test.ts` fails if a rule names nothing that holds it, or if more than three are held by a person.

| Rule | Held by |
|---|---|
| What people see or do changes together with `MODEL.md` or `docs/EXPECTATIONS.md`, or the pull request says where they already say it | `test/asked.ts` |
| Something new on the screen says which thing, sign, label or button it is | `test/asked.ts` |
| What's taken out has something that looks after it now | `test/asked.ts` |
| A repair of something a person had to point out changes something that runs by itself | `test/asked.ts` |
| What's true on one device is done on the other | `test/changed.ts` |
| The table is judged in every situation that can happen | `test/situations.test.ts` |
| Everything goes in through a pull request, and what's live is the newest version and passed its checks | `test/watch.ts` |
| Every rule here is held by something | `test/process.test.ts` |
| Something new to look at is shown as a still before it's built | A person |
| Before anything is called done, somebody with no history looks at the stills (`docs/CRITIQUE.md`) | A person |

**When a check has to change**, first ask if the mistake can be made impossible by how the code is built. If not, generate the cases. Add a case by hand only when neither works. If something was wrong in a situation that has no still, add the missing question to `QUESTIONS` in `test/situations.ts`, and all the stills that follow from it come by themselves.

## How the checks are checked

Every pull request that repairs something says who found it. If it was a person, it also says which kind it is, and why the check for that kind missed it. Once an hour `test/watch.ts` counts who found the last twenty, and how many were of a kind that's in the table above.

If a person has to point out the same kind for the third time in two weeks, the check is at the wrong level. The watch then keeps an issue open that says so. The next repair of that kind changes how the thing is built or which cases are generated, not the one case.

This can stop working in four ways.

- **The watch doesn't run.** Every pull request asks when it last did, and fails after two days.
- **Things go in around the questions.** The watch lists every version without a pull request, and every one that went in with questions left to answer.
- **The questions go soft.** `test/asked.test.ts` asks them about changes that really let something through. They have to catch those every time.
- **Nobody writes down what a person noticed.** From here that looks the same as success. Only the people who play can tell the difference, so ask them now and then whether the count is right.

## What nothing here catches

- An answer that's only there to get past the question.
- A model that's wrong. The checks hold the app to `MODEL.md`, and not `MODEL.md` to a kitchen table.
- A decision whose reasons have changed. Write the reasons in its issue, so that somebody can see when they're gone.
- A situation that differs in something `QUESTIONS` doesn't ask about, such as a dark room, large text, or two people on one phone.
