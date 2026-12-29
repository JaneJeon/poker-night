import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

export function roomWith(...mixes: E.Chips[]) {
  const room = new Room(undefined, 1)
  mixes.forEach((has, i) => {
    const id = String(i)
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    Object.assign(E.player(room.t, id), { has, chips: E.worth(has) })
  })
  return room
}
