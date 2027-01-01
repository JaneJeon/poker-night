import * as E from '../../engine.ts'

// The old client can write any key starting with "solo", even from an open tab.
const slot = () => new URLSearchParams(location.search).get('as') ?? ''
const keptAs = () => `react-solo${slot()}`

export interface Session {
  table: E.Table
  /** What the bot whose turn it is wants. It stays with that, also after changing a chip for it. */
  wants: { when: string; move: E.Move } | null
}

// Where the browser won't keep anything, the game lasts as long as the page.
export function savedPractice(): Session | undefined {
  try {
    const kept = JSON.parse(
      localStorage.getItem(keptAs()) ?? 'null'
    ) as Partial<Session> | null
    if (kept?.table) return { table: kept.table, wants: kept.wants ?? null }
    // The old single player used Room.text() inside Memory's stored record.
    const old = JSON.parse(localStorage.getItem(`solo${slot()}`) ?? 'null') as
      (Partial<Session> & { text?: string }) | null
    // The first React build also used the old storage key.
    if (old?.table) return { table: old.table, wants: old.wants ?? null }
    if (old && typeof old.text === 'string') {
      const room = JSON.parse(old.text) as { t?: E.Table }
      if (room.t) return { table: { ...E.newTable(), ...room.t }, wants: null }
    }
  } catch {
    // It isn't there to read.
  }
  return undefined
}
export function save(session: Session) {
  try {
    localStorage.setItem(keptAs(), JSON.stringify(session))
  } catch {
    // It lasts as long as the page.
  }
}
