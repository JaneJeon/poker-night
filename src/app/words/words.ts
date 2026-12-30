// The words of the app in one language. Both languages are of this one type, so a word that is missing in one does not compile.
import type { ButtonWords } from './button-words.ts'
import type { RoomWords } from './room-words.ts'

export type Language = 'ko' | 'en'

export interface Words {
  /** The screens around the table. */
  room: RoomWords
  button: ButtonWords
}
