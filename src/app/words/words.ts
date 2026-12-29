// The words of the table in one language. Both languages are of this one type, so a word that is missing in one does not compile.
import type { Button } from '../signs/buttons.ts'
import type { Word } from '../signs/word.ts'
import type { Reason } from '../things/limits.ts'
import type { RoomWords } from './room-words.ts'

/** The name of the person with this id. */
export type Name = (id: string) => string

/** For every kind of word, how this language says it. */
export type Words = {
  [Say in Word['say']]: (word: Extract<Word, { say: Say }>) => string
} & {
  /** What stands on each button: what you would say. */
  button: Record<Button['is'], (button: Button, name: Name) => string>
  closingPile: string
  closingBack: (n: number) => string
  /** The screens around the table. */
  room: RoomWords
  /** Why something you tried can't be done, as someone at the table would put it. */
  reason: {
    [Why in Reason['why']]: (
      reason: Extract<Reason, { why: Why }>,
      name: Name
    ) => string
  }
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

/** Practice uses internal seat markers, which are never names a person should have to read. */
export function displayName(words: Words, name: string): string {
  if (name === '~me') return words.room.you
  return /^~\d+$/.test(name) ? words.room.bot(name.slice(1)) : name
}
