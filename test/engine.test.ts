import { expect, test, describe } from 'bun:test'
import * as E from '../src/engine'
import { fit } from '../src/bot'

const R = '23456789TJQKA', S = 'chds'
const c = (s: string) => s.split(' ').map(x => R.indexOf(x[0]) * 4 + S.indexOf(x[1]))
const beats = (a: string, b: string) => expect(E.best(c(a)).score).toBeGreaterThan(E.best(c(b)).score)
const seeded = (n: number): E.Rng => below => {
  n = (n + 0x6d2b79f5) | 0
  let x = Math.imul(n ^ (n >>> 15), 1 | n)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) % below
}
// Everyone puts their white in, then the cards are dealt.
const deal = (t: E.Table, ids: string[], rng: E.Rng) => { if (!t.open) E.start(t); for (const id of ids) if (t.players.find(p => p.id === id)!.chips) { fit(t, id, 1); E.ante(t, id) } E.deal(t, rng) }
// These play on as if the dealer deals the next card the moment it's due.
const on = (t: E.Table) => { while (t.hand && !t.hand.over && t.hand.due) E.nextCard(t); if (t.hand?.showing && !t.hand.over) for (const s of [...t.hand.seats]) if (!s.folded) E.show(t, s.id) }
const act = (t: E.Table, id: string, m: E.Move) => { E.act(t, id, m); on(t) }
const pick = (t: E.Table, id: string, two: number[]) => { E.pick(t, id, two); on(t) }
const skip = (t: E.Table, id: string) => { E.skip(t, id); on(t) }
const own = (p: E.Player, n: number) => { p.chips = n; p.has = [0, 0, n] } // all in whites, so any amount can be paid
const table = (chips: number[], rng = seeded(1)) => {
  const t = E.newTable()
  chips.forEach((n, i) => { E.sit(t, 'p' + i, 'P' + i); own(t.players[i], n) })
  t.dealer = 'p0'
  deal(t, t.players.map(p => p.id), rng)
  return t
}
const chooseAll = (t: E.Table) => { for (const s of t.hand!.seats) pick(t, s.id, s.down.slice(0, 2)) }
const turn = (t: E.Table) => t.hand!.seats[t.hand!.turn].id
const worthOf = E.worth
const nope = (f: () => void, why: string) => expect(f).toThrow(why)
// Everyone checks until the given betting round.
const to = (t: E.Table, street: number) => { while (t.hand!.street < street) act(t, turn(t), { k: 'check' }) }

describe('hand ranking', () => {
  test('all 2,598,960 five-card hands fall into the known counts', () => {
    const n = new Array(9).fill(0)
    let royal = 0
    for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let d = b + 1; d < 50; d++)
      for (let e = d + 1; e < 51; e++) for (let f = e + 1; f < 52; f++) {
        const r = E.rank([a, b, d, e, f])
        n[r.cat]++
        if (r.cat === 8 && r.run === 'top') royal++
      }
    expect(n).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40])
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
      const ranks = by(x => x >> 2), suits = by(x => x & 3)
      const run = (rs: Set<number>) => {
        for (let hi = 12; hi >= 4; hi--) if ([0, 1, 2, 3, 4].every(i => rs.has(hi - i))) return hi
        return [12, 0, 1, 2, 3].every(r => rs.has(r)) ? 3 : -1
      }
      const desc = (xs: number[]) => xs.sort((a, b) => b - a)
      const flush = [...suits.values()].find(v => v.length >= 5)
      if (flush) { const r = run(new Set(flush.map(x => x >> 2))); if (r >= 0) return [8, r] }
      const of = (n: number) => desc([...ranks].filter(([, v]) => v.length >= n).map(([r]) => r))
      const rest = (used: number[], n: number) => desc([...ranks.keys()].filter(r => !used.includes(r))).slice(0, n)
      const [q] = of(4); if (q !== undefined) return [7, q, ...rest([q], 1)]
      const [t] = of(3), p = of(2).filter(r => r !== t)
      if (t !== undefined && p.length) return [6, t, p[0]]
      if (flush) return [5, ...desc(flush.map(x => x >> 2)).slice(0, 5)]
      const r = run(new Set(ranks.keys())); if (r >= 0) return [4, r]
      if (t !== undefined) return [3, t, ...rest([t], 2)]
      if (p.length >= 2) return [2, p[0], p[1], ...rest([p[0], p[1]], 1)]
      if (p.length) return [1, p[0], ...rest([p[0]], 3)]
      return [0, ...rest([], 5)]
    }
    const cmp = (a: number[], b: number[]) => { for (let i = 0; i < 6; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return Math.sign((a[i] ?? 0) - (b[i] ?? 0)); return 0 }
    const rng = seeded(7)
    let ties = 0
    for (let k = 0; k < 40000; k++) {
      const d: number[] = []
      while (d.length < 14) { const x = rng(52); if (!d.includes(x)) d.push(x) }
      const [a, b] = [d.slice(0, 7), d.slice(7)]
      const mine = E.best(a).score, yours = E.best(b).score
      expect(mine).not.toBe(yours) // nobody ever splits a pot
      const want = cmp(other(a), other(b))
      if (want === 0) { ties++; expect(mine >> 2).toBe(yours >> 2) } else expect(Math.sign(mine - yours)).toBe(want)
    }
    expect(ties).toBeGreaterThan(0)
  }, 60000)
})

describe('the deal', () => {
  test('four down, two turned up together, then up, up, down', () => {
    const t = table([200, 200, 200])
    const h = t.hand!
    expect(h.seats.map(s => [s.down.length, s.up.length, s.paid])).toEqual([[4, 0, 1], [4, 0, 1], [4, 0, 1]])
    const two = h.seats[0].down.slice(1, 3)
    pick(t, 'p0', h.seats[0].down.slice(0, 2))
    pick(t, 'p0', two) // changing your mind is fine until everyone has chosen
    expect(E.view(t, 'p1', () => true).hand!.seats[0].pick).toBeNull()
    pick(t, 'p1', h.seats[1].down.slice(0, 2))
    expect(h.street).toBe(0)
    pick(t, 'p2', h.seats[2].down.slice(0, 2))
    expect(h.seats[0].up.slice(0, 2)).toEqual(two)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([[2, 3], [2, 3], [2, 3]])
    to(t, 2)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([[2, 4], [2, 4], [2, 4]])
    to(t, 3)
    expect(h.seats.map(s => [s.down.length, s.up.length])).toEqual([[3, 4], [3, 4], [3, 4]])
  })
  test('round 1 goes clockwise from the dealer, round 2 from the best face-up hand', () => {
    const t = table([200, 200, 200], seeded(3)), h = t.hand!
    let next = [...h.deck].reverse()
    chooseAll(t)
    expect(h.seats.map(s => s.up[2])).toEqual(next.slice(0, 3))
    const lead = h.lead
    next = [...h.deck].reverse()
    to(t, 2)
    expect([0, 1, 2].map(i => h.seats[(lead + i) % 3].up[3])).toEqual(next.slice(0, 3))
  })
  test('best face-up hand bets first: pair over ace, then suit', () => {
    const t = table([200, 200, 200]), h = t.hand!
    const set = (up: string[]) => { h.seats.forEach((s, i) => (s.up = c(up[i]))) }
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
    while (!t.hand!.over) { const id = turn(t); act(t, id, id === 'p2' ? { k: 'check' } : { k: 'fold' }) }
    expect(t.dealer).toBe('p2')
    deal(t, ['p0', 'p1', 'p2'], seeded(2))
    expect(t.hand!.seats.map(s => s.id)).toEqual(['p2', 'p0', 'p1'])
  })
})

describe('betting', () => {
  test('only the first round of betting opens for at most 4 white', () => {
    for (const street of [2, 3]) {
      const t = table([200, 200, 200])
      chooseAll(t)
      to(t, street)
      expect(E.options(t, turn(t))!.max).toBe(199)
      act(t, turn(t), { k: 'raise', to: 60 })
    }
  })
  test('nothing is dealt until the dealer deals it, and bets stay where they are', () => {
    const t = table([200, 200, 200]), h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    expect([h.street, h.due, h.seats[0].up.length]).toEqual([0, true, 2])
    nope(() => E.act(t, 'p0', { k: 'check' }), 'notyou')
    E.nextCard(t)
    expect([h.street, h.due, h.seats[0].up.length]).toEqual([1, false, 3])
    nope(() => E.nextCard(t), 'late')
    E.act(t, turn(t), { k: 'raise', to: 3 })
    const by = h.by
    E.act(t, turn(t), { k: 'call' }); E.act(t, turn(t), { k: 'call' })
    expect([h.street, h.due, h.by, worthOf(h.pot), h.seats.map(s => s.bet)] as unknown).toEqual([1, true, by, 3, [3, 3, 3]])
    E.nextCard(t)
    expect([h.street, worthOf(h.pot), h.by, h.seats.map(s => s.bet)] as unknown).toEqual([2, 12, null, [0, 0, 0]])
  })
  test('round 1 opens for at most 4 white, then raises can be any size', () => {
    for (const street of [1]) {
      const t = table([200, 200, 200])
      chooseAll(t)
      to(t, street)
      nope(() => act(t, turn(t), { k: 'raise', to: 5 }), 'size')
      act(t, turn(t), { k: 'raise', to: 1 }) // sister makes it 1
      act(t, turn(t), { k: 'raise', to: 5 }) // you make it 5
      act(t, turn(t), { k: 'raise', to: 60 }) // and it keeps going
      nope(() => act(t, turn(t), { k: 'raise', to: 60 }), 'size')
      expect(t.hand!.street as number).toBe(street)
    }
  })
  test('nobody goes all in in round 1, by raising or by calling', () => {
    const t = table([30, 200, 200]), h = t.hand!
    chooseAll(t)
    to(t, 1)
    act(t, turn(t), { k: 'raise', to: 4 })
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
    const t = table([10, 200, 100])
    chooseAll(t)
    to(t, 1)
    act(t, turn(t), { k: 'raise', to: 4 })
    while (turn(t) !== 'p0') act(t, turn(t), { k: 'call' })
    expect(E.options(t, 'p0')!.max).toBe(8)
    act(t, 'p0', { k: 'fold' })
    const o = t.hand!.street === 1 ? E.options(t, turn(t))! : null
    if (o) expect(o.max).toBe(98)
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
    act(t, turn(t), { k: 'raise', to: 4 })
    expect(turn(t)).toBe(a)
    act(t, a, { k: 'raise', to: 30 })
    act(t, turn(t), { k: 'call' })
    expect(t.hand!.street).toBe(2)
  })
  test('out of turn, checking a bet, and nonsense are refused', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    const id = turn(t), idle = t.players.find(p => p.id !== id)!.id
    nope(() => act(t, idle, { k: 'check' }), 'notyou')
    nope(() => act(t, id, { k: 'call' }), 'bad')
    for (const bad of [0, -5, 1.5, NaN, Infinity, '3']) nope(() => act(t, id, { k: 'raise', to: bad as number }), 'size')
    act(t, id, { k: 'raise', to: 2 })
    nope(() => act(t, turn(t), { k: 'check' }), 'bad')
    nope(() => pick(t, id, [1, 2]), 'late')
    nope(() => E.deal(t, seeded(1)), 'busy')
    nope(() => E.ante(t, id), 'busy')
  })
  test('everyone folds: no showdown, nothing shown unless they choose to', () => {
    const t = table([200, 200, 200])
    chooseAll(t)
    act(t, turn(t), { k: 'raise', to: 3 })
    const bettor = t.hand!.seats.find(s => s.bet === 3)!.id
    act(t, turn(t), { k: 'fold' })
    act(t, turn(t), { k: 'fold' })
    const o = t.hand!.over!
    expect([o.showdown, o.gain, o.back, o.shown]).toEqual([false, { [bettor]: 3 }, { id: bettor, n: 3, c: [0, 0, 3] }, []])
    expect(t.players.find(p => p.id === bettor)!.chips).toBe(202)
    expect(E.view(t, 'zz', () => true).hand!.seats.every(s => !s.down)).toBe(true)
    E.show(t, bettor)
    expect(E.view(t, 'zz', () => true).hand!.seats.filter(s => s.down).map(s => s.id)).toEqual([bettor])
  })
})

describe('all in', () => {
  test('side pots: worked example', () => {
    // A 30 all in, B 80 all in, C 100, D folded after paying 50.
    const s = (id: string, paid: number, folded = false) => ({ id, paid, folded })
    expect(E.split([s('A', 30), s('B', 80), s('C', 80), s('D', 50, true)])).toEqual([
      { n: 120, who: ['A', 'B', 'C'] }, { n: 120, who: ['B', 'C'] },
    ])
  })
  test('a short stack only wins what it matched, and the rest is dealt out with no more betting', () => {
    const t = table([10, 200, 200]), h = t.hand!
    chooseAll(t)
    to(t, 3)
    h.seats[0].down = c('As Ad Ah'); h.seats[0].up = c('Ac Ks Kd Kh')
    h.seats[1].down = c('Qs Qd Qh'); h.seats[1].up = c('Qc 2s 3d 4h')
    h.seats[2].down = c('Js Jd Jh'); h.seats[2].up = c('Jc 5s 6d 7h')
    while (turn(t) !== 'p1') act(t, turn(t), { k: 'check' })
    act(t, 'p1', { k: 'raise', to: 100 })
    while (!h.over) act(t, turn(t), { k: 'call' })
    expect(h.over.pots.map(p => [p.n, p.win])).toEqual([[30, 'p0'], [182, 'p1']])
    expect(t.players.map(p => p.chips)).toEqual([30, 281, 99])
    expect(t.dealer).toBe('p0') // the best hand won, even though p1 took more chips from the side pot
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
    const t = table([10, 200, 200]), h = t.hand!
    chooseAll(t)
    to(t, 2)
    while (h.street === 2) { const id = turn(t); act(t, id, h.high === 0 ? { k: 'raise', to: 4 } : id !== 'p0' && h.high < 50 ? { k: 'raise', to: 50 } : { k: 'call' }) }
    expect(t.players[0].chips).toBe(0)
    act(t, turn(t), { k: 'fold' })
    expect(h.over?.showdown).toBe(true) // the other two turn their cards over; no free win for the short stack
    expect(h.over!.pots.map(p => p.who.length)).toEqual([2, 1])
  })
  test('ante can put you all in', () => {
    const t = table([1, 1, 200])
    chooseAll(t)
    expect(t.hand!.over).not.toBeNull()
    expect(t.hand!.seats.every(s => s.down.length === 3 && s.up.length === 4)).toBe(true)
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

test('ending the night records results and hands out fresh stacks', () => {
  const t = table([E.STACK, E.STACK])
  nope(() => E.endNight(t, 'p0'), 'busy')
  skip(t, 'p0')
  E.restack(t, 'p0')
  E.endNight(t, 'p0')
  expect(t.last!.rows).toEqual([{ name: 'P0', net: -1 }, { name: 'P1', net: 1 }])
  expect(t.players.map(p => p.chips)).toEqual([E.STACK, E.STACK])
})

test('an abandoned hand gives everyone their chips back', () => {
  const t = table([200, 200, 200])
  chooseAll(t)
  act(t, turn(t), { k: 'raise', to: 4 })
  act(t, turn(t), { k: 'raise', to: 90 })
  E.abandon(t)
  expect([t.hand, ...t.players.map(p => p.chips)]).toEqual([null, 200, 200, 200])
})

test('60,000 random hands: chips never appear or vanish, hands always end, hidden cards never leak', () => {
  const rng = seeded(99)
  let hands = 0, sides = 0, suits = 0, changed = 0
  while (hands < 60000) {
    const n = 2 + rng(3), t = E.newTable()
    for (let i = 0; i < n; i++) { E.sit(t, 'p' + i, 'P' + i); const n = 1 + rng(rng(2) ? 30 : 300); t.players[i].chips = n; t.players[i].has = E.exact([rng(7), rng(30), 1e3], n)! }
    const total = t.players.reduce((a, p) => a + p.chips, 0)
    while (t.players.filter(p => p.chips > 0).length > 1 && hands < 60000) {
      deal(t, t.players.map(p => p.id), rng)
      hands++
      const h = t.hand!
      for (let step = 0; !h.over; step++) {
        expect(step).toBeLessThan(200)
        if (h.street === 0) {
          const s = h.seats.find(s => !s.pick && !s.folded)!
          rng(40) ? pick(t, s.id, [s.down[rng(2)], s.down[2 + rng(2)]]) : skip(t, s.id)
        } else {
          const id = turn(t), o = E.options(t, id)!, roll = rng(10)
          if (h.high === 0 && h.street === 1) expect(o.max).toBeLessThanOrEqual(4)
          const had = h.street === 1 ? t.players.filter(p => p.chips > 0).map(p => p.id) : []
          const me = h.seats.find(s => s.id === id)!, black = h.street > 1
          if (roll < 3 && o.max) {
            const to = o.min + rng(rng(3) ? Math.min(6, o.max - o.min + 1) : o.max - o.min + 1)
            if (!E.exact(E.player(t, id).has, to - me.bet, black)) { nope(() => act(t, id, { k: 'raise', to }), 'change'); changed++ }
            fit(t, id, to - me.bet, black)
            act(t, id, { k: 'raise', to })
          } else if (o.check) act(t, id, { k: 'check' })
          else if (roll < 8) { if (!E.exact(E.player(t, id).has, o.call, black)) nope(() => act(t, id, { k: 'call' }), 'change'); fit(t, id, o.call, black); act(t, id, { k: 'call' }) }
          else act(t, id, { k: 'fold' })
          for (const p of had) expect(t.players.find(q => q.id === p)!.chips).toBeGreaterThan(0) // round 1 never takes a last chip
        }
        const inPot = h.over ? 0 : h.seats.reduce((a, s) => a + s.paid, 0)
        expect(t.players.reduce((a, p) => a + p.chips, 0) + inPot).toBe(total)
        for (const p of t.players) if (E.worth(p.has) !== p.chips || p.has.some(n => n < 0)) throw new Error('the chips someone holds are not what they are worth')
        if (!h.over) { const lying = h.seats.reduce((c, s) => E.plus(c, s.put), h.pot); expect(E.worth(lying)).toBe(inPot); if (h.street === 1) expect(lying[0]).toBe(0) }
        else expect(E.worth(Object.values(h.over.got).reduce((a, c) => E.plus(a, c), E.NONE))).toBe(h.over.pots.reduce((n, p) => n + p.n, 0))
        if (rng(8) === 0) for (const p of [...t.players.map(p => p.id), null]) {
          const v = E.view(t, p, () => true), sent = JSON.stringify(v)
          expect(sent).not.toContain('"deck"')
          v.hand!.seats.forEach((s, i) => {
            const may = s.id === p || h.over?.shown.includes(s.id)
            if (!may) { expect(s.down).toBeNull(); expect(s.pick).toBeNull(); if (s.folded) expect(s.up).toEqual([]) }
            else expect(s.down).toEqual(h.seats[i].down)
          })
        }
      }
      expect(t.players.every(p => p.chips >= 0)).toBe(true)
      const seen = [...h.deck, ...h.seats.flatMap(s => [...s.down, ...s.up])]
      expect(new Set(seen).size).toBe(52)
      if (h.over!.pots.length > 1) sides++
      if (h.over!.bySuit) suits++
    }
  }
  expect(sides).toBeGreaterThan(1000)
  expect(suits).toBeGreaterThan(0)
  expect(changed).toBeGreaterThan(100)
  console.log({ hands, sides, suits, changed })
}, 120000)

test('someone who was gone can tell what happened', () => {
  const t = E.newTable(); for (const x of ['a', 'b', 'c']) E.sit(t, x, x)
  const rng = (n: number) => Math.floor(Math.random() * n)
  deal(t, ['a', 'b', 'c'], rng)
  for (const s of t.hand!.seats) pick(t, s.id, s.down.slice(0, 2))
  const who = t.hand!.seats[t.hand!.turn].id
  skip(t, who)
  expect(E.view(t, who, () => true).hand!.seats.find(s => s.id === who)!.gone).toBe(true)
  let n = 0
  while (!t.hand!.over && n++ < 60) { const id = t.hand!.seats[t.hand!.turn].id; act(t, id, E.options(t, id)!.check ? { k: 'check' } : { k: 'call' }); if (id === who && !t.hand!.over) expect(t.hand!.seats.find(s => s.id === who)!.gone).toBe(false) }
  // The result stays for everybody until whoever has the deck gathers the cards. Only then can anyone put a white in.
  nope(() => E.ante(t, 'a'), 'busy')
  expect(t.hand!.over).not.toBeNull()
  E.start(t)
  expect(t.hand).toBeNull()
  nope(() => E.start(t), 'late')
  E.ante(t, 'a')
  expect(t.in).toEqual(['a'])
})

describe('chips are real', () => {
  const two = () => { const t = E.newTable(); for (const x of ['a', 'b', 'c']) E.sit(t, x, x); E.start(t); return t }
  test('everyone starts with the same case', () => expect(two().players.map(p => [p.has, p.chips])).toEqual(Array(3).fill([[4, 8, 20], 300])))
  test('you put your own white in, and only then are you in the next hand', () => {
    const t = two()
    nope(() => E.deal(t, seeded(1)), 'few')
    E.ante(t, 'a'); nope(() => E.ante(t, 'a'), 'late'); nope(() => E.deal(t, seeded(1)), 'few')
    E.ante(t, 'c')
    expect(t.players.map(p => p.has[2])).toEqual([19, 20, 19])
    E.deal(t, seeded(1))
    expect(t.hand!.seats.map(s => s.id).sort()).toEqual(['a', 'c'])
    expect(t.hand!.pot).toEqual([0, 0, 2])
    expect(t.in).toEqual([])
  })
  test('you can take your white back before the deal', () => { const t = two(); E.ante(t, 'a'); E.out(t, 'a'); expect(t.players[0].has).toEqual([4, 8, 20]); expect(t.in).toEqual([]) })
  test('nothing is changed for you: without a white you must change first', () => {
    const t = two(); t.players[0].has = [6, 0, 0]
    nope(() => E.ante(t, 'a'), 'change')
    nope(() => E.swap(t, 'a', 1), 'bad'); nope(() => E.swap(t, 'a', 9), 'bad')
    E.swap(t, 'a', 0); E.swap(t, 'a', 1)
    expect(t.players[0].has).toEqual([5, 4, 10]); expect(t.players[0].chips).toBe(300)
    E.swap(t, 'a', 2); expect(t.players[0].has).toEqual([5, 5, 0]); E.swap(t, 'a', 3); expect(t.players[0].has).toEqual([6, 0, 0])
  })
  test('everyone turns over their own cards, and nobody wins before the last one has', () => {
    const t = table([300, 300, 300])
    chooseAll(t)
    act(t, turn(t), { k: 'fold' })
    while (!t.hand!.showing) { E.act(t, turn(t), { k: 'check' }); while (t.hand!.due) E.nextCard(t) }
    const h = t.hand!, [a, b] = h.seats.filter(s => !s.folded).map(s => s.id), out = h.seats.find(s => s.folded)!.id
    expect(E.view(t, a, () => true).hand!.seats.find(s => s.id === b)!.down).toBeNull()
    expect(() => E.show(t, out)).toThrow()
    E.show(t, b)
    expect(h.over).toBeNull()
    expect(E.view(t, a, () => true).hand!.seats.find(s => s.id === b)!.down).toHaveLength(3)
    expect(E.view(t, b, () => true).hand!.seats.find(s => s.id === a)!.down).toBeNull()
    E.show(t, a)
    expect(h.over!.showdown).toBe(true)
    // the pot lies there until the winner takes it, and the deck goes over after that
    expect(h.over!.taken).toBe(false)
    E.take(t)
    expect(h.over!.taken).toBe(true)
    expect(() => E.take(t)).toThrow()
  })
  test('the very chips you push in are the ones that lie there, and the winner gets exactly those', () => {
    const t = two(); for (const x of ['a', 'b', 'c']) E.ante(t, x)
    E.deal(t, seeded(3)); chooseAll(t)
    const id = turn(t), was = [...E.player(t, id).has]
    nope(() => act(t, id, { k: 'raise', to: 3, c: [0, 0, 2] }), 'bad')
    act(t, id, { k: 'raise', to: 3, c: [0, 0, 3] })
    expect(t.hand!.seats.find(s => s.id === id)!.put).toEqual([0, 0, 3])
    const next = turn(t); nope(() => act(t, next, { k: 'raise', to: 53, c: [1, 0, 3] }), 'bad') // no black in round 1
    act(t, next, { k: 'raise', to: 13, c: [0, 1, 3] })
    while (!t.hand!.over) act(t, turn(t), { k: 'fold' })
    const o = t.hand!.over!
    expect(o.back).toEqual({ id: next, n: 10, c: [0, 1, 0] })
    expect(o.got[next]).toEqual([0, 0, 9])
    expect(E.player(t, next).has).toEqual([4, 8, 19 - 3 + 9])
    expect(was[2]).toBe(19)
  })
})
