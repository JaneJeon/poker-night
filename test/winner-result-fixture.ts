import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

const ids = ['a', 'b', 'c', 'd']
const names = [
  'Alexandria Lee',
  'Patricia North',
  '겨울밤테스트손님',
  '오래앉아있는손님'
]
const holdings: E.Chips[] = [
  [0, 0, 10],
  [6, 8, 20],
  [5, 12, 30],
  [5, 12, 20]
]

const cards = (s: string) =>
  s
    .split(' ')
    .map(c => '23456789TJQKA'.indexOf(c[0]) * 4 + 'chds'.indexOf(c[1]))

/** Give the real shuffle a deck with known hands, in the order the dealer deals them. */
function dealingKnownCards(): E.Rng {
  const hands = [
    'As Ad Ah Ac Ks Kd Kh',
    'Qs Qd Qh Qc 2s 3d 4h',
    'Js Jd Jh Jc 5s 6d 7h',
    '8c 8h 8d 8s 9c 9h 9d'
  ].map(cards)
  const drawn = hands[0].flatMap((_, i) => hands.map(hand => hand[i]))
  const deck = Array.from({ length: 52 }, (_, i) => i)
  const target = [...deck.filter(c => !drawn.includes(c)), ...drawn.reverse()]
  return below => {
    const i = below - 1
    const j = deck.indexOf(target[i])
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
    return j
  }
}

/** Four seats, with the chips from the case and two actual winners of different pots. */
export function winnerResultRoom() {
  const room = new Room()
  const { t } = room
  const tokens = ids.map(id => id.repeat(32))
  for (const [i, id] of ids.entries()) {
    E.sit(t, id, names[i])
    Object.assign(E.player(t, id), {
      has: holdings[i],
      chips: E.worth(holdings[i])
    })
    room.playerOf[tokens[i]] = id
    room.heard[`${tokens[i]} browser`] = room.now
  }
  E.deal(t, dealingKnownCards(), room.now, 'a')
  const h = t.hand!
  for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  const turn = () => h.seats[h.turn].id
  E.nextCard(t)
  while (h.street < 3) {
    while (!h.due) E.act(t, turn(), { k: 'check' })
    E.nextCard(t)
  }
  while (turn() !== 'b') E.act(t, turn(), { k: 'check' })
  E.act(t, 'b', { k: 'raise', to: 100 })
  while (!h.over) E.act(t, turn(), { k: turn() === 'd' ? 'fold' : 'call' })
  return { room, tokens }
}
