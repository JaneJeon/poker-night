import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

const R = '23456789TJQKA'
const S = 'chds'
const c = (s: string) =>
  s.split(' ').map(x => R.indexOf(x[0]) * 4 + S.indexOf(x[1]))
const beats = (a: string, b: string) =>
  expect(E.best(c(a)).score).toBeGreaterThan(E.best(c(b)).score)
const seeded =
  (n: number): E.Rng =>
  below => {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) % below
  }
const deal = (t: E.Table, ids: string[], rng: E.Rng) =>
  E.deal(t, rng, 0, t.dealer, ids)
// These play on as if the dealer deals the next card the moment it's due.
const on = (t: E.Table) => {
  while (t.hand && !t.hand.over && t.hand.due) E.nextCard(t)
}
const act = (t: E.Table, id: string, m: E.Move) => {
  E.act(t, id, m)
  on(t)
}
const pick = (t: E.Table, id: string, two: number[]) => {
  E.pick(t, id, two)
  on(t)
}
const skip = (t: E.Table, id: string) => {
  E.skip(t, id)
  on(t)
}
const own = (p: E.Player, n: number) => {
  p.chips = n
  p.has = [0, 0, n]
} // all in whites, so any amount can be paid
const table = (chips: number[], rng = seeded(1)) => {
  const t = E.newTable()
  // Seat everyone before replacing the real chips with the all-white fixture.
  chips.forEach((_, i) => E.sit(t, 'p' + i, 'P' + i))
  chips.forEach((n, i) => own(t.players[i], n))
  t.dealer = 'p0'
  deal(
    t,
    t.players.map(p => p.id),
    rng
  )
  return t
}
const chooseAll = (t: E.Table) => {
  for (const s of t.hand!.seats) pick(t, s.id, s.down.slice(0, 2))
}
const turn = (t: E.Table) => t.hand!.seats[t.hand!.turn].id
const worthOf = E.worth
const nope = (f: () => void, why: string) => expect(f).toThrow(why)
// Everyone checks until the given betting round.
const to = (t: E.Table, street: number) => {
  while (t.hand!.street < street) act(t, turn(t), { k: 'check' })
}

describe('hand ranking', () => {
  test('all 2,598,960 five-card hands fall into the known counts', () => {
    const n = new Array(9).fill(0)
    let royal = 0
    for (let a = 0; a < 48; a++)
      for (let b = a + 1; b < 49; b++)
        for (let d = b + 1; d < 50; d++)
          for (let e = d + 1; e < 51; e++)
            for (let f = e + 1; f < 52; f++) {
              const r = E.rank([a, b, d, e, f])
              n[r.cat]++
              if (r.cat === 8 && r.run === 'top') royal++
            }
    expect(n).toEqual([
      1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40
    ])
    expect(royal).toBe(4)
  }, 120000)
  test('A-2-3-4-5 is the lowest straight', () => {
    beats('2c 3d 4h 5s 6c', 'As 2s 3d 4h 5c')
    beats('As 2s 3d 4h 5c', 'Ac Ad Ah Ks Qs')
    beats('Tc Jd Qh Ks Ac', '9c Td Jh Qs Kc')
  })
  test('suits break exact ties, spade then diamond then heart then club', () => {
    beats('9s 9h Ac Kd Qh', '9d 9c As Kh Qc') // the pair decides, not the ace
    beats('9d 9c As Kh Qc', '9h 9c As Kh Qc')
    beats('As Kd Jh 9c 7c', 'Ad Ks Js 9s 7h')
    beats('Td Jc Qh Kc Ad', 'Tc Jd Qs Kd Ah')
    beats('Ac Kd Jh 9c 8c', 'As Kh Js 9s 7h') // numbers first, always
    beats('Kh Kc 4s 4d 9c', 'Ks Kd 3s 3d 9h')
  })
  test('best five of seven', () => {
    expect(E.best(c('2c 2d 9h 9s Kc Kd 4h')).ranks).toEqual([11, 7, 2])
    expect(E.best(c('2c 3c 4c 5c 9c 6d 7h')).cat).toBe(5)
    expect(E.best(c('8c 8d 8h 9s 9c 9d 4h')).ranks).toEqual([7, 6])
    expect(E.best(c('Ts Td Js Qh Kc Ac 2h')).score & 3).toBe(0) // leading card is the ace of clubs
  })
  test('agrees with a second evaluator written a different way', () => {
    // Works straight from seven cards with sets, instead of trying all 21 fives.
    const other = (h: number[]) => {
      const by = (f: (c: number) => number) => {
        const m = new Map<number, number[]>()
        for (const x of h) m.set(f(x), [...(m.get(f(x)) ?? []), x])
        return m
      }
      const ranks = by(x => x >> 2)
      const suits = by(x => x & 3)
      const run = (rs: Set<number>) => {
        for (let hi = 12; hi >= 4; hi--)
          if ([0, 1, 2, 3, 4].every(i => rs.has(hi - i))) return hi
        return [12, 0, 1, 2, 3].every(r => rs.has(r)) ? 3 : -1
      }
      const desc = (xs: number[]) => xs.sort((a, b) => b - a)
      const flush = [...suits.values()].find(v => v.length >= 5)
      if (flush) {
        const r = run(new Set(flush.map(x => x >> 2)))
        if (r >= 0) return [8, r]
      }
      const of = (n: number) =>
        desc([...ranks].filter(([, v]) => v.length >= n).map(([r]) => r))
      const rest = (used: number[], n: number) =>
        desc([...ranks.keys()].filter(r => !used.includes(r))).slice(0, n)
      const [q] = of(4)
      if (q !== undefined) return [7, q, ...rest([q], 1)]
      const [t] = of(3)
      const p = of(2).filter(r => r !== t)
      if (t !== undefined && p.length) return [6, t, p[0]]
      if (flush) return [5, ...desc(flush.map(x => x >> 2)).slice(0, 5)]
      const r = run(new Set(ranks.keys()))
      if (r >= 0) return [4, r]
      if (t !== undefined) return [3, t, ...rest([t], 2)]
      if (p.length >= 2) return [2, p[0], p[1], ...rest([p[0], p[1]], 1)]
      if (p.length) return [1, p[0], ...rest([p[0]], 3)]
      return [0, ...rest([], 5)]
    }
    const cmp = (a: number[], b: number[]) => {
      for (let i = 0; i < 6; i++)
        if ((a[i] ?? 0) !== (b[i] ?? 0))
          return Math.sign((a[i] ?? 0) - (b[i] ?? 0))
      return 0
    }
    const rng = seeded(7)
    let ties = 0
    for (let k = 0; k < 40000; k++) {
      const d: number[] = []
      while (d.length < 14) {
        const x = rng(52)
        if (!d.includes(x)) d.push(x)
      }
      const [a, b] = [d.slice(0, 7), d.slice(7)]
      const mine = E.best(a).score
      const yours = E.best(b).score
      expect(mine).not.toBe(yours) // nobody ever splits a pot
      const want = cmp(other(a), other(b))
      if (want === 0) {
        ties++
        expect(mine >> 2).toBe(yours >> 2)
      } else expect(Math.sign(mine - yours)).toBe(want)
    }
    expect(ties).toBeGreaterThan(0)
  }, 60000)
})

describe('the deal', () => {
  test('four down, everyone turns two up in their own time, then up, up, down', () => {
    const t = table([200, 200, 200])
    const h = t.hand!
    expect(h.seats.map(s => [s.down.length, s.up.length, s.paid])).toEqual([
      [4, 0, 1],
      [4, 0, 1],
      [4, 0, 1]
    ])
    const two = h.seats[0].down.slice(1, 3)
    pick(t, 'p0', two)
    expect(
      E.view(t, 'p1', () => true).hand!.seats.map(s => [
        s.up.length,
        s.hidden,
        s.ready
      ])
    ).toEqual([
      [2, 2, true],
      [0, 4, false],
      [0, 4, false]
    ]) // there to see at once
    nope(() => pick(t, 'p0', h.seats[0].down.slice(0, 2)), 'late') // and what lies there, lies there
    pick(t, 'p1', h.seats[1].down.slice(0, 2))
    expect(h.street).toBe(0)
    pick(t, 'p2', h.seats[2].down.slice(0, 2))
    expect(h.seats[0].up.slice(0, 2)).toEqual(two)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([
      [2, 3],
      [2, 3],
      [2, 3]
    ])
    to(t, 2)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([
      [2, 4],
      [2, 4],
      [2, 4]
    ])
    to(t, 3)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([
      [3, 4],
      [3, 4],
      [3, 4]
    ])
  })
  describe('deal.starts-at-best-open: every round is dealt clockwise from the best face-up hand', () => {
    // You deal and sit first, then Mom and Dad. The first two cards of each are the ones they show.
    const firstRound = (hands: string[]) => {
      const t = table(hands.map(() => 200))
      const { seats, deck } = t.hand!
      seats.forEach((s, i) => (s.down = c(hands[i])))
      const next = deck.slice(-hands.length).reverse()
      chooseAll(t)
      return { h: t.hand!, seats, next }
    }
    test('Mom shows Q 10, you show Q 4 and hide a 10, you deal: Mom gets the first card', () => {
      const { seats, next } = firstRound(['Qs 4h Th 2c', 'Qd Tc 3c 5d'])
      expect([seats[1].up[2], seats[0].up[2]]).toEqual(next)
    })
    test('with the same two ranks the suit of the higher card decides', () => {
      const { seats, next } = firstRound([
        'Qh Tc 2c 3c',
        'Qd Th 5c 6c',
        'Qs Td 7c 8c'
      ])
      expect([2, 0, 1].map(i => seats[i].up[2])).toEqual(next)
    })
    test('round 2 goes on from whoever is best after round 1', () => {
      const t = table([200, 200, 200], seeded(3))
      const h = t.hand!
      chooseAll(t)
      const lead = h.lead
      const next = [...h.deck].reverse().slice(0, 3)
      to(t, 2)
      expect([0, 1, 2].map(i => h.seats[(lead + i) % 3].up[3])).toEqual(next)
    })
  })
  test('deal.starts-at-best-open: changing hidden cards cannot choose who receives a card or bets first', () => {
    for (const [hidden, last] of [
      ['Qh Qs', 'Kh Ks Js'],
      ['2d 3c', '4s 7h 4d']
    ]) {
      const room = new Room()
      const t = room.t
      const players = ['a', 'b', 'c']
      for (const id of players) {
        E.sit(t, id, id)
        room.playerOf[id] = id
        room.heard[id + ' 1'] = room.now
      }
      E.deal(t, seeded(7), 0, 'a')
      const h = t.hand!
      const hands = [c('Kd 9c ' + hidden), c('8c Tc 2c 3h'), c('5h Jd 4h 6h')]
      const next = c('6c As Ah 6s 9d 8s ' + last)
      const used = new Set([...hands.flat(), ...next])
      expect(used.size).toBe(21)
      h.deck = [
        ...Array.from({ length: 52 }, (_, n) => n).filter(n => !used.has(n)),
        ...next.reverse()
      ]
      h.seats.forEach((seat, i) => {
        seat.down = hands[i]
        E.pick(t, seat.id, seat.down.slice(0, 2))
      })
      // K-9 receives first, A-J beats A-10 for the first wager. A pair
      // of nines leads the next wager and the last hidden deal changes nothing.
      for (const [first, lead] of [
        ['a', 'c'],
        ['c', 'a'],
        ['a', 'a']
      ]) {
        E.nextCard(t)
        for (const id of [...players, 'watching']) {
          const view = room.view(id)
          if (!view.hand) throw Error('Expected a live hand')
          expect(view.hand).toMatchObject({ first, lead, turn: lead })
          expect(!!view.options).toBe(id === lead)
          for (const s of view.hand.seats)
            if (s.id !== id) expect(s.down).toBeNull()
        }
        while (!h.over && !h.due) E.act(t, turn(t), { k: 'check' })
      }
    }
  })
  test('best face-up hand bets first: pair over ace, then suit', () => {
    const t = table([200, 200, 200])
    const h = t.hand!
    const set = (up: string[]) => {
      h.seats.forEach((s, i) => (s.up = c(up[i])))
    }
    chooseAll(t)
    h.street = 1
    set(['Ac Kd 9h', '4s 4c 2d', 'As Qd Jh'])
    h.deck.push(...c('2h 7c 8c')) // dealt from the leader, last card first
    to(t, 2)
    expect(turn(t)).toBe('p1')
    set(['Ah Kd 9h 3c', '4s 7c 2d 5h', 'As Kc 9d 3h'])
    h.lead = -1
    h.deck.push(...c('2h 7c 8c'))
    to(t, 3)
    expect(turn(t)).toBe('p2')
  })
  test('the winner deals next', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    while (!t.hand!.over) {
      const id = turn(t)
      act(t, id, id === 'p2' ? { k: 'check' } : { k: 'fold' })
    }
    expect(t.dealer).toBe('p2')
    deal(t, ['p0', 'p1', 'p2'], seeded(2))
    expect(t.hand!.seats.map(s => s.id)).toEqual(['p2', 'p0', 'p1'])
  })
})

describe('betting', () => {
  test('rounds two and three are unchanged by the round one opening limit', () => {
    for (const street of [2, 3]) {
      const t = table([200, 200, 200])
      chooseAll(t)
      to(t, street)
      expect(E.options(t, turn(t))!.max).toBe(199)
      act(t, turn(t), { k: 'raise', to: 60 })
    }
  })
  test('nothing is dealt until the dealer deals it, and what everyone bet can still be seen', () => {
    const t = table([200, 200, 200])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    expect([h.street, h.due, h.seats[0].up.length]).toEqual([0, true, 2])
    nope(() => E.act(t, 'p0', { k: 'check' }), 'notyou')
    E.nextCard(t)
    expect([h.street, h.due, h.seats[0].up.length]).toEqual([1, false, 3])
    nope(() => E.nextCard(t), 'late')
    E.act(t, turn(t), { k: 'raise', to: 3 })
    const by = h.by
    E.act(t, turn(t), { k: 'call' })
    E.act(t, turn(t), { k: 'call' })
    expect([
      h.street,
      h.due,
      h.by,
      worthOf(h.pot),
      h.seats.map(s => s.bet)
    ] as unknown).toEqual([1, true, by, 12, [3, 3, 3]])
    E.nextCard(t)
    expect([
      h.street,
      worthOf(h.pot),
      h.by,
      h.seats.map(s => s.bet)
    ] as unknown).toEqual([2, 12, null, [0, 0, 0]])
  })
  test.each([2, 3, 4])(
    'bet.round1-limits: %i antes cap the first bet',
    count => {
      const t = table(Array<number>(count).fill(200))
      chooseAll(t)
      const id = turn(t)
      const before = structuredClone(t)
      expect(E.options(t, id)!.max).toBe(count)
      nope(() => act(t, id, { k: 'raise', to: count + 1 }), 'size')
      expect(t).toEqual(before)
      act(t, id, { k: 'raise', to: count })
      expect(worthOf(t.hand!.pot)).toBe(count * 2)
      expect(E.total(t)).toEqual(E.total(before))
    }
  )
  test('bet.round1-limits: antes remain in the opening limit after a fold', () => {
    const t = table([200, 200, 200, 200])
    skip(t, 'p0') // Fold during the choice of two cards.
    for (const s of t.hand!.seats.filter(s => !s.folded))
      pick(t, s.id, s.down.slice(0, 2))
    expect(E.options(t, turn(t))!.max).toBe(4)
    act(t, turn(t), { k: 'check' })
    expect(E.options(t, turn(t))!.max).toBe(4)
  })
  test('bet.round1-limits: a new seat without an ante does not increase the opening limit', () => {
    const t = E.newTable()
    for (const id of ['a', 'b', 'c']) E.sit(t, id, id)
    E.deal(t, seeded(1))
    E.sit(t, 'd', 'd')
    chooseAll(t)
    expect(E.options(t, turn(t))!.max).toBe(3)
  })
  test('a saved round one opening of four remains payable after the opening rule changes', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    const h = t.hand!
    const bettor = h.seats[h.turn]
    act(t, bettor.id, { k: 'raise', to: 3 })
    // A room saved by the earlier engine could have one more white in this opening.
    const p = E.player(t, bettor.id)
    own(p, p.chips - 1)
    bettor.bet = h.high = 4
    bettor.paid = 5
    bettor.put = [0, 0, 4]
    bettor.last!.n = 4
    h.did!.bet = h.did!.n = 4
    h.did!.c = [0, 0, 4]
    h.pot = [0, 0, 7]
    const restored = JSON.parse(JSON.stringify(t)) as E.Table
    expect(E.options(restored, turn(restored))!.call).toBe(4)
    while (restored.hand!.street === 1)
      act(restored, turn(restored), { k: 'call' })
    expect(E.worth(restored.hand!.pot)).toBe(15)
    expect(E.total(restored)).toEqual(E.total(t))
  })
  test('bet.round1-limits: the call counts in each payment, including a second raise by the opener', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    const total = E.total(t)
    for (const [pot, call, target] of [
      [3, 0, 3],
      [6, 3, 6],
      [12, 6, 12],
      [24, 9, 27],
      [48, 21, 54]
    ]) {
      const id = turn(t)
      expect(E.options(t, id)).toMatchObject({ call, max: target })
      const before = structuredClone(t)
      nope(() => act(t, id, { k: 'raise', to: target + 1 }), 'size')
      expect(t).toEqual(before)
      act(t, id, { k: 'raise', to: target })
      expect(E.worth(t.hand!.pot)).toBe(2 * pot)
      expect(E.total(t)).toEqual(total)
    }
  })
  test('bet.round1-limits: a smaller raise and a fold leave all paid chips in the limit', () => {
    const t = table([200, 200, 200, 200])
    chooseAll(t)
    act(t, turn(t), { k: 'raise', to: 2 })
    act(t, turn(t), { k: 'raise', to: 5 })
    act(t, turn(t), { k: 'fold' })
    act(t, turn(t), { k: 'call' })
    expect(E.options(t, turn(t))).toMatchObject({ call: 3, max: 18 })
  })
  test('nobody goes all in in round 1, by raising or by calling', () => {
    const t = table([30, 200, 200])
    const h = t.hand!
    chooseAll(t)
    to(t, 1)
    act(t, turn(t), { k: 'raise', to: 3 })
    for (const amount of [6, 12, 24])
      act(t, turn(t), { k: 'raise', to: amount })
    expect(E.options(t, turn(t))!.max).toBe(28)
    nope(() => act(t, turn(t), { k: 'raise', to: 29 }), 'size') // p0 has 29 after the ante, so 29 would take all of it
    act(t, turn(t), { k: 'raise', to: 28 })
    while (h.street === 1) act(t, turn(t), { k: 'call' })
    expect(t.players[0].chips).toBe(1)
    // The limit belongs to round 1. In round 2 the last chip can go in.
    while (turn(t) !== 'p0') act(t, turn(t), { k: 'check' })
    act(t, 'p0', { k: 'raise', to: 1 })
    expect(t.players[0].chips).toBe(0)
  })
  test('in round 1, the limit goes up again once the person it protected folds', () => {
    const t = table([7, 200, 100])
    chooseAll(t)
    act(t, turn(t), { k: 'raise', to: 3 })
    expect(turn(t)).toBe('p0')
    expect(E.options(t, 'p0')!.max).toBe(5)
    act(t, 'p0', { k: 'fold' })
    expect(E.options(t, turn(t))!.max).toBe(6)
  })
  test('with one chip left after the ante, round 1 is only checks', () => {
    const t = table([2, 200, 200])
    chooseAll(t)
    to(t, 1)
    expect(E.options(t, turn(t))!.max).toBe(0)
  })
  test('the last round has no limit', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    to(t, 3)
    act(t, turn(t), { k: 'raise', to: 199 })
    expect(t.hand!.high).toBe(199)
  })
  test('a check can be followed by a raise', () => {
    const t = table([200, 200])
    chooseAll(t)
    const a = turn(t)
    act(t, a, { k: 'check' })
    act(t, turn(t), { k: 'raise', to: 2 })
    expect(turn(t)).toBe(a)
    act(t, a, { k: 'raise', to: 4 })
    act(t, turn(t), { k: 'call' })
    expect(t.hand!.street).toBe(2)
  })
  test('out of turn, checking a bet, and nonsense are refused', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    const id = turn(t)
    const idle = t.players.find(p => p.id !== id)!.id
    nope(() => act(t, idle, { k: 'check' }), 'notyou')
    nope(() => act(t, id, { k: 'call' }), 'bad')
    for (const bad of [0, -5, 1.5, NaN, Infinity, '3'])
      nope(() => act(t, id, { k: 'raise', to: bad as number }), 'size')
    act(t, id, { k: 'raise', to: 2 })
    nope(() => act(t, turn(t), { k: 'check' }), 'bad')
    nope(() => pick(t, id, [1, 2]), 'late')
    nope(() => E.deal(t, seeded(1)), 'busy')
  })
  test('everyone folds: the winner has the pot at once, and nothing is shown', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    act(t, turn(t), { k: 'raise', to: 3 })
    const bettor = t.hand!.seats.find(s => s.bet === 3)!.id
    act(t, turn(t), { k: 'fold' })
    act(t, turn(t), { k: 'fold' })
    const o = t.hand!.over!
    expect([
      o.win,
      o.showdown,
      o.gain,
      o.back,
      o.shown,
      o.best,
      o.swaps
    ]).toEqual([
      bettor,
      false,
      { [bettor]: 3 },
      { id: bettor, n: 3, c: [0, 0, 3] },
      [],
      {},
      []
    ])
    expect([E.player(t, bettor).chips, t.dealer, t.hand!.pot]).toEqual([
      202,
      bettor,
      [0, 0, 0]
    ])
    expect(E.view(t, 'zz', () => true).hand!.seats.every(s => !s.down)).toBe(
      true
    )
  })
  test('you can fold on any turn of yours, also when a check is free, and then you never show', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    for (const street of [1, 2, 3]) {
      to(t, street)
      expect(E.options(t, turn(t))!.check).toBe(true)
    }
    const id = turn(t)
    act(t, id, { k: 'fold' })
    expect(t.hand!.seats.find(s => s.id === id)!.last!.k).toBe('fold')
    while (!t.hand!.over) act(t, turn(t), { k: 'check' })
    expect(t.hand!.over.showdown).toBe(true)
    expect(t.hand!.over.shown).not.toContain(id)
    expect(
      E.view(t, 'zz', () => true).hand!.seats.find(s => s.id === id)
    ).toMatchObject({ folded: true, down: null, up: [], hidden: 0 })
  })
  test('after the last bet everyone still in shows at once', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    to(t, 3)
    act(t, turn(t), { k: 'raise', to: 2 })
    act(t, turn(t), { k: 'call' })
    act(t, turn(t), { k: 'call' })
    const o = t.hand!.over!
    const v = E.view(t, 'zz', () => true).hand!
    expect(o.shown).toEqual(v.seats.map(s => s.id))
    expect(v.seats.every(s => s.down!.length === 3)).toBe(true)
    expect(o.best[o.win].cards).toHaveLength(5)
    expect(o.gain).toEqual({ [o.win]: 9 })
  })
})

describe('all in', () => {
  test('side pots: worked example', () => {
    // A 30 all in, B 80 all in, C 100, D folded after paying 50.
    const s = (id: string, paid: number, folded = false) => ({
      id,
      paid,
      folded
    })
    expect(
      E.split([s('A', 30), s('B', 80), s('C', 80), s('D', 50, true)])
    ).toEqual([
      { n: 120, who: ['A', 'B', 'C'] },
      { n: 120, who: ['B', 'C'] }
    ])
  })
  test('a short stack only wins what it matched, and the rest is dealt out with no more betting', () => {
    const t = table([10, 200, 200])
    const h = t.hand!
    chooseAll(t)
    to(t, 3)
    h.seats[0].down = c('As Ad Ah')
    h.seats[0].up = c('Ac Ks Kd Kh')
    h.seats[1].down = c('Qs Qd Qh')
    h.seats[1].up = c('Qc 2s 3d 4h')
    h.seats[2].down = c('Js Jd Jh')
    h.seats[2].up = c('Jc 5s 6d 7h')
    while (turn(t) !== 'p1') act(t, turn(t), { k: 'check' })
    act(t, 'p1', { k: 'raise', to: 100 })
    while (!h.over) act(t, turn(t), { k: 'call' })
    expect(h.over.pots.map(p => [p.n, p.win])).toEqual([
      [30, 'p0'],
      [182, 'p1']
    ])
    expect(t.players.map(p => p.chips)).toEqual([30, 281, 99])
    expect(t.dealer).toBe('p0') // the best hand won, even though p1 took more chips from the side pot
  })
  test('taking or lending from one won heap does not put another winner’s heap away', () => {
    const t = table([10, 200, 200])
    const h = t.hand!
    chooseAll(t)
    to(t, 3)
    h.seats[0].down = c('As Ad Ah')
    h.seats[0].up = c('Ac Ks Kd Kh')
    h.seats[1].down = c('Qs Qd Qh')
    h.seats[1].up = c('Qc 2s 3d 4h')
    h.seats[2].down = c('Js Jd Jh')
    h.seats[2].up = c('Jc 5s 6d 7h')
    while (turn(t) !== 'p1') act(t, turn(t), { k: 'check' })
    act(t, 'p1', { k: 'raise', to: 199 })
    while (!h.over) act(t, turn(t), { k: 'call' })
    const over = structuredClone(h.over)
    expect(over.gain).toEqual({ p0: 30, p1: 380 })
    expect(E.stacks(t, 'p0')).toEqual(E.NONE)
    expect(E.stacks(t, 'p1')).toEqual(E.NONE)
    nope(() => E.stackWinnings(t, 'p2'), 'late')
    E.lend(t, 'p0', 'p2', [0, 0, 5], true)
    expect(h.over).toEqual({ ...over, stacked: ['p0'] })
    expect(E.stacks(t, 'p0')).toEqual([0, 0, 25])
    expect(E.stacks(t, 'p1')).toEqual(E.NONE)
    // The all-white fixture already exceeds the case, so supply the fourth stack separately.
    const late = E.newTable()
    E.sit(late, 'p3', 'P3')
    t.players.push(late.players[0])
    nope(() => E.swap(t, 'p3', 1, 'p1'), 'none')
    expect(h.over).toEqual({ ...over, stacked: ['p0'] })
    E.stackWinnings(t, 'p1')
    E.stackWinnings(t, 'p1')
    E.swap(t, 'p3', 1, 'p1')
    expect(h.over).toEqual({ ...over, stacked: ['p0', 'p1'] })
    expect(E.stacks(t, 'p1')).toEqual([0, 1, 370])
  })
  test('when the dealer gives up their seat, the deal passes clockwise', () => {
    const t = table([200, 200, 200])
    E.abandon(t)
    t.dealer = 'p1'
    E.leave(t, 'p1')
    expect(t.dealer).toBe('p2')
    E.leave(t, 'p2')
    expect(t.dealer).toBe('p0')
  })
  test('nobody is asked to act when there is no one left to bet against', () => {
    const t = table([10, 200, 200])
    const h = t.hand!
    chooseAll(t)
    to(t, 2)
    while (h.street === 2) {
      const id = turn(t)
      act(
        t,
        id,
        h.high === 0
          ? { k: 'raise', to: 4 }
          : id !== 'p0' && h.high < 50
            ? { k: 'raise', to: 50 }
            : { k: 'call' }
      )
    }
    expect(t.players[0].chips).toBe(0)
    act(t, turn(t), { k: 'fold' })
    expect(h.over?.showdown).toBe(true) // the other two turn their cards over; no free win for the short stack
    expect(h.over!.pots.map(p => p.who.length)).toEqual([2, 1])
  })
  test('ante can put you all in', () => {
    const t = table([1, 1, 200])
    chooseAll(t)
    expect(t.hand!.over).not.toBeNull()
    expect(
      t.hand!.seats.every(s => s.down.length === 3 && s.up.length === 4)
    ).toBe(true)
  })
})

describe('someone goes quiet', () => {
  test('while choosing, they fold; on their turn, a free check first', () => {
    const t = table([200, 200, 200])
    pick(t, 'p0', t.hand!.seats[0].down.slice(0, 2))
    nope(() => skip(t, 'p0'), 'late')
    skip(t, 'p1')
    pick(t, 'p2', t.hand!.seats[2].down.slice(0, 2))
    expect(t.hand!.street).toBe(1)
    const id = turn(t)
    skip(t, id)
    expect(t.hand!.seats.find(s => s.id === id)!.last!.k).toBe('check')
    act(t, turn(t), { k: 'raise', to: 2 })
    skip(t, id)
    expect(t.hand!.over!.showdown).toBe(false)
  })
})

test('when it’s over the paper says how everybody did, and an open hand is given back first', () => {
  const t = table([E.STACK, E.STACK])
  skip(t, 'p0')
  expect(E.settle(t)).toEqual([
    { name: 'P0', net: -1 },
    { name: 'P1', net: 1 }
  ])
  deal(
    t,
    t.players.map(p => p.id),
    seeded(3)
  )
  expect(E.playing(t)).toBe(true)
  expect(E.settle(t)).toEqual([
    { name: 'P0', net: -1 },
    { name: 'P1', net: 1 }
  ])
  expect(t.hand).toBe(null)
})

test('an abandoned hand gives everyone their chips back', () => {
  const t = table([200, 200, 200])
  chooseAll(t)
  act(t, turn(t), { k: 'raise', to: 3 })
  for (const amount of [6, 12, 27, 54, 90])
    act(t, turn(t), { k: 'raise', to: amount })
  E.abandon(t)
  expect([t.hand, ...t.players.map(p => p.chips)]).toEqual([
    null,
    200,
    200,
    200
  ])
})

function trySeat(t: E.Table, id: string, name: string) {
  const snapshot = structuredClone(t)
  try {
    E.sit(t, id, name)
    return true
  } catch (e) {
    if (!(e instanceof E.Nope) || e.message !== 'case') throw e
    expect(t).toEqual(snapshot)
    return false
  }
}

// What must always be true, whatever anybody does. `want` is every chip there should be, by colour.
const on1 = () => true
function sound(t: E.Table, want: E.Chips) {
  const bad = (why: string) => {
    throw new Error(why + ' ' + JSON.stringify(t))
  }
  if (want.some((n, i) => n > E.CASE_CAPACITY[i])) bad('case capacity')
  if (E.total(t).some((n, i) => n !== want[i]))
    bad(
      `there should be ${want.join()} chips and there are ${E.total(t).join()}`
    )
  for (const p of t.players)
    if (
      E.worth(p.has) !== p.chips ||
      p.has.some(n => n < 0 || !Number.isInteger(n))
    )
      bad('stacks')
  const h = t.hand
  if (
    h &&
    (h.pot.some(n => n < 0) ||
      E.worth(h.pot) !== (h.over ? 0 : h.seats.reduce((n, s) => n + s.paid, 0)))
  )
    bad('pile')
  // Whoever owes something can put it in, or change something on the way there.
  for (const p of t.players) {
    const { pay } = E.view(t, p.id, on1)
    const s = h?.seats.find(s => s.id === p.id)
    const owes =
      p.chips && E.playing(t) && s && !s.folded && h!.street
        ? Math.min(h!.high - s.bet, p.chips)
        : 0
    if ((pay?.n ?? 0) !== owes) bad(`${p.id} owes ${owes}`)
    if (pay && !pay.c && !pay.change) bad(`${p.id} is stuck`)
    if (pay?.c && E.worth(pay.c) - E.worth(pay.back) !== owes) bad('pay')
  }
}
// Uneven stacks, but only with chips that came out of the case.
const uneven = (t: E.Table, rng: E.Rng) => {
  for (let k = rng(150); k > 0; k--) {
    const a = t.players[rng(t.players.length)]
    const b = t.players[rng(t.players.length)]
    const i = rng(3)
    const n = Math.min(a.has[i], 1 + rng(5))
    const c: E.Chips = [0, 0, 0]
    c[i] = n
    a.has = E.plus(a.has, c, -1)
    b.has = E.plus(b.has, c)
    a.chips = E.worth(a.has)
    b.chips = E.worth(b.has)
  }
}

test('change out of the pile never comes out of somebody’s bet while a person can change it', () => {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c']) E.sit(t, id, id)
  E.deal(t, seeded(5), 0, 'a', ['a', 'b', 'c'])
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const next = () => t.hand!.seats[t.hand!.turn].id
  const one = next()
  E.act(t, one, { k: 'raise', to: 3 })
  const two = next()
  E.act(t, two, { k: 'raise', to: 4 })
  const me = next()
  expect(t.hand!.pot).toEqual([0, 0, 10]) // three antes and seven in bets
  expect(() => E.swap(t, me, 1, 'pot')).toThrow() // ten whites lie there, but seven of them are bets
  expect(E.changer(t, me, 1)!.who).not.toBe('pot')
  // Nobody has ten whites any more: then the bets help out, and nobody is stuck.
  const mine = E.player(t, me)
  for (const id of [one, two]) {
    const p = E.player(t, id)
    const whites: E.Chips = [0, 0, Math.max(0, p.has[2] - 9)]
    p.has = E.plus(p.has, whites, -1)
    p.chips = E.worth(p.has)
    mine.has = E.plus(mine.has, whites)
    mine.chips = E.worth(mine.has)
  }
  expect(E.changer(t, me, 1)!.who).toBe('pot')
})

test('exchange.from-real-chips: a room keeps the paid chips on their bet spots during loose change', () => {
  const room = new Room(undefined, 1)
  const t = room.t
  for (const id of ['a', 'b', 'c']) {
    E.sit(t, id, id)
    room.playerOf[id] = id
  }
  E.deal(t, seeded(23), 0, 'a', ['a', 'b', 'c'])
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  E.act(t, 'c', { k: 'raise', to: 3 })
  E.act(t, 'a', { k: 'call' })
  E.act(t, 'b', { k: 'call', c: [0, 1, 0] })
  E.nextCard(t)
  E.act(t, 'a', { k: 'raise', to: 7 })
  E.act(t, 'b', { k: 'call', c: [0, 1, 0] })
  E.act(t, 'c', { k: 'raise', to: 294 })
  const h = t.hand!
  const before = E.total(t)
  expect(h.pot).toEqual([4, 10, 20])
  // React practice remembers the visible arrangement itself.
  const practice = structuredClone(t)
  E.swap(practice, 'b', 2, 'pot')
  expect(practice.hand!.seats.map(s => s.put)).toEqual(h.seats.map(s => s.put))
  // The red in the loose heap can be changed without touching anyone's bet.
  expect(room.take('b', { t: 'swap', k: 2, with: 'pot' })).toBe(true)
  expect(t.news?.back).toEqual([0, 1, 0])
  expect(h.seats.map(s => s.put)).toEqual([
    [0, 0, 7],
    [0, 0, 7],
    [4, 9, 4]
  ])
  expect(h.pot).toEqual([4, 9, 30])
  expect(E.total(t)).toEqual(before)
})

// A few thousand take seconds. The rarest things have to have happened as well when it's 20,000 (.github/workflows/ci.yml).
const HANDS = Number(process.env.RANDOM_HANDS ?? 3000)
test(`${HANDS} random hands: every colour adds up after every step, nobody is ever stuck, hidden cards never leak`, () => {
  const rng = seeded(98)
  const did: Record<string, number> = {}
  const note = (k: string) => {
    did[k] = (did[k] ?? 0) + 1
  }
  function tryRaise(t: E.Table, to: number, ok: () => void) {
    const h = t.hand!
    const me = h.seats[h.turn]
    const id = me.id
    const p = E.player(t, id)
    const black = h.street > 1
    if (!E.exact(p.has, to - me.bet, black)) {
      nope(() => E.act(t, id, { k: 'raise', to }), 'change')
      note('changed to raise')
    }
    for (let c, n = 0; (c = E.needs(t, id, to - me.bet, black)); ok()) {
      expect(n++).toBeLessThan(40)
      E.swap(t, id, c.k, c.who)
    }
    if (E.exact(p.has, to - me.bet, black)) E.act(t, id, { k: 'raise', to })
    else {
      expect([black, E.changer(t, id, 0)]).toEqual([false, null])
      nope(() => E.act(t, id, { k: 'raise', to }), 'size')
      note('not enough small chips to raise in round 1')
      E.act(t, id, { k: 'fold' })
    }
  }
  let hands = 0
  let name = 0
  while (hands < HANDS) {
    let t = E.newTable()
    const n = 2 + rng(3)
    for (let i = 0; i < n; i++) E.sit(t, 'p' + name, 'P' + name++)
    let want = E.total(t)
    expect(want).toEqual([4 * n, 8 * n, 20 * n])
    uneven(t, rng)
    const ok = () => sound(t, want)
    const anyone = () => t.players[rng(t.players.length)]
    // Things that can happen at any moment.
    const aside = () => {
      const p = anyone()
      const was = p.chips
      if (rng(3) === 0) {
        const k = rng(4)
        const who = ['pot', undefined, anyone().id][rng(3)]
        const can = who ? null : E.view(t, p.id, on1).changes[k]
        const street = t.hand && E.playing(t) ? t.hand.street : 9
        const black = t.hand?.pot[0]
        try {
          const c = E.swap(t, p.id, k, who)
          note(['black broken', 'red broken', 'whites up', 'reds up'][k])
          if (who === undefined) expect(can).toEqual(c)
          expect([E.worth(c.give), p.chips]).toEqual([E.worth(c.get), was])
          if (street < 2 && t.hand!.pot[0] > black!) {
            note('black into the pile in round 1')
            for (const q of t.players)
              if (q !== p) expect(q.has[1] * 10 + q.has[2]).toBeLessThan(50)
          }
        } catch (e) {
          if (!(e instanceof E.Nope)) throw e
          if (who === undefined) expect(can).toBeNull()
        }
        ok()
      }
      const broke = t.players.find(p => !p.chips)
      const rich = anyone()
      if (broke && rng(4) === 0) {
        const c = rich.has.map(n => rng(Math.min(4, n) + 1)) as E.Chips
        try {
          E.lend(t, rich.id, broke.id, c)
          note('lent')
          expect(broke.chips).toBe(E.worth(c))
        } catch (e) {
          if (!(e instanceof E.Nope)) throw e
        }
        ok()
      }
      if (rng(60) === 0 && t.players.length > 2) {
        const was = t.players.map(p => p.chips)
        const i = t.players.indexOf(p)
        try {
          E.leave(t, p.id)
          note('left')
          expect(t.players.map(p => p.chips)).toEqual(
            was.filter((_, j) => j !== i)
          )
          const gone = E.plus(want, E.total(t), -1)
          expect([E.worth(gone), gone.every(n => n >= 0)]).toEqual([
            was[i],
            true
          ])
          want = E.total(t)
        } catch (e) {
          if (!(e instanceof E.Nope)) throw e
        }
        ok()
      }
      if (rng(40) === 0 && t.players.length < 4) {
        const was = E.total(t)
        if (trySeat(t, 'p' + name, 'P' + name++)) {
          note('sat')
          want = E.total(t)
          expect(E.worth(E.plus(want, was, -1))).toBe(300)
        }
        ok()
      }
    }
    ok()
    evening: for (let k = 0; k < 40 && hands < HANDS; k++) {
      for (let j = 0; j < 6; j++) aside()
      const all = t.players.filter(p => p.chips)
      expect(E.view(t, null, on1).all).toBe(all.length === 1 ? all[0].id : null)
      if (all.length < 2) break
      if (t.hand) expect(t.hand.over).not.toBeNull() // the old cards still lie there
      const who = t.players.filter(() => rng(8))
      const can = who.filter(p => p.chips)
      const was = t.players.map(p => p.chips)
      const none = can.filter(p => !p.has[2]).map(p => p.id)
      if (can.length < 2) {
        nope(
          () =>
            deal(
              t,
              who.map(p => p.id),
              rng
            ),
          'few'
        )
        continue
      }
      deal(
        t,
        who.map(p => p.id),
        rng
      )
      hands++
      ok()
      // One white from everybody who takes part and nothing from anybody else, whatever had to be changed for it.
      expect(t.hand!.seats.map(s => s.id).sort()).toEqual(
        can.map(p => p.id).sort()
      )
      expect(t.hand!.pot).toEqual([0, 0, can.length])
      expect(t.players.map(p => p.chips)).toEqual(
        was.map((n, i) => n - +can.includes(t.players[i]))
      )
      for (const id of none)
        expect(t.hand!.changed.some(c => c.id === id)).toBe(true)
      if (t.hand!.changed.length) note('changed for the white')
      const h = t.hand!
      const own = (id: string) => {
        const p = E.player(t, id)
        return p.chips + (p.lent ?? 0)
      }
      const stand = Object.fromEntries(h.seats.map(s => [s.id, own(s.id) + 1]))
      for (let step = 0; !h.over; step++) {
        expect(step).toBeLessThan(300)
        if (rng(3) === 0) {
          aside()
        }
        const lent = t.players.map(p => p.lent ?? 0)
        if (rng(400) === 0) {
          E.abandon(t)
          note('called off')
          ok()
          for (const s of h.seats) expect(own(s.id)).toBe(stand[s.id])
          continue evening
        }
        if (h.due) E.nextCard(t)
        else if (h.street === 0) {
          const s = h.seats.find(s => !s.pick && !s.folded)!
          if (rng(40)) E.pick(t, s.id, [s.down[rng(2)], s.down[2 + rng(2)]])
          else E.skip(t, s.id)
        } else {
          const id = turn(t)
          const o = E.options(t, id)!
          const roll = rng(20)
          const me = h.seats[h.turn]
          const p = E.player(t, id)
          const black = h.street > 1
          if (h.street === 1 && o.max)
            expect(o.max - me.bet).toBeLessThanOrEqual(E.worth(h.pot))
          const had = h.street === 1 ? t.players.filter(p => p.chips > 0) : []
          if (roll < 7 && o.max) {
            const to =
              o.min +
              rng(rng(3) ? Math.min(6, o.max - o.min + 1) : o.max - o.min + 1)
            tryRaise(t, to, ok)
          } else if (o.check) E.act(t, id, { k: rng(12) ? 'check' : 'fold' })
          else if (roll < 17) {
            for (let c, n = 0; (c = E.view(t, id, on1).pay!.change); ok()) {
              expect(n++).toBeLessThan(40)
              nope(() => E.act(t, id, { k: 'call' }), 'change')
              E.swap(t, id, c.k, c.who)
              note('changed to call')
            }
            const { pay } = E.view(t, id, on1)
            const was = p.chips
            const { pot } = h
            if (E.worth(pay!.back)) note('too big a chip')
            if (!black && pay!.c![0]) {
              note('called with a black in round 1')
              expect(E.exact(p.has, o.call, false)).toBeNull()
              for (const q of t.players)
                if (q !== p) expect(q.has[1] * 10 + q.has[2]).toBeLessThan(50)
            }
            E.act(t, id, rng(2) ? { k: 'call' } : { k: 'call', c: pay!.c! })
            expect(h.did).toMatchObject({ id, c: pay!.c, back: pay!.back })
            // A call that ends the betting can send back what the caller could not match.
            if (h.back && !h.over) {
              note('given back at the end of a round')
              expect(E.worth(h.pot)).toBe(E.worth(pot) + o.call - h.back.n)
            } else if (!h.over) {
              expect(p.chips).toBe(was - o.call)
              expect(h.pot).toEqual(E.plus(E.plus(pot, pay!.c!), pay!.back, -1))
            }
          } else if (rng(4)) E.act(t, id, { k: 'fold' })
          else E.skip(t, id)
          for (const p of had) expect(p.chips).toBeGreaterThan(0) // round 1 never takes a last chip
        }
        ok()
        expect(t.players.map(p => p.lent ?? 0)).toEqual(lent)
        if (rng(8) === 0)
          for (const p of [...t.players.map(p => p.id), null]) {
            const v = E.view(t, p, on1)
            const sent = JSON.stringify(v)
            expect(sent).not.toContain('"deck"')
            v.hand!.seats.forEach((s, i) => {
              const may =
                s.id === p ||
                (h.faceUp && !s.folded) ||
                h.over?.shown.includes(s.id)
              if (!may) {
                expect(s.down).toBeNull()
                if (s.folded) expect(s.up).toEqual([])
              } else expect(s.down).toEqual(h.seats[i].down)
            })
          }
      }
      const o = h.over
      const seen = [...h.deck, ...h.seats.flatMap(s => [...s.down, ...s.up])]
      expect(new Set(seen).size).toBe(52)
      // Everybody has what they had, less what they paid, plus what they won. The winner has left one in.
      for (const s of h.seats)
        expect(own(s.id)).toBe(stand[s.id] - s.paid + (o.gain[s.id] ?? 0))
      expect([t.dealer, h.pot]).toEqual([o.win, [0, 0, 0]])
      for (const id in o.got) expect(E.worth(o.got[id])).toBe(o.gain[id])
      for (const c of o.swaps) expect(E.worth(c.give)).toBe(E.worth(c.get))
      if (o.swaps.length) note('changed to pay out')
      if (o.pots.length > 1) note('side pots')
      if (o.bySuit) note('by suit')
      if (o.back) note('given back')
      if (h.faceUp) note('all in')
    }
    if (rng(3) === 0) {
      const people = t.players
      t = E.newTable()
      for (const { id, name } of people) E.sit(t, id, name)
      want = E.plus(E.NONE, E.CASE, people.length)
      ok()
      note('new room')
    }
  }
  // Keep the random hands intact. Also play the long sequence of raises
  // it now takes to exhaust the smaller chips before a black can be split.
  {
    const t = E.newTable()
    for (const id of ['a', 'b']) E.sit(t, id, id)
    E.deal(t, seeded(1), 0, 'a')
    chooseAll(t)
    const before = E.total(t)
    const ok = () => sound(t, before)
    for (const to of [2, 4, 10, 20, 42, 84, 170, 298]) {
      expect(E.options(t, turn(t))!.max).toBe(to)
      tryRaise(t, to, ok)
      ok()
    }
    expect(t.hand!.over?.showdown).toBe(false)
  }
  if (HANDS < 20000) return
  console.log(did)
  for (const k of [
    'side pots',
    'by suit',
    'given back',
    'given back at the end of a round',
    'all in',
    'called off',
    'lent',
    'left',
    'sat',
    'new room',
    'too big a chip',
    'changed to call',
    'changed to raise',
    'changed to pay out',
    'changed for the white',
    'black into the pile in round 1',
    'called with a black in round 1',
    'not enough small chips to raise in round 1'
  ])
    expect(did[k] ?? 0, k).toBeGreaterThan(0)
}, 300000)

test('the chips each of them put in this round are known, until the next card', () => {
  const t = table([300, 300, 300])
  const put = (id: string) =>
    E.view(t, null, () => true).hand!.seats.find(s => s.id === id)!
  const ok = () => {
    for (const s of t.hand!.seats) expect(E.worth(put(s.id).put)).toBe(s.bet)
  }
  chooseAll(t)
  ok()
  const a = turn(t)
  act(t, a, { k: 'raise', to: 3 })
  expect(put(a).put).toEqual([0, 0, 3])
  const b = turn(t)
  act(t, b, { k: 'call' })
  act(t, turn(t), { k: 'raise', to: 9 })
  ok()
  act(t, a, { k: 'call' })
  expect(put(a).put).toEqual([0, 0, 9]) // more of theirs on top of what stood there
  E.act(t, b, { k: 'fold' })
  expect(put(b).put).toEqual([0, 0, 3]) // folded, but their chips are still in
  on(t)
  for (const s of t.hand!.seats) expect(put(s.id).put).toEqual([0, 0, 0]) // the next card comes, and it's all one pile
})

test('someone who was gone can tell what happened', () => {
  const t = E.newTable()
  for (const x of ['a', 'b', 'c']) E.sit(t, x, x)
  const rng = (n: number) => Math.floor(Math.random() * n)
  deal(t, ['a', 'b', 'c'], rng)
  for (const s of t.hand!.seats) pick(t, s.id, s.down.slice(0, 2))
  const who = t.hand!.seats[t.hand!.turn].id
  skip(t, who)
  expect(
    E.view(t, who, () => true).hand!.seats.find(s => s.id === who)!.gone
  ).toBe(true)
  let n = 0
  while (!t.hand!.over && n++ < 60) {
    const id = t.hand!.seats[t.hand!.turn].id
    act(t, id, E.options(t, id)!.check ? { k: 'check' } : { k: 'call' })
    if (id === who && !t.hand!.over)
      expect(t.hand!.seats.find(s => s.id === who)!.gone).toBe(false)
  }
  // The cards stay for everybody until the next ones are dealt, and the winner deals those.
  const won = t.dealer!
  const old = t.hand!
  expect(E.view(t, 'a', () => true).hand!.over!.win).toBe(won)
  E.deal(t, rng)
  expect(t.hand!.no).toBe(old.no + 1)
  expect([t.hand!.seats[0].id, t.hand!.over]).toEqual([won, null])
})

describe('chips are real', () => {
  const two = () => {
    const t = E.newTable()
    for (const x of ['a', 'b', 'c']) E.sit(t, x, x)
    return t
  }
  test('everyone starts with the same case', () =>
    expect(two().players.map(p => [p.has, p.chips])).toEqual(
      Array(3).fill([[4, 8, 20], 300])
    ))
  test('one press puts a white in for everybody who takes part, and deals', () => {
    const t = two()
    nope(() => deal(t, ['a'], seeded(1)), 'few')
    nope(() => deal(t, ['a', 'x'], seeded(1)), 'few')
    E.deal(t, seeded(1), 0, 'c', ['a', 'c'])
    expect(t.hand!.seats.map(s => s.id)).toEqual(['c', 'a'])
    expect([
      t.hand!.pot,
      ...t.players.map(p => p.has[2]),
      t.hand!.changed
    ] as unknown).toEqual([[0, 0, 2], 19, 20, 19, []])
    nope(() => E.deal(t, seeded(1)), 'busy')
  })
  test('nobody is dealt in who has no chips', () => {
    const t = two()
    E.sit(t, 'd', 'd')
    set(t, [4, 8, 20], [4, 8, 20], [0, 0, 0], [8, 16, 40])
    E.deal(t, seeded(1))
    expect(t.hand!.seats.map(s => s.id).sort()).toEqual(['a', 'b', 'd'])
  })
  const set = (t: E.Table, ...has: E.Chips[]) =>
    has.forEach((c, i) => {
      t.players[i].has = c
      t.players[i].chips = E.worth(c)
    })
  const has = (t: E.Table) => t.players.map(p => p.has)
  test('who has no white gets one by changing with somebody at the table, in the same press', () => {
    const t = two()
    set(t, [6, 0, 0], [4, 3, 20], [2, 21, 40])
    E.deal(t, seeded(1), 0, 'a', ['a', 'b'])
    expect(t.hand!.changed).toEqual([
      { id: 'a', change: { k: 0, who: 'c', give: [1, 0, 0], get: [0, 5, 0] } },
      { id: 'a', change: { k: 1, who: 'c', give: [0, 1, 0], get: [0, 0, 10] } }
    ])
    expect([...has(t), t.hand!.pot]).toEqual([
      [5, 4, 9],
      [4, 3, 19],
      [3, 17, 30],
      [0, 0, 2]
    ])
    expect(E.view(t, 'b', () => true).hand!.changed).toHaveLength(2)
  })
  test('you change with somebody who has the others', () => {
    const t = two()
    set(t, [6, 0, 0], [4, 3, 20], [2, 21, 40])
    nope(() => E.swap(t, 'a', 1), 'bad')
    nope(() => E.swap(t, 'a', 9), 'bad')
    nope(() => E.swap(t, 'a', '0' as unknown as number), 'bad')
    nope(() => E.swap(t, 'a', 0, 'a'), 'none')
    nope(() => E.swap(t, 'a', 0, 'pot'), 'none')
    nope(() => E.swap(t, 'a', 0, 'x'), 'gone')
    expect(E.view(t, 'a', () => true).pay).toBeNull()
    expect(E.view(t, 'a', () => true).changes).toEqual([
      { k: 0, who: 'c', give: [1, 0, 0], get: [0, 5, 0] },
      null,
      null,
      null
    ])
    E.swap(t, 'a', 0)
    expect(has(t)).toEqual([
      [5, 5, 0],
      [4, 3, 20],
      [3, 16, 40]
    ])
    E.swap(t, 'a', 1, 'b')
    expect(has(t)).toEqual([
      [5, 4, 10],
      [4, 4, 10],
      [3, 16, 40]
    ])
    expect(t.news).toMatchObject({
      k: 'swap',
      who: 'a',
      to: 'b',
      c: [0, 1, 0],
      back: [0, 0, 10]
    })
    E.swap(t, 'a', 2, 'b')
    E.swap(t, 'a', 3, 'c')
    expect(has(t)).toEqual([
      [6, 0, 0],
      [4, 3, 20],
      [2, 21, 40]
    ])
    expect(t.players.map(p => p.chips)).toEqual([300, 250, 350])
  })
  test('somebody short of reds changes a black with the reds they have and whites', () => {
    const t = two()
    set(t, [6, 0, 0], [4, 3, 20], [12, 0, 0])
    E.swap(t, 'a', 0)
    expect(has(t)).toEqual([
      [5, 3, 20],
      [5, 0, 0],
      [12, 0, 0]
    ])
  })
  test('in round 1 a black goes into the pile only if nobody at the table can change it', () => {
    const t = E.newTable()
    for (const x of ['a', 'b']) E.sit(t, x, x)
    E.deal(t, seeded(3))
    chooseAll(t)
    const h = t.hand!
    const [id, other] = [turn(t), h.seats.find(s => s.id !== turn(t))!.id]
    act(t, id, { k: 'raise', to: 2 })
    const [a, b] = [E.player(t, other), E.player(t, id)]
    const lay = (x: E.Chips, y: E.Chips, pot: E.Chips) => {
      a.has = x
      b.has = y
      h.pot = pot
      a.chips = E.worth(x)
      b.chips = E.worth(y)
    }
    lay([5, 0, 0], [3, 5, 0], [0, 11, 40]) // made up: only who has what matters
    expect(E.view(t, other, () => true).pay!.change).toMatchObject({
      k: 0,
      who: id
    })
    nope(() => E.swap(t, other, 0, 'pot'), 'none')
    lay([5, 0, 0], [3, 4, 9], [0, 12, 31])
    expect(E.view(t, other, () => true).pay).toEqual({
      n: 2,
      c: [1, 0, 0],
      back: [0, 4, 8],
      change: null
    })
    const before = JSON.stringify(t)
    act(t, other, { k: 'call' })
    expect([a.has, h.did!.c, h.did!.back, h.pot]).toEqual([
      [4, 4, 8],
      [1, 0, 0],
      [0, 4, 8],
      [1, 8, 23]
    ])
    const u = JSON.parse(before) as E.Table
    E.swap(u, other, 0) // or they change it with the pile themselves
    expect([E.player(u, other).has, u.hand!.pot]).toEqual([
      [4, 5, 0],
      [1, 7, 31]
    ])
    expect(E.view(u, other, () => true).pay).toMatchObject({
      c: [0, 1, 0],
      back: [0, 0, 8]
    })
  })
  test('calling with too big a chip: the change comes out of the pile', () => {
    const t = two()
    E.deal(t, seeded(3))
    chooseAll(t)
    act(t, turn(t), { k: 'raise', to: 3 })
    act(t, turn(t), { k: 'call' })
    act(t, turn(t), { k: 'raise', to: 9 })
    act(t, turn(t), { k: 'raise', to: 15 })
    const next = turn(t)
    const q = E.player(t, next)
    q.has = [5, 4, 0]
    q.chips = 290
    expect(E.view(t, next, () => true).pay).toEqual({
      n: 12,
      c: [0, 2, 0],
      back: [0, 0, 8],
      change: null
    })
    nope(() => act(t, next, { k: 'call', c: [0, 3, 0] }), 'bad') // one more than it takes
    nope(() => act(t, next, { k: 'call', c: [0, 1, 0] }), 'bad')
    act(t, next, { k: 'call', c: [0, 2, 0] })
    expect([q.has, q.chips, t.hand!.pot]).toEqual([[5, 2, 8], 278, [0, 3, 12]])
    expect(t.hand!.did).toMatchObject({
      k: 'call',
      bet: 15,
      c: [0, 2, 0],
      back: [0, 0, 8]
    })
  })
  test('with no chips left you can only be given some, and the score remembers', () => {
    const t = two()
    set(t, [8, 16, 40], [4, 8, 20], [0, 0, 0])
    expect(E.view(t, 'c', () => true).pay).toBeNull()
    nope(() => E.lend(t, 'c', 'a', [0, 0, 1]), 'busy')
    nope(() => E.lend(t, 'a', 'b', [1, 0, 0]), 'busy')
    for (const c of [[0, 0, 0], [9, 0, 0], [8, 16, 40], [-1, 6, 0], [1, 0], 5])
      nope(() => E.lend(t, 'a', 'c', c as E.Chips), 'bad')
    E.deal(t, seeded(1))
    nope(() => E.lend(t, 'a', 'c', [1, 0, 0]), 'busy') // not while you're in a hand
    E.abandon(t)
    E.lend(t, 'a', 'c', [1, 4, 10])
    expect(t.news).toMatchObject({
      k: 'lend',
      who: 'a',
      to: 'c',
      c: [1, 4, 10]
    })
    expect(has(t)).toEqual([
      [7, 12, 30],
      [4, 8, 20],
      [1, 4, 10]
    ])
    expect(E.settle(t).map(r => r.net)).toEqual([300, 0, -300])
  })
  test('when one person has everything, it says so', () => {
    const t = two()
    set(t, [12, 24, 60], [0, 0, 0], [0, 0, 0])
    expect(E.view(t, 'b', () => true).all).toBe('a')
    E.lend(t, 'a', 'b', [1, 0, 0])
    expect(E.view(t, 'b', () => true).all).toBeNull()
  })
  test('whoever leaves takes big chips along, and whoever comes brings small ones if the table is short', () => {
    const t = two()
    set(t, [6, 0, 0], [6, 0, 0], [0, 24, 60])
    E.leave(t, 'c')
    expect(t.players.map(p => p.chips)).toEqual([300, 300])
    expect(E.plus([12, 24, 60], E.total(t), -1)).toEqual([6, 0, 0])
    set(t, [0, 0, 1], [0, 0, 2])
    E.sit(t, 'd', 'd')
    expect(t.players[2].has).toEqual([0, 24, 60])
  })
  test('if the pile cannot be split, one chip is changed with whoever gets it, or else with somebody who can', () => {
    for (const whites of [0, 10]) {
      const t = two()
      E.deal(t, seeded(3))
      chooseAll(t)
      to(t, 2)
      const h = t.hand!
      const a = h.turn
      const [me, next, last] = [0, 1, 2].map(i =>
        E.player(t, h.seats[(a + i) % 3].id)
      )
      const put = (p: E.Player, c: E.Chips) => {
        p.has = c
        p.chips = E.worth(c)
      }
      put(me, [2, 0, whites])
      put(next, [0, 6, 3])
      put(last, [4, 8, 30])
      act(t, me.id, { k: 'raise', to: 100 })
      E.act(t, next.id, { k: 'call' })
      E.act(t, last.id, { k: 'fold' })
      // Three whites from the deal and 63 from each: the 37 nobody matched went back when the betting ended. They couldn't be
      // counted out of two blacks, six reds and six whites, so a red was changed first.
      const who = whites ? me.id : last.id
      expect(h.back).toEqual({
        id: me.id,
        n: 37,
        c: [0, 3, 7],
        swaps: [{ who, give: [0, 0, 10], get: [0, 1, 0] }]
      })
      expect(E.worth(h.pot)).toBe(3 + 63 + 63)
      while (!h.over) E.nextCard(t)
      expect([h.over.swaps, h.over.back]).toEqual([[], null])
      expect(h.over.got[h.over.win]).toEqual([2, 2, 9])
      if (!whites) expect(last.has).toEqual([4, 9, 20])
    }
  })
  // Chips nobody matched can't be won, so they never join the pile: they go back from their owner's bet the moment that betting is over.
  describe('chips nobody matched go back when the betting round ends', () => {
    // Round 2, nobody has bet yet. The dealer does not deal by itself here, so the table can be looked at between the last call and the next card.
    const round2 = (chips: number[]) => {
      const t = table(chips)
      chooseAll(t)
      to(t, 2)
      return t
    }
    const seat = (t: E.Table, id: string) =>
      t.hand!.seats.find(s => s.id === id)!
    const withChips = (t: E.Table, n: number) =>
      t.players.find(p => p.chips === n - 1)!.id // everybody has put in one white
    const checkUntil = (t: E.Table, id: string) => {
      while (turn(t) !== id) E.act(t, turn(t), { k: 'check' })
    }
    const answer = (t: E.Table, move: (id: string) => E.Move) => {
      while (!t.hand!.due && !t.hand!.over) E.act(t, turn(t), move(turn(t)))
    }

    test('three people, one all in for less: the rest of the bet is back before the next card', () => {
      const t = round2([300, 200, 60])
      const h = t.hand!
      const bettor = withChips(t, 300)
      const folder = withChips(t, 200)
      const short = withChips(t, 60)
      const total = E.total(t)
      checkUntil(t, bettor)
      E.act(t, bettor, { k: 'raise', to: 150 })
      answer(t, id => (id === short ? { k: 'call' } : { k: 'fold' }))
      expect([h.due, h.over]).toEqual([true, null])
      expect(h.back).toEqual({ id: bettor, n: 91, c: [0, 0, 91], swaps: [] })
      expect(E.player(t, bettor).chips).toBe(299 - 59)
      expect([
        seat(t, bettor).bet,
        seat(t, bettor).put,
        seat(t, bettor).paid
      ]).toEqual([59, [0, 0, 59], 60])
      expect(E.worth(h.pot)).toBe(3 + 59 + 59)
      expect(E.view(t, folder, () => true).hand!.back).toEqual(h.back)
      expect(E.total(t)).toEqual(total)
      E.nextCard(t)
      expect(h.back).toBeNull()
      while (!h.over) E.nextCard(t)
      expect(h.over.back).toBeNull() // it went back a card ago, and doesn't go back twice
      expect(E.total(t)).toEqual(total)
    })
    test('four people, two all in for different amounts: what the second most can match stays', () => {
      const t = round2([300, 200, 60, 120])
      const h = t.hand!
      const bettor = withChips(t, 300)
      const folder = withChips(t, 200)
      checkUntil(t, bettor)
      E.act(t, bettor, { k: 'raise', to: 180 })
      answer(t, id => (id === folder ? { k: 'fold' } : { k: 'call' }))
      expect(h.back).toEqual({
        id: bettor,
        n: 180 - 119,
        c: [0, 0, 61],
        swaps: []
      })
      expect(E.player(t, bettor).chips).toBe(299 - 119)
      expect(h.seats.map(s => s.paid).sort((a, b) => a - b)).toEqual([
        1, 60, 120, 120
      ])
      expect(E.worth(h.pot)).toBe(1 + 60 + 120 + 120)
    })
    test('four people, everybody matched: nothing goes back', () => {
      const t = round2([300, 300, 300, 300])
      E.act(t, turn(t), { k: 'raise', to: 50 })
      answer(t, () => ({ k: 'call' }))
      expect(t.hand!.back).toBeNull()
      expect(E.worth(t.hand!.pot)).toBe(4 + 200)
    })
    test('the very chips of the bet come back when they make the amount', () => {
      const t = round2([300, 200, 60])
      const h = t.hand!
      const bettor = withChips(t, 300)
      const short = withChips(t, 60)
      checkUntil(t, bettor)
      const p = E.player(t, bettor)
      p.has = [2, 9, 9]
      p.chips = 199
      E.act(t, bettor, { k: 'raise', to: 99, c: [1, 4, 9] })
      answer(t, id => (id === short ? { k: 'call' } : { k: 'fold' }))
      expect(h.back).toEqual({ id: bettor, n: 40, c: [0, 4, 0], swaps: [] })
      expect([seat(t, bettor).put, p.has]).toEqual([
        [1, 0, 9],
        [1, 9, 0]
      ])
    })
    test('everybody else folds: it comes back as the hand ends', () => {
      const t = round2([300, 300, 300])
      const bettor = turn(t)
      E.act(t, bettor, { k: 'raise', to: 30 })
      answer(t, () => ({ k: 'fold' }))
      expect(t.hand!.over!.back).toEqual({ id: bettor, n: 30, c: [0, 0, 30] })
      expect(E.player(t, bettor).chips).toBe(299 + 3)
    })
  })
  test('when nobody can bet any more, every card lies open at once and the last one comes face up', () => {
    const t = table([300, 300, 60])
    chooseAll(t)
    const go = (m: (id: string) => E.Move) => {
      const id = turn(t)
      E.act(t, id, m(id))
    }
    while (t.hand!.street < 2) {
      while (!t.hand!.due) go(() => ({ k: 'check' }))
      E.nextCard(t)
    }
    go(id => ({ k: 'raise', to: E.options(t, id)!.max }))
    while (!t.hand!.due)
      go(id =>
        E.options(t, id)!.max && E.player(t, id).chips > E.options(t, id)!.call
          ? { k: 'raise', to: E.options(t, id)!.max }
          : { k: 'call' }
      )
    const h = t.hand!
    const stuck = h.seats.filter(s => E.player(t, s.id).chips > 0).length
    expect(stuck).toBeLessThan(2)
    expect(h.faceUp).toBe(true)
    {
      for (const s of h.seats)
        expect(
          E.view(t, 'nobody', () => true).hand!.seats.find(x => x.id === s.id)!
            .down
        ).toHaveLength(2)
      E.nextCard(t)
      expect(h.over!.showdown).toBe(true)
    }
  })
  test('changing with the pile: only what it has', () => {
    const t = two()
    E.deal(t, seeded(3))
    chooseAll(t)
    nope(() => E.swap(t, 'a', 1, 'pot'), 'none') // three whites aren't ten
    for (const x of [3, 3, 3])
      act(t, turn(t), t.hand!.high ? { k: 'call' } : { k: 'raise', to: x })
    const was = E.total(t)
    E.swap(t, 'a', 1) // the pile comes first
    expect(t.hand!.pot).toEqual([0, 1, 2])
    expect(E.player(t, 'a').has).toEqual([4, 7, 26])
    expect(E.total(t)).toEqual(was)
    E.swap(t, 'a', 2, 'pot')
    expect(t.hand!.pot).toEqual([0, 0, 12])
  })
  test('bet.round1-limits: a large enough pile still cannot take a black chip', () => {
    const t = two()
    E.deal(t, seeded(3))
    chooseAll(t)
    for (const amount of [3, 6, 12, 27, 54])
      act(t, turn(t), { k: 'raise', to: amount })
    const id = turn(t)
    expect(E.options(t, id)!.max).toBeGreaterThanOrEqual(62)
    nope(() => act(t, id, { k: 'raise', to: 62, c: [1, 0, 0] }), 'bad')
    act(t, id, { k: 'raise', to: 62, c: [0, 5, 0] })
  })
  test('the very chips you push in are the ones that lie there, and the winner gets exactly those', () => {
    const t = two()
    E.deal(t, seeded(3))
    chooseAll(t)
    const id = turn(t)
    const was = [...E.player(t, id).has]
    nope(() => act(t, id, { k: 'raise', to: 3, c: [0, 0, 2] }), 'bad')
    act(t, id, { k: 'raise', to: 3, c: [0, 0, 3] })
    expect(t.hand!.pot).toEqual([0, 0, 6]) // three whites from the start, and now these
    act(t, turn(t), { k: 'raise', to: 6, c: [0, 0, 6] })
    act(t, turn(t), { k: 'raise', to: 11, c: [0, 1, 1] })
    const next = turn(t)
    act(t, next, { k: 'raise', to: 21, c: [0, 1, 8] })
    while (!t.hand!.over) act(t, turn(t), { k: 'fold' })
    const o = t.hand!.over
    expect(o.back).toEqual({ id: next, n: 10, c: [0, 1, 0] })
    expect(o.got[next]).toEqual([0, 1, 21])
    expect(E.player(t, next).has).toEqual([4, 9, 19 - 11 + 21])
    expect(was[2]).toBe(19)
  })
})

describe('getting up in the middle of a hand', () => {
  test('your cards go down out of turn, the money stays, and whose turn it is doesn’t change', () => {
    const t = table([100, 100, 100])
    chooseAll(t)
    const h = t.hand!
    const now = turn(t)
    const goes = h.seats.find(s => s.id !== now)!.id
    const pot = E.worth(h.pot)
    const n = h.n
    expect(E.needed(t, goes)).toBe(true)
    E.quit(t, goes)
    expect(h.seats.find(s => s.id === goes)!.folded).toBe(true)
    expect(turn(t)).toBe(now)
    expect(E.worth(h.pot)).toBe(pot)
    expect(h.n).toBe(n)
    expect(E.needed(t, goes)).toBe(false)
    E.quit(t, goes)
    expect(h.n).toBe(n)
  })
  test('the last one left has won, also while cards are being chosen', () => {
    const t = table([100, 100])
    E.quit(t, 'p0')
    expect(t.hand!.over!.win).toBe('p1')
    expect(t.hand!.over!.showdown).toBe(false)
    const u = table([100, 100, 100])
    pick(u, 'p0', u.hand!.seats[0].down.slice(0, 2))
    E.pick(u, 'p1', u.hand!.seats.find(s => s.id === 'p1')!.down.slice(0, 2))
    E.quit(u, 'p2')
    expect(u.hand!.due).toBe(true)
  })
  test('somebody who is all in isn’t needed any more, so their cards stay and can still win', () => {
    const t = table([100, 20, 100])
    chooseAll(t)
    to(t, 2)
    while (t.hand!.street === 2 && !t.hand!.over) {
      const id = turn(t)
      const o = E.options(t, id)!
      act(
        t,
        id,
        id === 'p1' && E.player(t, 'p1').chips && o.max
          ? { k: 'raise', to: o.max }
          : { k: o.check ? 'check' : 'call' }
      )
    }
    if (E.player(t, 'p1').chips === 0 && !t.hand!.over) {
      expect(E.needed(t, 'p1')).toBe(false)
      E.quit(t, 'p1')
      expect(t.hand!.seats.find(s => s.id === 'p1')!.folded).toBe(false)
    }
  })
  test('a thousand hands with people getting up at any moment: always an end, and no chip made or lost', () => {
    const rng = seeded(77)
    for (let k = 0; k < 1000; k++) {
      const t = E.newTable()
      const n = 2 + rng(3)
      for (let i = 0; i < n; i++) E.sit(t, 'p' + i, 'P' + i)
      E.deal(t, rng)
      const all = String(E.total(t))
      for (let i = 0; E.playing(t); i++) {
        expect(i).toBeLessThan(400)
        const h = t.hand!
        if (!rng(12)) {
          E.quit(t, 'p' + rng(n))
          expect(E.worth(E.total(t))).toBe(300 * n)
          continue
        }
        if (h.due) E.nextCard(t)
        else if (!h.street) {
          const s = h.seats.find(s => !s.folded && !s.pick)!
          E.pick(t, s.id, s.down.slice(0, 2))
        } else {
          const id = turn(t)
          const o = E.options(t, id)!
          const c =
            o.max && !rng(4)
              ? E.exact(
                  E.player(t, id).has,
                  Math.min(o.max, o.min + rng(60)) - h.seats[h.turn].bet,
                  h.street > 1
                )
              : null
          try {
            E.act(
              t,
              id,
              c
                ? { k: 'raise', to: h.seats[h.turn].bet + E.worth(c), c }
                : o.check
                  ? { k: 'check' }
                  : { k: 'call' }
            )
          } catch {
            E.act(t, id, { k: o.check ? 'check' : 'fold' })
          }
        }
      }
      expect(String(E.total(t))).toBe(all)
    }
  })
})

describe('the paper', () => {
  const sum = (t: E.Table) =>
    E.paper(t).reduce((sum, line) => sum + line.net, 0)
  const lineOf = (t: E.Table, name: string) =>
    E.paper(t).find(line => line.name === name)!
  const seated = (...names: string[]) => {
    const t = E.newTable()
    for (const name of names) E.sit(t, name.toLowerCase(), name)
    return t
  }
  const move = (t: E.Table, from: string, to: string, chips: E.Chips) => {
    for (const [id, sign] of [
      [from, -1],
      [to, 1]
    ] as const) {
      const p = E.player(t, id)
      p.has = E.plus(p.has, chips, sign)
      p.chips = E.worth(p.has)
    }
  }

  test('keeps the line of somebody whose place was freed, and gives exactly their chips back', () => {
    const t = seated('A', 'B', 'C')
    move(t, 'b', 'a', [2, 2, 0])
    E.leave(t, 'a')
    expect(lineOf(t, 'A')).toMatchObject({ id: null, chips: 420, net: 120 })
    E.sit(t, 'd', 'D')
    expect(E.player(t, 'd').chips).toBe(300)
    E.sit(t, 'a2', 'A')
    expect(E.player(t, 'a2').chips).toBe(420)
    expect(E.paper(t).length).toBe(4)
    expect(sum(t)).toBe(0)
  })

  test('adds up what one person has lent another', () => {
    const t = seated('A', 'B')
    move(t, 'b', 'a', [4, 8, 20])
    E.lend(t, 'a', 'b', [1, 0, 0])
    expect(lineOf(t, 'A')).toMatchObject({ chips: 550, net: 300 })
    expect(lineOf(t, 'B')).toMatchObject({ chips: 50, net: -300 })
    E.leave(t, 'b')
    expect(lineOf(t, 'B')).toMatchObject({ id: null, chips: 50, net: -300 })
    E.sit(t, 'b2', 'B')
    expect(lineOf(t, 'B')).toMatchObject({ id: 'b2', chips: 50, net: -300 })
    move(t, 'b2', 'a', E.player(t, 'b2').has)
    E.lend(t, 'a', 'b2', [0, 2, 0])
    expect(t.loans).toEqual([{ from: 'A', to: 'B', n: 70 }])
    expect(sum(t)).toBe(0)
  })

  test('counts what lies in the pile as theirs until somebody wins it', () => {
    const t = seated('A', 'B')
    E.deal(t, seeded(1))
    expect(E.paper(t).map(({ chips, net }) => ({ chips, net }))).toEqual([
      { chips: 299, net: 0 },
      { chips: 299, net: 0 }
    ])
  })

  test('adds up to nothing after everything people do in two hundred random sessions', () => {
    const rng = seeded(7)
    const NAMES = ['A', 'B', 'C', 'D', 'E']

    const bet = (t: E.Table) => {
      const id = turn(t)
      const { check, max } = E.options(t, id)!
      const { street, seats } = t.hand!
      const missing = max - seats.find(s => s.id === id)!.bet
      const chips =
        max && rng(3) === 0
          ? E.exact(E.player(t, id).has, missing, street > 1)
          : null
      if (chips) return E.act(t, id, { k: 'raise', to: max, c: chips })
      if (check) return E.act(t, id, { k: 'check' })
      try {
        E.act(t, id, { k: 'call' })
      } catch {
        E.act(t, id, { k: 'fold' }) // they don't have the chips for exactly this
      }
    }
    const playOn = (t: E.Table) => {
      const { street, due, seats } = t.hand!
      const choosing = seats.find(s => !s.folded && !s.pick)
      if (due) E.nextCard(t)
      else if (street === 0) E.pick(t, choosing!.id, choosing!.down.slice(0, 2))
      else bet(t)
    }
    const betweenHands = (t: E.Table, sitDown: (name: string) => void) => {
      const byChips = [...t.players].sort((a, b) => b.chips - a.chips)
      const richest = byChips[0]
      const poorest = byChips.at(-1)!
      const chance = rng(5)
      if (chance === 0) return sitDown(NAMES[rng(NAMES.length)])
      if (chance === 1 && t.players.length > 2)
        return E.leave(t, t.players[rng(t.players.length)].id)
      if (poorest.chips) return E.deal(t, rng)
      const loan = richest.chips > 60 && E.exact(richest.has, 50)
      if (loan) E.lend(t, richest.id, poorest.id, loan)
    }

    for (let session = 0; session < 200; session++) {
      const t = E.newTable()
      const came = new Set<string>()
      const sitDown = (name: string) => {
        if (
          t.players.length === E.MAX_PLAYERS ||
          t.players.some(p => p.name === name)
        )
          return
        if (trySeat(t, `${name}${rng(1e9)}`, name)) came.add(name)
      }
      sitDown('A')
      sitDown('B')
      for (let step = 0; step < 150; step++) {
        if (E.playing(t)) playOn(t)
        else betweenHands(t, sitDown)
        const inCase = t.putAway.reduce((sum, p) => sum + E.worth(p.has), 0)
        expect(sum(t)).toBe(0)
        expect(E.paper(t).length).toBe(came.size)
        const out = E.total(t)
        expect(out.every((n, i) => n <= E.CASE_CAPACITY[i])).toBe(true)
        expect(E.worth(out) + inCase).toBe(E.STACK * came.size)
      }
    }
  })
})
