import * as E from './engine.ts'
import type { Room } from './room.ts'
import type { RoomNow } from './wire.ts'

// The screens before and around the table never need to know the hand.
export function roomNow(room: Room, token: string): RoomNow {
  const { players, loans } = room.t
  const lineId = (name: string) =>
    players.find(p => p.name === name)?.id ?? `away:${name}`
  if (room.sealed)
    return {
      is: 'sealed',
      lines: room.sealed.map(line => ({
        ...line,
        id: lineId(line.name),
        here: false
      }))
    }
  if (!room.playerOf[token])
    return {
      is: 'door',
      people: players.map(({ id, name }) => ({
        id,
        name,
        here: room.online(id)
      })),
      full: players.length >= E.MAX_PLAYERS,
      newBuyIn: players.length < E.MAX_PLAYERS && !!E.seatMix(room.t),
      was: room.formerPlayerOf[token] ?? null
    }
  return {
    is: 'table',
    lines: E.paper(room.t).map(({ id, name, chips, net }) => ({
      id: id ?? lineId(name),
      name,
      chips,
      putAway: !id,
      net,
      here: !!id && room.online(id)
    })),
    loans: loans.map(({ from, to, n }) => ({
      from: lineId(from),
      to: lineId(to),
      n
    })),
    holdsCards: E.needed(room.t, room.playerOf[token])
  }
}
