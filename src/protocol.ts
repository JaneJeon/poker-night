// The messages already understood by Room.take and Hub.receive.
import type { Chips, Move } from './engine.ts'
import type { Room } from './room.ts'

export type RoomView = ReturnType<Room['view']>
export type OpenRoomView = Extract<RoomView, { got: string | null }>

export type Request =
  | { t: 'sit'; name: string }
  | { t: 'claim' | 'remove'; id: string }
  | { t: 'deal'; v: number }
  | { t: 'pick'; cards: number[]; no: number }
  | { t: 'act'; move: Move; no: number; n: number }
  | { t: 'skip'; id: string; no: number; n: number }
  | { t: 'stack'; no: number }
  | { t: 'swap'; k: number; with: string; fromWon?: number }
  | { t: 'lend'; to: string; c: Chips; fromWon?: number }
  | { t: 'reset' | 'leave' | 'notme' | 'again' }

export type Glance = { t: 'hold'; x: Chips } | { t: 'look'; i: number[] }
interface Held {
  id: string
  x: Chips
  no: number
  n: number
}

export function validHold(
  table: {
    players: OpenRoomView['players']
    hand: Pick<
      NonNullable<OpenRoomView['hand']>,
      'no' | 'n' | 'over' | 'due' | 'turn'
    > | null
  } | null,
  held: Held
) {
  const hand = table?.hand
  const player = table?.players.find(p => p.id === held.id)
  return !!(
    player?.on &&
    hand &&
    !hand.over &&
    !hand.due &&
    hand.turn === player.id &&
    held.no === hand.no &&
    held.n === hand.n &&
    Array.isArray(held.x) &&
    held.x.length === 3 &&
    held.x.every((n, i) => Number.isInteger(n) && n >= 0 && n <= player.has[i])
  )
}

export type Reply =
  | RoomView
  | { hi: 1 }
  | { no: string }
  | { go: string }
  | { held: Held }
  | { look: { id: string; i: number[]; no: number; n: number } }

// Closing the line with this code means the room is gone; retrying cannot bring it back.
export const NO_SUCH_ROOM = 4404
