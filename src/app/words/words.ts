// The words of the app in one language. Both languages are of this one type, so a word that is missing in one does not compile.
import type { Button } from '../signs/buttons.ts'
import type { Word } from '../signs/word.ts'
import type { Reason } from '../things/limits.ts'
import type { RoomWords } from './room-words.ts'

/** The name of the person with this id. */
export type Name = (id: string) => string

/** For every kind of word on the table, how this language says it. */
export type Words = {
  [Say in Word['say']]: (word: Extract<Word, { say: Say }>) => string
} & {
  language: 'en' | 'ko'
  /** What stands on each button: what you would say. */
  button: Record<Button['is'], (button: Button, name: Name) => string>
  /** Why something you tried can't be done, as someone at the table would put it. */
  reason: {
    [Why in Reason['why']]: (
      reason: Extract<Reason, { why: Why }>,
      name: Name
    ) => string
  }
  you: string
  bot: (number: string) => string
  /** The screens around the table. */
  room: RoomWords
}

export function text(words: Words, word: Word): string {
  const say = words[word.say] as (word: Word) => string
  return say(word)
}
export const onButton = (words: Words, button: Button, name: Name) =>
  words.button[button.is](button, name)
export function whyNot(words: Words, reason: Reason, name: Name): string {
  const say = words.reason[reason.why] as (reason: Reason, name: Name) => string
  return say(reason, name)
}

/** In single player nobody has a name. The people are called ~me, ~1, ~2 and ~3 there. */
export function displayName(words: Words, name: string): string {
  if (name === '~me') return words.you
  return /^~\d+$/.test(name) ? words.bot(name.slice(1)) : name
}
