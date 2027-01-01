// A return refers to the room and the place as someone last saw them.
import { Nope, cancelSit, leave, MAX_PLAYERS, STACK } from './engine.ts'
import type { Message, Room } from './room.ts'

export const HEARD_FOR = 24 * 3600_000
// Proofs expire well before their presence history can be pruned, even with different server clocks.
export const RETURN_PROOF_FOR = 10 * 60_000

export interface AwayWitness {
  tokens: string[]
  seen: number
  marker: string
  observedAt: number
}

type Authority = Pick<
  Room,
  'v' | 't' | 'playerOf' | 'online' | 'lastSeen' | 'now' | 'presenceMarks'
>

export function presenceMarker(
  marks: Record<string, string>,
  tokens: string[]
) {
  return tokens
    .map(token => marks[token] ?? '')
    .sort()
    .join(':')
}

export function awayMarker(room: Authority, player: string) {
  return presenceMarker(
    room.presenceMarks,
    Object.keys(room.playerOf).filter(token => room.playerOf[token] === player)
  )
}

export function presenceSignature(room: Authority) {
  const places = room.t.players.map(p =>
    room.online(p.id)
      ? 'here'
      : `${room.lastSeen(p.id)}:${awayMarker(room, p.id)}`
  )
  // A browser with a live connection gets a fresh Free proof before its old one expires.
  if (places.length === MAX_PLAYERS && places.some(p => p !== 'here'))
    places.push(String(Math.floor(room.now / (RETURN_PROOF_FOR / 2))))
  return places.join(' ')
}

export function returnProofView(room: Authority) {
  return {
    roomRevision: room.v,
    returnAway: Object.fromEntries(
      room.t.players
        .filter(p => !room.online(p.id))
        .map(p => [p.id, room.lastSeen(p.id)])
    ),
    returnMarker: Object.fromEntries(
      room.t.players
        .filter(p => !room.online(p.id))
        .map(p => [p.id, awayMarker(room, p.id)])
    ),
    returnObservedAt: room.now
  }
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
        typeof m.awayMarker !== 'string' ||
        typeof m.id !== 'string'))
  )
    throw new Nope('returnrefresh')
  if (
    !me ||
    m.from !== me ||
    m.roomRevision !== room.v ||
    (freeing &&
      (m.id === me ||
        !room.t.players.some(p => p.id === m.id) ||
        m.awaySince !== room.lastSeen(String(m.id)) ||
        m.awayMarker !== awayMarker(room, String(m.id)) ||
        Number(m.awayObservedAt) > room.now ||
        room.now - Number(m.awayObservedAt) >= RETURN_PROOF_FOR))
  )
    throw new Nope('returnstale')
}

function awayWitness(
  room: Authority,
  id: string,
  observedAt: number
): AwayWitness {
  return {
    tokens: Object.keys(room.playerOf).filter(
      token => room.playerOf[token] === id
    ),
    seen: room.lastSeen(id),
    marker: awayMarker(room, id),
    observedAt
  }
}

export function canCancelSit(room: Room, id: string) {
  const fresh = room.freshPlaces[id]
  const p = room.t.players.find(p => p.id === id)
  return !!(
    fresh &&
    p &&
    p.chips === STACK &&
    !p.lent &&
    p.has.every((count, i) => count === fresh[i]) &&
    !room.t.hand?.seats.some(seat => seat.id === id)
  )
}

export function forgetUsedPlaces(room: Room) {
  for (const id of Object.keys(room.freshPlaces))
    if (!canCancelSit(room, id)) delete room.freshPlaces[id]
}

// Not me releases a device. Only an unused new name can also go back to the case.
export function returnSeat(room: Room, token: string, id: string) {
  if (canCancelSit(room, id)) cancelSit(room.t, id)
  delete room.freshPlaces[id]
  delete room.playerOf[token]
}

export function freeSeat(room: Room, id: string, observedAt: number) {
  if (room.t.players.length !== MAX_PLAYERS || room.online(id))
    throw new Nope('taken')
  const witness = awayWitness(room, id, observedAt)
  leave(room.t, id)
  room.returningAway = witness
}

export function dropTokensWithoutPlace(room: Room, asking: string) {
  const hasPlace = (player: string) => room.t.players.some(p => p.id === player)
  for (const tokens of [room.playerOf, room.formerPlayerOf]) {
    for (const token of Object.keys(tokens))
      if (!hasPlace(tokens[token])) delete tokens[token]
  }
  // A browser at the door may still be waiting for its Not me answer.
  const recentlyHeard = new Set(
    Object.entries(room.heard)
      .filter(([, at]) => room.now - at < HEARD_FOR)
      .map(([line]) => line.split(' ')[0])
  )
  for (const token of Object.keys(room.lastRequestOf))
    if (!room.playerOf[token] && token !== asking && !recentlyHeard.has(token))
      delete room.lastRequestOf[token]
}
