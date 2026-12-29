// Where rooms are kept. The server keeps nothing itself, so any number of them can share the rooms and any of them can stop.
import { SILENT_AFTER, type Heard, type StoredRoom } from './room.ts'
import { HEARD_FOR, type AwayWitness } from './return-proof.ts'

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
  ): Promise<{ v: number; heard: Heard } | null>
  shout(id: string, news: News): void
  listen(listener: NewsListener): void
  // A new room, unless there are too many.
  make(id: string, text: string, address: string): Promise<Refusal>
}

interface Shelf {
  get(id: string): string | null | undefined
  set(id: string, value: string): unknown
  size?: number
}

// For tests, a quick local run, and single player, whose shelf is the browser's storage.
export class Memory implements Store {
  private shelf: Shelf
  private heard = new Map<string, Heard>()
  private listeners: NewsListener[] = []
  private madeAt = new Map<string, number[]>()

  constructor(shelf: Shelf = new Map<string, string>()) {
    this.shelf = shelf
  }

  private read(id: string): { v: number; text: string } | null {
    const value = this.shelf.get(id)
    return value ? (JSON.parse(value) as { v: number; text: string }) : null
  }

  async load(id: string) {
    const room = this.read(id)
    return room && { ...room, heard: { ...this.heard.get(id) } }
  }

  async save(id: string, was: number, text: string, away?: AwayWitness) {
    const current = this.read(id)?.v ?? 0
    if (current !== was) return false
    if (away) {
      const lines = Object.entries(this.heard.get(id) ?? {}).filter(([line]) =>
        away.tokens.includes(line.split(' ')[0])
      )
      const now = Date.now()
      if (
        away.observedAt > now ||
        now - away.observedAt >= HEARD_FOR ||
        Math.max(0, ...lines.map(([, at]) => at)) !== away.seen ||
        lines.some(
          ([line, at]) => line.includes(' ') && now - at < SILENT_AFTER
        )
      )
        return false
    }
    this.shelf.set(id, JSON.stringify({ v: was + 1, text }))
    this.shout(id, { v: was + 1 })
    return true
  }

  async hear(id: string, line: string, ending = false) {
    const room = this.read(id)
    if (!room) return null
    const now = Date.now()
    const recent = Object.entries(this.heard.get(id) ?? {}).filter(
      ([, at]) => now - at < HEARD_FOR
    )
    const heard = Object.fromEntries(recent)
    if (ending) delete heard[line]
    heard[ending ? line.split(' ')[0] : line] = now
    this.heard.set(id, heard)
    return { v: room.v, heard: { ...heard } }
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
    if ((this.shelf.size ?? 0) >= MOST_ROOMS) return 'full'
    if (recent.length >= ROOMS_PER_HOUR) return 'many'
    this.madeAt.set(address, [...recent, now])
    await this.save(id, 0, text)
    return ''
  }
}
