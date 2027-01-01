// Where rooms are kept. The server keeps nothing itself, so any number of them can share the rooms and any of them can stop.
import { SILENT_AFTER, type Heard, type StoredRoom } from './room.ts'
import {
  HEARD_FOR,
  RETURN_PROOF_FOR,
  presenceMarker,
  type AwayWitness
} from './return-proof.ts'

export const MOST_ROOMS = 200
export const ROOMS_PER_HOUR = 10 // from one address
const HOUR = 3600_000

// What the servers tell each other about a room. `v`: this version is there now. `say`: pass this on to everyone but the person it
// comes from. Neither: somebody came or went. News may get lost, and nothing may depend on it.
export interface News {
  v?: number
  say?: object
  from?: string
}
export type NewsListener = (id: string, news: News) => void
export type Refusal = '' | 'full' | 'many'

export interface Store {
  load(id: string): Promise<StoredRoom | null>
  // Replaces version `was`. False, and nothing happens, if somebody else has replaced it already. 0 makes a new room.
  save(
    id: string,
    was: number,
    text: string,
    away?: AwayWitness
  ): Promise<boolean>
  // A connection says that it is still there, or that it is ending. Null if there is no such room.
  hear(
    id: string,
    line: string,
    ending?: boolean
  ): Promise<{
    v: number
    heard: Heard
    presenceMarks?: Record<string, string>
  } | null>
  shout(id: string, news: News): void
  listen(listener: NewsListener): void
  // A new room, unless there are too many.
  make(id: string, text: string, address: string): Promise<Refusal>
}

// For tests and a quick local run.
export class Memory implements Store {
  private rooms = new Map<string, { v: number; text: string }>()
  private heard = new Map<string, Heard>()
  private marks = new Map<string, Record<string, string>>()
  private listeners: NewsListener[] = []
  private madeAt = new Map<string, number[]>()

  async load(id: string) {
    const room = this.rooms.get(id)
    if (!room) return null
    const presenceMarks = this.marks.get(id)
    return {
      ...room,
      heard: { ...this.heard.get(id) },
      ...(presenceMarks ? { presenceMarks: { ...presenceMarks } } : {})
    }
  }

  async save(id: string, was: number, text: string, away?: AwayWitness) {
    const current = this.rooms.get(id)?.v ?? 0
    if (current !== was) return false
    if (away) {
      const lines = Object.entries(this.heard.get(id) ?? {}).filter(([line]) =>
        away.tokens.includes(line.split(' ')[0])
      )
      const now = Date.now()
      if (
        away.observedAt > now ||
        now - away.observedAt >= RETURN_PROOF_FOR ||
        Math.max(0, ...lines.map(([, at]) => at)) !== away.seen ||
        presenceMarker(this.marks.get(id) ?? {}, away.tokens) !== away.marker ||
        lines.some(
          ([line, at]) => line.includes(' ') && now - at < SILENT_AFTER
        )
      )
        return false
    }
    this.rooms.set(id, { v: was + 1, text })
    this.shout(id, { v: was + 1 })
    return true
  }

  async hear(id: string, line: string, ending = false) {
    const room = this.rooms.get(id)
    if (!room) return null
    const now = Date.now()
    const recent = Object.entries(this.heard.get(id) ?? {}).filter(
      ([, at]) => now - at < HEARD_FOR
    )
    const heard = Object.fromEntries(recent)
    const token = line.split(' ')[0]
    if (ending) delete heard[line]
    heard[ending ? token : line] = now
    this.heard.set(id, heard)
    // Presence identity is independent of the wall clock and its timeout boundaries.
    const marks = { ...this.marks.get(id), [token]: crypto.randomUUID() }
    const active = new Set(Object.keys(heard).map(key => key.split(' ')[0]))
    for (const old of Object.keys(marks))
      if (!active.has(old)) delete marks[old]
    this.marks.set(id, marks)
    return { v: room.v, heard: { ...heard }, presenceMarks: { ...marks } }
  }

  shout(id: string, news: News) {
    queueMicrotask(() => this.listeners.forEach(listener => listener(id, news)))
  }

  listen(listener: NewsListener) {
    this.listeners.push(listener)
  }

  async make(id: string, text: string, address: string): Promise<Refusal> {
    const now = Date.now()
    const recent = (this.madeAt.get(address) ?? []).filter(
      at => now - at < HOUR
    )
    if (this.rooms.size >= MOST_ROOMS) return 'full'
    if (recent.length >= ROOMS_PER_HOUR) return 'many'
    this.madeAt.set(address, [...recent, now])
    await this.save(id, 0, text)
    return ''
  }
}
