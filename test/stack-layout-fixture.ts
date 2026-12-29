import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

export function atBet() {
  const room = new Room()
  const { t } = room
  let seed = 71
  const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
  for (const id of ['Ann', 'Ben', 'Cam', 'Dan']) {
    E.sit(t, id, id)
    room.playerOf[id] = id
  }
  E.deal(t, rng, Date.now(), 'Ann')
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const actor = () => t.hand!.seats[t.hand!.turn].id
  while (!t.hand!.due) E.act(t, actor(), { k: 'check' })
  E.nextCard(t)
  while (actor() !== 'Ann') E.act(t, actor(), { k: 'check' })
  return room
}

export function request(room: Room, move: E.Move, i = 'bet') {
  const { no, n } = room.t.hand!
  return { t: 'act', i, no, n, move }
}
