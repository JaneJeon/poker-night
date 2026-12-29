// The words of the table in one language. Both languages are of this one type, so a word that is missing in one does not compile.
import type { Word } from '../signs/word.ts'

/** For every kind of word, how this language says it. */
export type Words = {
  [Say in Word['say']]: (word: Extract<Word, { say: Say }>) => string
}

export function text(words: Words, word: Word): string {
  const say = words[word.say] as (word: Word) => string
  return say(word)
}
