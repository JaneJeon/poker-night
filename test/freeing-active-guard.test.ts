import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { returnRequest } from './return-proof.ts'

const tokenOf = (r: Room, id: string) =>
  Object.keys(r.playerOf).find(token => r.playerOf[token] === id)!
const sit = (r: Room, name: string) => {
  r.take(name, { t: 'sit', name })
  r.heard[name + ' line'] = r.now
}
const deal = (r: Room) => {
  const dealer = r.t.players.find(p => r.mayDeal(p.id))!
  r.take(tokenOf(r, dealer.id), { t: 'deal', v: r.t.v })
  r.v++ // Direct Room fixture: the store would advance the revision after saving.
}
const act = (r: Room, move: E.Move) => {
  const h = r.t.hand!
  r.take(tokenOf(r, h.seats[h.turn].id), {
    t: 'act',
    no: h.no,
    n: h.n,
    move
  })
}
function roundTwo(r: Room) {
  deal(r)
  const h = r.t.hand!
  for (const s of h.seats)
    r.take(tokenOf(r, s.id), { t: 'pick', no: h.no, cards: s.down.slice(0, 2) })
  deal(r)
  while (!h.due) act(r, { k: 'check' })
  deal(r)
}
function threePaid() {
  const r = new Room(undefined, 1000)
  for (const name of ['A', 'B', 'C']) sit(r, name)
  roundTwo(r)
  act(r, { k: 'raise', to: 299, c: [4, 8, 19] })
  while (!r.t.hand!.due) act(r, { k: 'call', c: [4, 8, 19] })
  sit(r, 'D')
  return r
}

for (const route of ['remove', 'notme']) {
  test(
    route +
      ' defers an old incomplete paid allocation that would lose all the whites',
    () => {
      const fresh = threePaid()
      // A real pre-allocation writer accepted six red-for-white swaps from D
      // here. Restore that recorded old state instead of asking the corrected
      // writer to make the impossible exchanges again.
      const saved = JSON.parse(fresh.text()) as { t: E.Table }
      const departing = E.player(saved.t, fresh.playerOf.D)
      departing.has = [4, 2, 80]
      saved.t.hand!.pot = [12, 30, 0]
      saved.t.news = {
        n: (saved.t.news?.n ?? 0) + 6,
        k: 'swap',
        who: departing.id,
        to: 'pot',
        c: [0, 1, 0],
        back: [0, 0, 10]
      }
      const r = new Room(
        { v: fresh.v, text: JSON.stringify(saved), heard: { ...fresh.heard } },
        fresh.now
      )
      const h = r.t.hand!
      expect(E.total(r.t)).toEqual([16, 32, 80])
      expect(E.player(r.t, r.playerOf.D).has).toEqual([4, 2, 80])
      expect(E.splitBets(h).complete).toBe(false)
      const id = r.playerOf.D
      const sender = route === 'remove' ? 'A' : 'D'
      if (route === 'remove') delete r.heard['D line']
      const message = {
        ...returnRequest(r, sender, route, id),
        i: 'first-attempt'
      }
      const before = r.text()
      const paper = E.paper(r.t)
      expect(() => r.take(sender, message)).toThrow('returnwait')
      expect(() => r.take(sender, message)).toThrow('returnwait')
      expect(r.text()).toBe(before)
      expect(E.paper(r.t)).toEqual(paper)
      expect(r.playerOf.D).toBe(id)
      expect(r.lastRequestOf[sender]).not.toBe(message.i)
      delete r.heard['D line']
      deal(r)
      expect(h.over).toBeTruthy()
      // Finishing the hand doesn't evict D. Someone must deliberately retry.
      expect(r.playerOf.D).toBe(id)
      expect(r.t.putAway).toHaveLength(0)
      const afterHand = r.text()
      expect(() => r.take(sender, message)).toThrow('returnstale')
      expect(r.text()).toBe(afterHand)
      const award = structuredClone(h.over!)
      const winner = award.win
      delete r.heard[tokenOf(r, winner) + ' line']
      const loser = r.t.players.find(p => p.id !== winner && p.id !== id)!
      const retry = route === 'remove' ? tokenOf(r, loser.id) : 'D'
      r.take(retry, {
        ...returnRequest(r, retry, route, id),
        i: 'second-attempt'
      })
      expect(h.over).toEqual({ ...award, stacked: [winner] })
      expect(E.player(r.t, winner).chips).toBe(900)
      expect(E.total(r.t)).toEqual([10, 32, 80])
      if (route === 'remove') {
        expect(r.t.putAway).toEqual([{ name: 'D', has: [6, 0, 0], lent: 0 }])
        sit(r, 'D')
        expect(E.player(r.t, r.playerOf.D).chips).toBe(300)
        expect(E.paper(r.t).filter(p => p.name === 'D')).toHaveLength(1)
      } else {
        expect(r.t.putAway).toHaveLength(0)
        expect(r.playerOf.D).toBeUndefined()
      }
    }
  )

  test(
    route + ' still returns a late seat when the ordinary reserve remains',
    () => {
      const r = threePaid()
      const before = structuredClone(r.t.hand)
      const id = r.playerOf.D
      if (route === 'remove') delete r.heard['D line']
      const sender = route === 'remove' ? 'A' : 'D'
      r.take(sender, returnRequest(r, sender, route, id))
      expect(r.t.hand).toEqual(before)
      expect(E.total(r.t)).toEqual([12, 24, 60])
      expect(r.playerOf.D).toBeUndefined()
    }
  )
}

for (const whites of [0, 5]) {
  test(`an incomplete depleted old room can return a seat holding ${whites} whites without a permanent wait`, () => {
    const r = new Room(undefined, 1000)
    for (const p of ['A', 'B', 'C', 'D']) sit(r, p)
    // A balanced saved-room fixture. A/B are funded and C has no chips.
    const holdings: E.Chips[] = [[8, 0, 10], [8, 0, 10], E.NONE, [0, 0, whites]]
    r.t.players.forEach((p, i) => {
      p.has = holdings[i]
      p.chips = E.worth(p.has)
    })
    r.t.putAway.push({
      name: 'earlier',
      has: whites ? [13, 2, 5] : [13, 3, 0],
      lent: 0
    })
    expect(E.paper(r.t).reduce((n, p) => n + p.net, 0)).toBe(0)
    delete r.heard['D line']
    roundTwo(r)
    act(r, { k: 'raise', to: 409, c: [8, 0, 9] })
    act(r, { k: 'call', c: [8, 0, 9] })
    // Historical mix with the same worth, but no coherent paid allocation.
    r.t.hand!.pot = [16, 2, 0]
    expect(E.splitBets(r.t.hand!).complete).toBe(false)
    const id = r.playerOf.D
    if (whites) {
      const before = r.text()
      expect(() => r.take('A', returnRequest(r, 'A', 'remove', id))).toThrow(
        'returnwait'
      )
      expect(r.text()).toBe(before)
      deal(r)
      const original = structuredClone(r.t.hand!.over)
      r.take('A', returnRequest(r, 'A', 'remove', id))
      expect(r.t.hand!.over).toEqual(original)
    } else {
      const hand = structuredClone(r.t.hand)
      r.take('A', returnRequest(r, 'A', 'remove', id))
      expect(r.t.hand).toEqual(hand)
    }
    expect(r.t.putAway.find(p => p.name === 'D')!.has).toEqual([0, 0, whites])
  })
}
