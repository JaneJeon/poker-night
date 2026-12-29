# How to judge this design

First order: is the table right? (`docs/PROCESS.md` is second order: is our way of judging right?)

The test is always the same. A person who has played cards at a kitchen table all their life, and has never seen this app, looks at the screen. Do they know what is going on, and does what they touch do what they thought it would?

## The order

Judge in this order. A fault higher up makes everything below it wasted work.

1. **Things.** Is everything that looks solid something that lies on the family's real table? Is anything that is not a thing dressed up as one?
2. **Places.** Does where each thing lies say what is true of it? Is there any state that only a word or a colour carries?
3. **Moments.** At each still moment of an evening, what one question is in a person's head, and does the table answer it? What can they do now, and is that obvious?
4. **Words.** Does each word label a thing that lies there, or is it something a person would say aloud? Does any word explain the app?
5. **Pixels.** Size, spacing, colour, likeness to the real chips and cards.

Most of the hours lost on this project went to step 5 while a fault sat at step 1 or 2.

## The questions for one still

Take one still. Do not read its caption. Answer in writing before looking at anything else.

1. What is going on? Who is everyone waiting for?
2. What happened just before? How can you tell?
3. Name every separate thing you see. For each: is it on a real card table? If not, what is it?
4. For every word and number: which thing does it point at? If you cover the word, is the thing still there?
5. For everything that is lit, raised, outlined, dimmed or tilted: what does that mean? Does the same look mean the same in every other still?
6. What would you touch first, and what do you expect to happen?
7. What is about to happen next, and where will it show?
8. If you had just come back from the kitchen, what would you not know?

Then compare with what the still was meant to say. Every difference is a finding. "It was clear to me" is not a result unless the answers were written down first.

## Testing an interaction: what does a hand do with the real thing?

Before building any way of touching something, say what a hand does with the real object, step by step. Then check the app does the same and nothing else.

- **A stack of chips.** You take from the top. You take more by gripping lower. You cannot take from the middle. What you hold is in your hand until you put it down.
- **Chips you carry.** They are somewhere the whole time. Where you put them down decides what happens. Before you let go you can see where they would lie.
- **A card.** It has two sides and one position in a row. Turning it over is one movement. It does not go face down and then face up.
- **A place on the cloth.** It does not move. What you put there stays where you put it.

Then ask three more things. Can you tell before touching whether it will come? If it cannot be done, is it simply not offered? When you let go in the wrong place, does it go back where it was?

How something feels is tried on the parts page (`npm run dev`, then `/part`), which is one piece of the table on its own. It takes seconds to change and try. A whole hand takes minutes.

## A fresh reader

You can only be new once. Whoever built a thing knows what it means and cannot see it fresh. So:

- Use a reader with no history: a new agent with an empty context, or a person.
- Give them **single stills, without captions**. A caption such as "your turn, 4 to call" tells them the answer.
- Do **not** tell them what the app is meant to show, what was changed, what you are worried about, or what any sign means. Do not give them `MODEL.md`.
- Do tell them: it is a card game for a family who play at home, and here are the questions above.
- For likeness, give them the picture beside a photograph of the real object at the same size, and one question: list every difference.
- Ask one kind of question per reader. A reader asked about usability will not notice that the chips are too shiny.
- Use a new reader each round. One who has seen the last version is no longer fresh.

## Which check catches what

Cheapest first. Do not run a slow check to answer a question a cheap one can answer.

| Check                                                                                                              | Catches                                                                                                         | Blind to                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Walk the model on paper as each person at the table (dealer, bettor, folded, back from the kitchen, never seen it) | Missing moments, things that are not things, words with nothing to label                                        | Anything about looks or feel                                                                                                      |
| `npm test`                                                                                                         | Wrong rules, chips made or lost                                                                                 | Everything on screen                                                                                                              |
| Stills of every moment (`npx playwright test moments`), laptop and phone, both languages                           | Signs with two meanings, words in the wrong place, overlaps, things off the screen, a moment with nothing to do | Movement. Also anything that only shows under a pointer: the four cards in your hand sit low in a still until the pointer is near |
| A fresh reader on those stills                                                                                     | What a newcomer actually believes                                                                               | Movement, feel                                                                                                                    |
| The parts page by hand                                                                                             | How taking, carrying and putting down feel                                                                      | Everything outside that part                                                                                                      |
| `npx playwright test drag`, in Firefox and WebKit                                                                  | Chips left hanging, lost, doubled; outlines left behind; a place that moved                                     | Whether it feels right                                                                                                            |
| Two frames, before and after one act                                                                               | A thing that jumps, vanishes, turns twice, or moves with no cause                                               | Longer stretches                                                                                                                  |
| `npx playwright test play`, whole hands                                                                            | Errors and dead ends over a full hand                                                                           | Meaning. It passes a table nobody understands                                                                                     |
| A real person on a real phone                                                                                      | Everything else                                                                                                 | Nothing, but it is the most expensive, so it must not be the first check                                                          |

Known to be unchecked by any of these: real phones (a desktop WebKit is close to an iPhone, not the same), browsers inside messaging apps, how the sounds sound, playing beside a video call, and whether an older person who is not used to computers finds it natural.

Use long names and large amounts in test tables. Short names and small stacks hid several layout faults.

## When a person has to look

- Anything about how the real set looks: the finish of the chips, the card backs, the cloth.
- Any wording in Korean. It needs a native reader. Words that are understandable can still sound translated.
- Any new sign or new kind of object. Show a still before building.
- A choice between two things the person it's for has said that pull against each other.

Ask with a still and a short question. Do not ask them to play a whole hand to find out.

## Examples from this project

Each row is a real case. The last column is the question that would have caught it before anyone else had to.

| What was shown                                                                                                                      | Meant to say                             | Read as                                                               | Would have been caught by                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| One open card sitting higher than the others                                                                                        | These cards make this person the highest | Is that the newest card, or the one that counts?                      | "What does raised mean, and does it mean that everywhere?" Raised was also used for a chosen card and a new card |
| Three small squares, some filled, by the pile                                                                                       | Which betting round this is              | Card-shaped boxes; "two out of three" of something                    | "Is this on a real table?" and "Is one filled square done, or now?" The cards already show the round             |
| A brass coin marked "1st"                                                                                                           | Who starts the betting                   | A game piece nobody at this table has ever used; tacky                | "Does it lie on their table at home?" A dealer button exists in casinos, not there                               |
| "Gives 10" on a place while carrying chips                                                                                          | You would get ten whites here            | A one-way gift                                                        | "What would the two people call this?" It is an exchange, with two halves                                        |
| "Your turn" for the dealer, who had folded                                                                                          | You have to deal now                     | It is my turn to bet, but I am out                                    | "Who would say this, and when?" A turn is about betting. Dealing shows on the deck                               |
| An area in front of you for chips you have taken but not bet, sharing its space with a line of text and re-centring on every change | Put your bet together here               | Chips did not stay where they were put; is this a bet or an exchange? | "Does a place on a real cloth move?" and "What else is in this place?"                                           |
| "Bet 1" under someone's cards, the chip already in the pile                                                                         | That person bet one                      | A word pointing at nothing                                            | "Which thing does this word label?"                                                                              |
| Two chosen cards laid face down, then turned face up                                                                                | These two are now shown                  | Why did they go down first?                                           | "What does a hand do?" It turns a card once                                                                      |
| Four large zones over the table while carrying chips, each with a label                                                             | Drop here to do this                     | Arbitrary quadrants, nothing to do with the things                    | "Is the sign on the thing itself?" Where chips can go is shown on the stack or pile they would join              |
| An outline of owed chips in front of a person, while paid chips went straight to the pile                                           | You still owe this                       | A promise of a place the chips never lie in                           | "Will the thing lie exactly where its outline is?"                                                               |
| Chips appearing in a stack when someone ran low                                                                                     | They got more chips                      | Chips out of thin air                                                 | "Where was this chip a second ago?"                                                                              |
| A still screen with "X won 4" and no button                                                                                         | The hand is over                         | What am I supposed to do now?                                         | "What can this person do here, and is that obvious?"                                                             |

The pattern in every row: something was added for what the program knew, and nobody asked what a person at a card table would take it for.
