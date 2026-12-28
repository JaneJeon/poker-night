What this is: the working record of a poker app for Jane's family, built on December 28, 2026 while she was out. She asked me to own it from research to a live app. Append only.

## What she asked for

Her family lives in different countries and plays its own version of poker. They can only play when they're together, a few days a year. She wants to play it with them online. Her full rules are in `RULES.md` in the source, with each gap I filled marked "decided".

Answers she gave during the work (paraphrased unless quoted):

- Only the opening bet is capped, at 4 white, in rounds 1 and 2. Raises can be any size. No black chips in round 1.
- Up to 4 people, only family, playing live.
- Suits break ties. She believes A-2-3-4-5 is the lowest straight in her family.
- Her parents read Korean and struggle with English. She is the opposite.
- One button deals everything.
- Copied while in view: "don't try to give yourself 'out' by putting everything into a toggle. Actually think hard, make hard choices". So there is no settings screen.
- Copied while in view: "try to make it not 'AI slop' in vibe or look or quality or whatever".
- She allowed a new Railway project with a public link.
- Bonus, only after the game is done: a separate solver app "for strictly *learning* not cheating".

## Choices, and why

- One permanent family table behind a secret link, with no accounts. A person's browser holds their seat. If they turn up on a new phone, they tap their own name, which only works while that seat is offline.
- The server holds the cards and sends each person only what they may see.
- 300 white chips each. I simulated evenings with four bots. At 200, someone ran out within about an hour on most lively evenings. At 500, almost nobody did. The bots are a stand-in, so this is a reasoned guess.
- Chips change automatically, because she said swapping is always allowed at fixed rates. The colour someone holds never changes the game.
- The winner presses Deal. After 10 seconds anyone can.
- No turn timer. After 45 seconds, or 12 if someone is offline, the others may go on without them.
- A gap of 6 hours starts a new evening and saves the last scores.
- The look: each person is one piece of a jogakbo (Korean patchwork cloth). White, red and black chips must all show up on it, so every piece is a mid-tone. A stitch runs around whoever the table is waiting for.

## Why a Railway Function

The GitHub token in this session was not valid, so I could not create a repository. A Railway Function runs one file with no repository. The source has several files and `build.ts` joins them. A Dockerfile is included for the move to the cluster.
