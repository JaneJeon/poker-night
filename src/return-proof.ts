// The proof of a seat return comes from the stored room revision and the
// actual occupant. Free also refers to the target's observed absence.
import { Nope, player, leave, STACK, MAX_PLAYERS } from './engine.ts'
import type { Message, Room } from './room.ts'

export const HEARD_FOR = 24 * 3600_000

type Authority = Pick<
  Room,
  'v' | 't' | 'playerOf' | 'online' | 'lastSeen' | 'now'
>

export interface AwayWitness {
  tokens: string[]
  seen: number
  observedAt: number
}

export function returnProofView(room: Authority) {
  const returnAway: Record<string, number> = Object.fromEntries(
    room.t.players
      .filter(p => !room.online(p.id))
      .map(p => [p.id, room.lastSeen(p.id)])
  )
  return { roomRevision: room.v, returnAway, returnObservedAt: room.now }
}

export function checkReturn(
  room: Authority,
  m: Message,
  me: string | undefined
) {
  const freeing = m.t === 'remove'
  if (
    !Number.isSafeInteger(m.roomRevision) ||
    typeof m.from !== 'string' ||
    (freeing &&
      (!Number.isSafeInteger(m.awaySince) ||
        !Number.isSafeInteger(m.awayObservedAt) ||
        typeof m.id !== 'string'))
  )
    throw new Nope('returnrefresh')
  if (
    !me ||
    m.from !== me ||
    m.roomRevision !== room.v ||
    (freeing &&
      (!room.t.players.some(p => p.id === m.id) ||
        m.awaySince !== room.lastSeen(String(m.id)) ||
        Number(m.awayObservedAt) > room.now ||
        room.now - Number(m.awayObservedAt) >= HEARD_FOR))
  )
    throw new Nope('returnstale')
}

export function awayWitness(
  room: Authority,
  player: string,
  observedAt: number
): AwayWitness {
  return {
    tokens: Object.keys(room.playerOf).filter(t => room.playerOf[t] === player),
    seen: room.lastSeen(player),
    observedAt
  }
}

// The wrong person took this place. A played place waits for its owner;
// an unused funded place is only released after the actual return succeeds.
export function returnSeat(room: Room, token: string, id: string) {
  const { name, chips, lent } = player(room.t, id)
  const played =
    chips !== STACK || !!lent || !!room.t.hand?.seats.some(s => s.id === id)
  if (!played) {
    leave(room.t, id)
    room.t.putAway = room.t.putAway.filter(p => p.name !== name)
  }
  delete room.playerOf[token]
}

// Only when somebody new needs it. The stored absence is checked again
// at the actual save, together with the room revision.
export function freeSeat(room: Room, id: string, observedAt: number) {
  if (room.t.players.length !== MAX_PLAYERS || room.online(id))
    throw new Nope('taken')
  const witness = awayWitness(room, id, observedAt)
  leave(room.t, id)
  room.returningAway = witness
}
