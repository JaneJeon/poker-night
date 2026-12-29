import type { Language } from './Language.tsx'
import type { YourRoom } from './Title.tsx'

// Keep the same seat token and room list as the older client during the preview.
function kept(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* The room cookie still remembers the seat. */
  }
}
const TOKEN = /^[0-9a-f]{32}$/
export function browserToken(): string {
  const saved = kept('me')
  const cookie = /(?:^|; )me=([0-9a-f]{32})/.exec(document.cookie)?.[1]
  const token =
    saved && TOKEN.test(saved)
      ? saved
      : (cookie ?? crypto.randomUUID().replaceAll('-', ''))
  keep('me', token)
  document.cookie = `me=${token};path=/;max-age=31536000;samesite=lax${location.protocol === 'https:' ? ';secure' : ''}`
  return token
}
export function currentLanguage(): Language {
  const query = new URLSearchParams(location.search).get('lang')
  const language =
    query ??
    kept('langme') ??
    navigator.languages.find(l => /^(en|ko)/.test(l)) ??
    'en'
  return language.startsWith('ko') ? 'ko' : 'en'
}
export const rememberLanguage = (language: Language) => keep('langme', language)
export const savedName = () => kept('name') ?? ''
export const rememberName = (name: string) => keep('name', name)

interface KnownRoom {
  key: string
  who: string[]
  at: number
  over?: boolean
}
function knownRooms(): KnownRoom[] {
  try {
    const value: unknown = JSON.parse(kept('rooms') ?? '[]')
    if (!Array.isArray(value)) return []
    return (value as unknown[]).filter(isRoom)
  } catch {
    return []
  }
}
function isRoom(value: unknown): value is KnownRoom {
  if (!value || typeof value !== 'object') return false
  const room = value as Partial<KnownRoom>
  return (
    typeof room.key === 'string' &&
    Array.isArray(room.who) &&
    room.who.every(name => typeof name === 'string') &&
    typeof room.at === 'number'
  )
}

function saveRooms(rooms: KnownRoom[]) {
  keep('rooms', JSON.stringify(rooms.slice(0, 12)))
}
export const yourRooms = (): YourRoom[] =>
  knownRooms().map(({ key, who }) => ({ key, names: who }))
export function rememberRoom(key: string, who: string[]) {
  const old = knownRooms()
  saveRooms([
    { key, who, at: Date.now() },
    ...old.filter(room => room.key !== key)
  ])
}
export function forgetRoom(key: string) {
  saveRooms(knownRooms().filter(room => room.key !== key))
}
export async function refreshRooms() {
  const keys = knownRooms().map(room => room.key)
  if (!keys.length) return yourRooms()
  try {
    const reply = await fetch('/rooms/known', {
      method: 'POST',
      body: JSON.stringify(keys)
    })
    if (reply.ok) {
      const states = (await reply.json()) as string[]
      const gone = new Set(keys.filter((_, i) => states[i] === 'gone'))
      const over = new Set(keys.filter((_, i) => states[i] === 'over'))
      saveRooms(
        knownRooms()
          .filter(room => !gone.has(room.key))
          .map(room => ({ ...room, over: over.has(room.key) }))
      )
    }
  } catch {
    /* A temporary connection loss does not forget any room. */
  }
  return yourRooms()
}
export const titlePath = '/new'
export const singlePath = '/new/solo'
export const roomPath = (key: string) => `/new/t/${encodeURIComponent(key)}`
export const go = (path: string) => location.assign(path)
export async function makeRoom() {
  const answer = await fetch('/rooms', { method: 'POST' })
  if (!answer.ok) {
    if (answer.status === 429) {
      const refusal = (await answer.json().catch(() => null)) as {
        no?: string
      } | null
      if (refusal?.no === 'many' || refusal?.no === 'full')
        throw Error(refusal.no)
    }
    throw Error('lost')
  }
  const { key } = (await answer.json()) as { key: string }
  if (!key) throw Error('lost')
  return key
}
