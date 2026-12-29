// Which answers never come together, and why. situations.test.ts fails for a combination that doesn't come up and isn't here.
import { allBut, type Some } from './questions.ts'
import { ASKED, BETTING, COMING_IN, HAND, OUTSIDE, OVER } from './words.ts'

export const NEVER: { when: Some; never: Some; because: string }[] = [
  {
    when: { when: ['before the first hand'] },
    never: {
      you: ['have no chips', 'have every chip'],
      'somebody else': ['is out of chips', 'has a lot']
    },
    because: 'before the first hand each person has their starting chips'
  },
  {
    when: { when: ['at the door'] },
    never: { you: allBut('you', ...COMING_IN) },
    because: 'whoever isn’t sitting can only come in'
  },
  {
    when: { when: allBut('when', 'at the door') },
    never: { you: COMING_IN },
    because: 'whoever sits has come in'
  },
  {
    when: { you: OUTSIDE },
    never: { 'your chips': allBut('your chips', 'not here yet') },
    because: 'chips come with the seat'
  },
  {
    when: { you: allBut('you', ...OUTSIDE) },
    never: { 'your chips': ['not here yet'] },
    because: 'chips come with the seat'
  },
  {
    when: { when: ['the room is over'] },
    never: {
      you: allBut('you', 'read how it ended'),
      'somebody else': allBut('somebody else', 'nobody else')
    },
    because: 'a room that is over only says how it ended'
  },
  {
    when: { when: allBut('when', 'the room is over') },
    never: { you: ['read how it ended'] },
    because: 'nothing has ended yet'
  },
  {
    when: { when: ['before the first hand', 'between hands', ...OVER] },
    never: { you: ['only watch'] },
    because: 'there’s no hand to watch'
  },
  {
    when: { people: ['nobody'] },
    never: {
      when: allBut('when', 'at the door'),
      deck: allBut('deck', 'nowhere')
    },
    because: 'nobody is there to see it, or to have the deck'
  },
  {
    when: { people: ['one'] },
    never: {
      when: [...HAND, ...OVER, 'the room is over'],
      deck: ['on your left', 'across', 'on your right']
    },
    because: 'nobody plays alone, and only a room somebody played in can end'
  },
  {
    when: { people: ['two'] },
    never: { deck: ['on your left', 'on your right'] },
    because: 'the other one sits across'
  },
  {
    when: { people: ['three'] },
    never: { deck: ['across'] },
    because: 'with three, nobody sits across'
  },
  {
    when: { you: ['wait for more people'] },
    never: {
      when: [...HAND, ...OVER]
    },
    because: 'nobody plays alone'
  },
  {
    when: { when: allBut('when', 'choosing two') },
    never: { you: ['choose', 'cannot choose'] },
    because: 'two cards are chosen once'
  },
  {
    when: { when: allBut('when', ...BETTING) },
    never: { you: ASKED },
    because: 'only a round of betting asks for chips'
  },
  {
    when: { when: ['choosing two', ...BETTING] },
    never: { you: ['deal', 'folded and deal'] },
    because: 'the next card waits until everybody is done'
  },
  {
    when: { when: ['before the first hand', 'between hands', ...OVER] },
    never: { you: ['folded and wait', 'folded and deal'] },
    because: 'folding ends with the hand'
  },
  {
    when: { when: HAND },
    never: { you: ['have no chips', 'have every chip'] },
    because: 'during a hand that’s being all in, or only watching'
  },
  {
    when: { you: ['have every chip'] },
    never: { 'your chips': ['none'] },
    because: 'the person with every chip has at least one chip'
  },
  {
    when: { you: ['have no chips'] },
    never: { 'your chips': allBut('your chips', 'none') },
    because: 'none is none'
  },
  {
    when: { you: ASKED },
    never: { 'your chips': ['none'] },
    because: 'nobody without chips is asked for any'
  },
  {
    when: { when: [...HAND, ...OVER] },
    never: { 'somebody else': ['nobody else'] },
    because: 'nobody plays alone'
  },
  {
    when: { when: allBut('when', 'choosing two', ...BETTING) },
    never: {
      'somebody else': [
        'is offline and holds everybody up',
        'can be left behind'
      ]
    },
    because:
      'only whoever has to choose or bet is waited for; the deck goes on without its holder'
  },
  {
    when: { when: ['before the first hand', 'between hands', ...OVER] },
    never: { 'somebody else': ['came during the hand'] },
    because: 'there’s no hand to come into'
  },
  {
    when: { when: ['at the door'] },
    never: {
      'somebody else': allBut(
        'somebody else',
        'nobody else',
        'all there and playing',
        'is offline'
      )
    },
    because: 'from the door you only see who’s there'
  }
]
