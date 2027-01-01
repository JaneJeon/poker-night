// What this browser remembers from one page to the next. The old client reads and writes the same.
import type { Language } from '../words/words.ts'

/** A room this browser has a place in. */
export interface YourRoom {
  key: string
  /** Who else sits there. */
  who: string[]
  at: number
  /** The room has ended, and how it ended can still be read. */
  over?: boolean
}

const query = () => new URLSearchParams(location.search)

/** With `?as=2` a second person shares this browser, in a tab of their own. */
const names = () => {
  const as = query().get('as') ?? ''
  return { rooms: `rooms${as}`, language: `langme${as}`, name: `name${as}` }
}

/** A browser that keeps nothing for a page throws at every try. */
function read(name: string) {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}
function write(name: string, value: string) {
  try {
    localStorage.setItem(name, value)
  } catch {
    // Then it's only true for as long as this page is open.
  }
}

export const yourName = () => read(names().name)?.trim() ?? ''

export const roomHistoryKey = () => names().rooms

/** The newest first. */
export function yourRooms(): YourRoom[] {
  try {
    return JSON.parse(read(roomHistoryKey()) ?? '[]') as YourRoom[]
  } catch {
    return []
  }
}
export const keepRooms = (rooms: YourRoom[]) =>
  write(roomHistoryKey(), JSON.stringify(rooms))

export function yourLanguage(): Language {
  const language =
    query().get('lang') ??
    read(names().language) ??
    navigator.languages.find(one => /^(ko|en)/.test(one))
  return language?.startsWith('ko') ? 'ko' : 'en'
}
export function keepLanguage(language: Language) {
  write(names().language, language)
  // An address that names a language would win over it on the next page.
  const url = new URL(location.href)
  if (!url.searchParams.has('lang')) return
  url.searchParams.set('lang', language)
  history.replaceState(history.state, '', url)
}
