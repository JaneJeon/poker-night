// Where rooms are kept. The server keeps nothing itself, so it can stop at any moment and another one carries on: this is all they share.
// In front of it stands Redis (redis.ts), or this process's own memory for tests and a quick run, or the browser for single player.
import type { Heard, Kept } from './room.ts'

export interface Store {
  // The room as it is right now, or null if there is none.
  load(id: string): Promise<Kept | null>
  // Puts the changed room in the place of the one it was made from, and tells everyone. False if somebody else was quicker, and then
  // nothing has happened: look again and think again. `was` 0 makes a new room. `note` is a line for the record of hands.
  save(
    id: string,
    was: number,
    text: string,
    note?: string | null
  ): Promise<boolean>
  // One connection says it's still there, or that it's going. Answers how things are now, or null if there is no such room.
  hear(
    id: string,
    line: string,
    gone?: boolean
  ): Promise<{ v: number; heard: Heard } | null>
  // Something light for everyone in the room, wherever they're connected. It may get lost, and nothing may depend on it.
  shout(id: string, m: News): void
  listen(f: (id: string, m: News) => void): void
  // A new room for somebody at this address, unless there are too many.
  make(id: string, text: string, from: string): Promise<'' | 'full' | 'many'>
}
// v: this version is there now. say: pass this on to everyone except the person it comes from. Neither: somebody came or went.
export interface News {
  v?: number
  say?: object
  from?: string
}
export const ROOMS = 200
export const PER_HOUR = 10 // how many rooms there can be, and how many one address can make in an hour

// `box` is where the text lies: a Map, or something that stays when the page is closed.
export class Memory implements Store {
  private heard = new Map<string, Heard>()
  private ears: ((id: string, m: News) => void)[] = []
  private made: Record<string, number[]> = {}
  notes: string[] = []
  private box: {
    get(k: string): string | null | undefined
    set(k: string, v: string): unknown
    size?: number
  }
  constructor(box: Memory['box'] = new Map<string, string>()) {
    this.box = box
  }
  private read(id: string) {
    try {
      return JSON.parse(this.box.get(id) ?? 'null') as {
        v: number
        text: string
      } | null
    } catch {
      return null
    }
  }
  async load(id: string) {
    const k = this.read(id)
    return k && { ...k, heard: { ...this.heard.get(id) } }
  }
  async save(id: string, was: number, text: string, note?: string | null) {
    if ((this.read(id)?.v ?? 0) !== was) return false
    this.box.set(id, JSON.stringify({ v: was + 1, text }))
    if (note) this.notes.push(note)
    this.shout(id, { v: was + 1 })
    return true
  }
  async hear(id: string, line: string, gone = false) {
    const k = this.read(id)
    const now = Date.now()
    if (!k) return null
    const heard = Object.fromEntries(
      Object.entries(this.heard.get(id) ?? {}).filter(
        ([, at]) => now - at < 864e5
      )
    )
    if (gone) {
      delete heard[line]
      heard[line.split(' ')[0]] = now
    } else heard[line] = now
    this.heard.set(id, heard)
    return { v: k.v, heard: { ...heard } }
  }
  shout(id: string, m: News) {
    queueMicrotask(() => {
      for (const f of this.ears) f(id, m)
    })
  }
  listen(f: (id: string, m: News) => void) {
    this.ears.push(f)
  }
  async make(id: string, text: string, from: string) {
    const now = Date.now()
    const mine = (this.made[from] ?? []).filter(at => now - at < 3600e3)
    if ((this.box.size ?? 0) >= ROOMS) return 'full'
    if (mine.length >= PER_HOUR) return 'many'
    this.made[from] = [...mine, now]
    await this.save(id, 0, text)
    return ''
  }
}
