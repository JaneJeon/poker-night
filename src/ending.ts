// The end of a room, and the way to the one after it.
import { Nope } from './engine.ts'
import type { Connection, EventConnection, Hub } from './hub.ts'
import type { Room } from './room.ts'

export interface Links {
  idOf(key: string): string // a room's name in the store
  keyAfter(key: string): string // the link of the room after it
}

export async function sealIfAbandoned(hub: Hub, id: string) {
  const room = await hub.look(id)
  if (!room?.isAbandoned()) return
  await hub.change(id, room => {
    if (!room.isAbandoned()) return false
    room.seal()
    return true
  })
}

// Everybody who says "play again" in a room gets the same next one. If that is over too by now, it's the one after it. Whoever had a
// place here gets one there. Answers with that room's link.
export async function goToNextRoom(
  hub: Hub,
  links: Links,
  from: Connection | EventConnection
) {
  const start = await hub.look(from.room)
  if (!from.key || !start?.sealed) throw new Nope('wait')
  let { key, room: id } = from
  let room: Room | null = start
  while (room?.isOver()) {
    await sealIfAbandoned(hub, id)
    key = links.keyAfter(key)
    id = links.idOf(key)
    room = await hub.look(id)
  }
  if (!room) await hub.make(id)
  const name = start.nameOf(from.token)
  if (name) await hub.change(id, room => room.welcome(from.token, name))
  return key
}
