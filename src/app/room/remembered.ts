// What this browser remembers from one page to the next.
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
  return {
    token: `me${as}`,
    rooms: `rooms${as}`,
    language: `langme${as}`,
    name: `name${as}`
  }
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

const TOKEN = /^[0-9a-f]{32}$/
const YEAR = 31536000

/** Whose browser this is. Browsers inside chat apps, and Safari after a week, forget what a page wrote down, so the server puts the same in
 * a cookie. */
export function yourToken(): string {
  const { token: name } = names()
  const isAlone = name === 'me'
  const kept = read(name)
  const cookie = isAlone && /(?:^|; )me=([0-9a-f]{32})/.exec(document.cookie)
  const token =
    kept && TOKEN.test(kept) ? kept : cookie ? cookie[1] : newToken()
  write(name, token)
  if (isAlone) {
    const secure = location.protocol === 'https:' ? ';secure' : ''
    document.cookie = `me=${token};path=/;max-age=${YEAR};samesite=lax${secure}`
  }
  return token
}
const newToken = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')

export const yourName = () => read(names().name)?.trim() ?? ''
export const keepName = (name: string) => write(names().name, name)

/** The newest first. */
export function yourRooms(): YourRoom[] {
  try {
    return JSON.parse(read(names().rooms) ?? '[]') as YourRoom[]
  } catch {
    return []
  }
}
export const keepRooms = (rooms: YourRoom[]) =>
  write(names().rooms, JSON.stringify(rooms))

const MOST_ROOMS = 12
const MINUTE = 60_000

/** You sit there now, with these people. */
export function rememberRoom(key: string, who: string[]) {
  const rooms = yourRooms()
  const [newest] = rooms
  const isSame =
    newest?.key === key &&
    String(newest.who) === String(who) &&
    Date.now() - newest.at < MINUTE
  if (isSame) return
  const others = rooms.filter(room => room.key !== key)
  keepRooms([{ key, who, at: Date.now() }, ...others].slice(0, MOST_ROOMS))
}
export function rememberItIsOver(key: string) {
  keepRooms(
    yourRooms().map(room => (room.key === key ? { ...room, over: true } : room))
  )
}
export function forgetRoom(key: string) {
  const rooms = yourRooms()
  const others = rooms.filter(room => room.key !== key)
  if (others.length < rooms.length) keepRooms(others)
}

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
