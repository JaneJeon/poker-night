# How to work on this so the same mistakes do not come back

Second order. `docs/CRITIQUE.md` says how to judge the table. This page says how to notice when that judging is failing, and what to do about it. It was written after two days in which the person it's for had to find nearly every fault themselves.

## The mistakes that repeat

There are three kinds. When something is reported, first say which kind it is.

**A. Something that is not a thing gets drawn as one, or gets its own mark.**
An object for "change". A spotlight. Boxes with labels beside them. Squares for the round. A coin for who starts.
What they share: a new fact came up and got a new mark. Nobody asked which thing already on the table shows it.

**B. A thing does something no thing can do.**
Chips from nowhere. Cards whose faces show while backs are being dealt. Cards laid face down and then flipped. Taking from the middle of a stack. A deck off the screen. A place that moves.
What they share: it was built from what the program knows (a number changed) and not from what a hand did (who moved what, from where).

**C. A moment was never looked at as a moment.**
Two presses to start. A still screen with nothing to do. Chips moving before anyone knows who won. Out of chips and no way on. "Your turn" for a dealer who had folded.
What they share: the actions were designed. The still table between actions was not.

Under all three: we looked from inside the program. The people it's for look from the kitchen table.

## What let them through

- **The sentence got fixed, not what was under it.** One place was named. The same fault stayed in three others.
- **The work was checked by whoever made it.** If you know what a mark means, it looks clear. Readers were also given captions and the intent, so they were not fresh either.
- **Real objects were drawn from a general idea of them.** "Poker chips" became shiny stock chips. The real ones are matte. The photographs were there the whole time. The same happened with the cards.
- **Slow checks were used for cheap questions.** Whole hands were filmed to find what one still, or one question, would have found. This was pointed out, a faster way was promised, and the old habit came back the next day.
- **"Done" was said about things nobody else could see.** The fix was only in the working files.
- **A cause was stated without being shown.** A dragging fault was blamed on the browser before anything was measured. It was the layout.
- **Something was written by hand that a maintained library does.** Dragging was hand-built, with the faults that come from that. Nobody had looked for a library, and nobody said so.
- **Tests ran on the source and not on the file that ships.** Joining the server files let one function silently replace another of the same name, and a button did nothing while every test passed.
- **Only one browser was looked at.** Phones mostly run WebKit, which laid things out differently.
- **What worked was not written down, so it got lost.** An outline that had been praised disappeared in a later change.
- **The model was written once and then left.** It listed checks that were no longer being run and rules that had changed.
- **Nobody kept track of what had been asked and not yet answered.** An answer lay finished and unsent for twenty minutes until it was asked for again.

## Why earlier improvements did not stick

Several times a better way of working was promised and then not kept. The reasons:

- **They were promises held in the same head that was busy building.** With twenty things open, the old habit wins.
- **They added work beside the old way.** The old way stayed there and stayed cheaper.
- **A skipped step left no trace.** So only the person it's for noticed, and late.
- **The fix to the process was itself a surface fix.** "Improve the process" was answered with one more step. Nobody asked what had let the fault through.

So the rule for rules: **a way of working must sit in the path the work already takes, and must leave a trace when it is done.** If it needs willpower, it is the wrong rule.

## The rules now

Few on purpose. Each says how you would notice it is being skipped.

| Rule                                                                                                                                                                                                                                                                            | You'd notice it's skipped when                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **The model changes first.** Every correction from outside becomes a line in `MODEL.md` or `docs/GAPS.md` before any code changes.                                                                                                                                              | A change to `src/` arrives with no change to either file           |
| **Sweep.** Every fix names at least two other places where the same break was looked for.                                                                                                                                                                                       | A fix has no "also checked" line                                   |
| **Someone keeps the model who does not write the code.** With more than one agent, one of them only keeps `MODEL.md` and answers each correction with: what is under it, where else it applies, what must not change, and whether it is a repeat.                               | The builder is deciding what a remark means                        |
| **Fresh eyes before "done".** Stills without captions go to a reader with no history (`docs/CRITIQUE.md`).                                                                                                                                                                      | The report has no line saying what a newcomer took it for          |
| **Cheap before slow.** Paper, then a still, then the parts page, then whole hands.                                                                                                                                                                                              | Whole hands are being played to answer a question about one moment |
| **Done means live and seen there.** Every claim of done names where it can be seen.                                                                                                                                                                                             | A claim with no place to look                                      |
| **A cause is shown, not guessed.** Before saying why something is broken, measure it or reproduce it. Say "I have not checked" otherwise.                                                                                                                                       | A sentence that starts "it's probably" followed by a fix           |
| **Library first.** Before writing something general (dragging, sockets, animation), look for a maintained library. If you write your own anyway, say that you looked and why. When swapping one in, compare the feel before and after on the parts page: it must not get worse. | A new general-purpose helper with no note                          |
| **Open requests are written down where the asker can see them.** Every question or request that is not answered at once is a line on a task list.                                                                                                                               | Someone asks "where is the answer to…"                             |

## Telling a repeat from something new

When a correction comes in:

1. Which of A, B or C is it? If it fits, it is a repeat, however new the example looks.
2. A repeat means a rule above should have caught it. Say which. Then change that rule or remove it. **Do not add a rule on top.**
3. If it fits none, it is new. Then the model is missing an idea. Add it to `MODEL.md`, and add the kind here.

Things the person it's for says out loud are a sample, not the whole. They also drop things without comment. So each remark is the tip of something: ask what one thing would have made it unnecessary to say.

When two things they have said pull against each other, do not pick one quietly. Say what each was really about, find what satisfies both, and show a still. Example: "a bet needs chips you can see" pulled against "a chip is with a person or in the pile, never in between". The answer was chips that are in the pile at once but stand on their owner's side of it.

## How to notice the critique itself is failing

- The same kind of fault is found from outside twice. Then the checks are not looking for it. Change a check, do not just fix the fault.
- A fresh reader's answers match the intent every time. Then the reader was told too much, or is not fresh.
- All tests pass and something is plainly wrong on the live table. Then a test is running on the wrong thing, or nothing tests that at all. Add the check where the fault was, on the file that ships.
- Faults are being found in pixels while faults in things and places are still open. Then the order in `docs/CRITIQUE.md` is not being followed.
- A document here says something the app no longer does. Fix the document in the same change, or it will be built back.

## When to remove a rule

- It has been skipped twice without anyone noticing. It leaves no trace, so it does not work.
- It has caught nothing for a long time and costs time on every change.
- A check now does it by itself.

Keep the list above short. A new rule replaces an old one.

## Working habits that cost the most when missing

- **Version history from the first command.** A large file was once edited by script with no history, and working code was lost.
- **Look at the real thing before drawing it.** Open the photographs. Write down what is there, including the surface finish and what is absent. Afterwards put the drawing beside the photograph at the same size.
- **When one thing is corrected, list everything else made the same way and recheck all of it in the same hour.**
- **No settings to dodge a decision.** If two ways are possible, choose one and own it.
- **The app sits beside a family phone or video call.** The talk is the evening. So: quiet sounds that a table makes, no pop-ups, no clock, nothing that needs constant attention.
- **Do not copy what is tedious at a real table**: shuffling time, miscounting, chips falling over, playing out of turn.
