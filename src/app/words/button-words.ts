// The words on the buttons at the bottom of the table: what you would say aloud.
import type { Saying } from '../signs/buttons.ts'

/** A number in it is an amount, and is drawn with a chip behind it. */
export type Said = string | (string | number)[]

export type ButtonWords = {
  [Is in Saying['is']]: (says: Extract<Saying, { is: Is }>) => Said
}

export function onButton(words: ButtonWords, says: Saying): Said {
  const say = words[says.is] as (says: Saying) => Said
  return say(says)
}
