// Which language this table is read in. English unless something above says otherwise.
import { createContext, useContext } from 'react'
import { en } from '../words/en.ts'
import type { Words } from '../words/words.ts'

export const WordsContext = createContext<Words>(en)
export const useWords = () => useContext(WordsContext)
