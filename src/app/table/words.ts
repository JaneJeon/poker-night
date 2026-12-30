// The words in the language in use. English unless something above says otherwise.
import { createContext, useContext } from 'react'
import { en } from '../words/en.ts'
import { ko } from '../words/ko.ts'
import type { Language, Words } from '../words/words.ts'

export const WordsContext = createContext<Words>(en)
export const useWords = () => useContext(WordsContext)
export const wordsIn = (language: Language) => (language === 'ko' ? ko : en)
