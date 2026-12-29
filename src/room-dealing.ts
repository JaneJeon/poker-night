// Dealing readiness belongs to the present players and their actual ante chips.
import * as E from './engine.ts'
import type { Room } from './room.ts'

export function funded(room: Room) {
  return room.t.players
    .filter(p => p.chips > 0 && room.online(p.id))
    .map(p => p.id)
}

// The last winner keeps the deck. When they cannot play it passes clockwise.
export function keeper(room: Room): string | null {
  const { players, dealer } = room.t
  if (E.playing(room.t)) return dealer
  const from = Math.max(
    0,
    players.findIndex(p => p.id === dealer)
  )
  const clockwise = [...players.slice(from), ...players.slice(0, from)]
  const who = funded(room)
  return (clockwise.find(p => who.includes(p.id)) ?? clockwise[0])?.id ?? null
}

function nextStatus(room: Room) {
  const dealer = room.keeper()
  const who = funded(room)
  const enough = who.length >= 2
  return { enough, ready: enough && E.canDeal(room.t, dealer, who) }
}

export function mayDeal(room: Room, me: string) {
  const hand = room.t.hand
  if (!hand || hand.over) return room.mayStart(me) && nextStatus(room).ready
  if (!hand.due) return false
  // The same person deals each card, even after folding. If they leave,
  // another person in the hand can deal.
  return (
    me === room.t.dealer ||
    (!room.online(room.t.dealer!) && hand.seats.some(s => s.id === me))
  )
}

export function dealNotice(room: Room, me: string | null) {
  if (!me) return { deal: false }
  if (E.playing(room.t)) return { deal: mayDeal(room, me) }
  const next = nextStatus(room)
  return {
    deal: room.mayStart(me) && next.ready,
    ...(next.enough && !next.ready ? { dealBlocked: 'change' as const } : {})
  }
}
