import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

export function roomWith(...mixes: E.Chips[]) {
  const room = new Room(undefined, 1)
  mixes.forEach((_, i) => {
    const id = String(i)
    E.sit(room.t, id, id)
    room.playerOf[id] = id
  })
  mixes.forEach((has, i) => {
    Object.assign(E.player(room.t, String(i)), { has, chips: E.worth(has) })
  })
  return room
}
