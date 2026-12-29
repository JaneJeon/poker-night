import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import { layOut, stackFromTop, take } from '../../src/app/things/hand.ts'
import { chipsIn } from '../../src/app/things/thing.ts'
import { fixture, wait } from './exchange-recovery-fixture.ts'
import { returnRequest } from '../return-proof.ts'

test('a held exchange and a pressed button expire on connection loss; choosing the exact source again works', async () => {
  const f = await fixture()
  const old = f.held()
  const press = f.state().exchangePress
  expect(old.source?.take).toEqual({ w0: 10 })
  f.disconnect()
  await wait(() => expect(f.state().exchangeReady).toBe(false))
  expect(chipsIn(f.state().things, 'fingers')).toHaveLength(0)
  expect(f.state().target).toBeNull()
  await f.say(old, press)
  await wait(() => expect(f.connections).toBe(2))
  f.show()
  await wait(() => expect(f.state().exchangeReady).toBe(true))
  await f.say(old, press)
  expect(f.deliveries).toEqual([])
  f.totals()
  const fresh = f.held()
  expect(fresh).toEqual(old)
  await f.say(fresh)
  expect(f.deliveries).toHaveLength(1)
  expect(E.columnsOf(f.room.t, '0')[2]).toEqual([0, 10])
  f.totals()
})

test('a lost accepted acknowledgement survives a sequence-less writer and retries the exact receipt', async () => {
  const f = await fixture()
  const quote = f.held()
  f.withoutAnswer()
  // The first delivery reaches the current Room. The reconnect reaches the old protocol.
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.legacy(true)
  await wait(() => expect(f.state().table?.exchangeSeq).toBeUndefined())
  await sent
  expect(f.state().pendingExchange).toMatchObject({
    uncertain: true,
    sent: true
  })
  expect(f.state().pendingExchange?.quote).toEqual(quote)
  expect(f.state().table?.exchangeSeq).toBeUndefined()
  expect(f.state().said).toBe(false)
  expect(f.state().trips.size).toBe(0)
  expect(f.state().soundAct).toBeNull()
  f.totals()
  const stored = JSON.stringify(f.room.t)
  expect(f.deliveries).toHaveLength(1)
  expect(f.refusals).toEqual([])
  f.legacy(false)
  f.show()
  await wait(() => expect(f.state().pendingExchange).toBeNull())
  expect(f.deliveries).toHaveLength(2)
  expect(f.deliveries[1]).toEqual(f.deliveries[0])
  expect(JSON.stringify(f.room.t)).toBe(stored)
  f.totals()
  const next = f.held(1)
  expect(next.seq).toBe(1)
  await f.say(next)
  expect(f.deliveries).toHaveLength(3)
  expect(f.deliveries[2].i).not.toBe(f.deliveries[0].i)
  expect(f.room.t.exchanges?.['0']?.seq).toBe(2)
  f.totals()
})

test('a replacement occupant is never charged the former occupant’s interrupted receipt', async () => {
  const f = await fixture()
  const quote = f.held()
  f.withoutAnswer()
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.room.take('0', {
    ...returnRequest(f.room, '0', 'notme', '0'),
    i: 'leave-old'
  })
  f.room.take('0', { t: 'sit', name: 'New person', i: 'sit-new' })
  const replacement = f.room.playerOf['0']
  await wait(() => expect(f.state().table?.me).toBe(replacement))
  await sent
  expect(f.deliveries).toHaveLength(1)
  expect(f.refusals).toEqual([])
  expect(f.state().pendingExchange).toBeNull()
  expect(E.stacks(f.room.t, replacement)).toEqual([4, 8, 20])
  f.totals()
  const newQuote = f.held()
  expect(newQuote).toMatchObject({ from: replacement, seq: 0 })
  await f.say(newQuote)
  expect(f.room.t.exchanges?.[replacement]?.seq).toBe(1)
  f.totals()
})

test('a short interruption preserves a known ordinary grip and lawful staged chips', async () => {
  const f = await fixture()
  const t = f.room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (t.hand!.seats[t.hand!.turn].id !== '0')
    E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'check' })
  // Catch up directly to the actual turn before staging chips.
  f.disconnect()
  await wait(() => expect(f.state().exchangeReady).toBe(false))
  await wait(() => expect(f.connections).toBe(2))
  f.show()
  await wait(() => expect(f.state().table?.options).toBeTruthy())
  const [white] = stackFromTop(f.state().things, '0', 'white', 0)
  f.table.move(layOut(take(f.state().things, [white])), 0)
  const [red] = stackFromTop(f.state().things, '0', 'red', 0)
  f.table.move(take(f.state().things, [red]), 0, {
    hand: {
      pointer: 1,
      by: 'mouse',
      grip: { is: 'chips', kind: 'red', stack: 0 },
      start: { x: 0, y: 0 },
      at: { x: 10, y: 10 },
      moved: true
    }
  })
  f.disconnect()
  await wait(() => expect(f.state().exchangeReady).toBe(false))
  expect(f.state().hand?.pointer).toBe(1)
  await wait(() => expect(f.connections).toBe(3))
  f.show()
  await wait(() => expect(f.state().exchangeReady).toBe(true))
  expect(f.state().hand?.pointer).toBe(1)
  expect(f.state().things.find(c => c.id === white.id)?.place).toBe('cloth')
  expect(f.state().things.find(c => c.id === red.id)?.place).toBe('fingers')
  expect(f.deliveries).toEqual([])
})

test('a same-connection old capability view withdraws a held offer before release', async () => {
  const f = await fixture()
  const old = f.held()
  const press = f.state().exchangePress
  f.legacy(true)
  f.show()
  await wait(() => expect(f.state().exchangeReady).toBe(false))
  expect(f.state().target).toBeNull()
  expect(chipsIn(f.state().things, 'fingers')).toHaveLength(0)
  await f.say(old, press)
  expect(f.deliveries).toEqual([])
  f.totals()
  f.legacy(false)
  f.show()
  await wait(() => expect(f.state().exchangeReady).toBe(true))
  const fresh = f.held()
  await f.say(fresh)
  expect(f.deliveries).toHaveLength(1)
  f.totals()
})

test('an intervening old-page act can displace an accepted receipt before a retry', async () => {
  const f = await fixture()
  const quote = f.held()
  f.withoutAnswer()
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  expect(f.room.take('0', { t: 'swap', k: 0, with: '2', i: 'old-page' })).toBe(
    true
  )
  const actual = JSON.stringify(f.room.t)
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(1))
  await sent
  expect(f.deliveries).toHaveLength(1)
  expect(JSON.stringify(f.room.t)).toBe(actual)
  expect(f.state().pendingExchange).toBeNull()
  expect([...f.state().unconfirmedExchanges]).toEqual([quote])
  expect(f.state().said).toBe(false)
  f.totals()
  // A later current view cannot justify another delivery of the historical offer.
  f.show()
  await new Promise(resolve => setTimeout(resolve, 50))
  expect(f.deliveries).toHaveLength(1)
  // A new explicit choice is a new receipt. The prior outcome stays unknown.
  const fresh = f.held(1)
  expect(fresh.seq).toBe(2)
  await f.say(fresh)
  expect(f.deliveries).toHaveLength(2)
  expect(f.deliveries[1].i).not.toBe(f.deliveries[0].i)
  expect([...f.state().unconfirmedExchanges]).toEqual([quote])
  f.totals()
})

test('a lost acknowledgement on an uninterrupted connection also retries the exact ID', async () => {
  const f = await fixture()
  const quote = f.held()
  f.withoutAnswer('timeout')
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  expect(f.room.take('0', { t: 'swap', k: 0, with: '2', i: 'later-z' })).toBe(
    true
  )
  const saved = JSON.stringify(f.room.t)
  await wait(() => expect(f.refusals).toContain('late'))
  await sent
  expect(f.connections).toBe(1)
  expect(f.deliveries[1]).toEqual(f.deliveries[0])
  expect(JSON.stringify(f.room.t)).toBe(saved)
  expect(f.state().pendingExchange).toBeNull()
  expect([...f.state().unconfirmedExchanges]).toEqual([quote])
  f.totals()
})

test('an unresolved exchange on an old writer does not keep a legal check from being said', async () => {
  const f = await fixture()
  const t = f.room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (t.hand!.seats[t.hand!.turn].id !== '0')
    E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'check' })
  f.disconnect()
  await wait(() => expect(f.state().exchangeReady).toBe(false))
  await wait(() => expect(f.connections).toBe(2))
  f.show()
  await wait(() => expect(f.state().table?.options?.check).toBeTruthy())
  const quote = f.held()
  f.withoutAnswer()
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.legacy(true)
  await wait(() => expect(f.state().table?.exchangeSeq).toBeUndefined())
  await wait(() => expect(f.state().said).toBe(false))
  await sent
  const hand = f.state().table!.hand!
  const checked = f.say({
    t: 'act',
    no: hand.no,
    n: hand.n,
    move: { k: 'check' }
  })
  await wait(() => expect(f.deliveries[1]).toBeDefined())
  await wait(() =>
    expect({
      said: f.state().said,
      quiet: f.state().quiet,
      trips: f.state().trips.size,
      refusals: f.refusals
    }).toEqual({ said: false, quiet: false, trips: 0, refusals: [] })
  )
  await checked
  expect(f.deliveries[1]).toMatchObject({ t: 'act', move: { k: 'check' } })
  expect(f.room.t.hand!.n).toBeGreaterThan(hand.n)
  expect(f.state().pendingExchange?.uncertain).toBe(true)
  const saved = JSON.stringify(f.room.t)
  f.legacy(false)
  f.show()
  await wait(() => expect(f.state().pendingExchange).toBeNull())
  expect(f.deliveries[2]).toEqual(f.deliveries[0])
  expect(JSON.stringify(f.room.t)).toBe(saved)
  f.totals()
})

test('an obsolete stack source can be refused at the same sequence without inventing the original outcome', async () => {
  const f = await fixture()
  const quote = f.held()
  f.withoutDelivery()
  const sent = f.say(quote)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.room.stackGeneration++
  const stored = f.room.text()
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(1))
  await sent
  expect(f.deliveries).toHaveLength(1)
  expect(f.room.text()).toBe(stored)
  expect(f.state().pendingExchange).toBeNull()
  expect([...f.state().unconfirmedExchanges]).toEqual([quote])
  f.totals()
  const fresh = f.held()
  expect(fresh.seq).toBe(quote.seq)
  expect(fresh.source?.generation).toBe(f.room.stackGeneration)
  await f.say(fresh)
  expect(f.deliveries[1].i).not.toBe(f.deliveries[0].i)
  expect(f.room.t.exchanges?.['0']?.seq).toBe(1)
  f.totals()
})

test('a first refused delivery resolves even when its current view resets stack positions', async () => {
  const f = await fixture()
  const old = f.held()
  f.changeSource()
  await f.say(old)
  expect(f.refusals).toEqual(['late'])
  expect(f.deliveries).toHaveLength(1)
  // The redraw can retire the held receipt before the definite reply arrives.
  // Wait for the client to process both, not just the relay's refusal.
  await wait(() => {
    expect(f.state().pendingExchange).toBeNull()
    expect(f.state().unconfirmedExchanges.size).toBe(0)
  })
  f.totals()
  const next = f.held()
  expect(next.source?.generation).toBe(f.room.stackGeneration)
  await f.say(next)
  expect(f.deliveries).toHaveLength(2)
  expect(f.room.t.exchanges?.['0']?.seq).toBe(1)
  f.totals()
})

test('a newer deliberate quote keeps its own unknown result when an earlier acknowledgement arrives', async () => {
  const f = await fixture()
  const first = f.held()
  f.holdNextAnswer()
  const firstSent = f.say(first)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.legacy(true)
  f.show()
  await wait(() => expect(f.state().pendingExchange?.uncertain).toBe(true))
  await firstSent
  expect(f.deliveries).toHaveLength(1)
  f.legacy(false)
  f.show()
  await wait(() => expect(f.state().exchangeReady).toBe(true))
  const second = f.held(1)
  expect(second.seq).toBe(1)
  f.holdNextAnswer()
  const secondSent = f.say(second)
  await wait(() => expect(f.deliveries).toHaveLength(2))
  expect(f.deliveries[1].i).not.toBe(f.deliveries[0].i)
  f.legacy(true)
  f.show()
  await wait(() => expect(f.state().pendingExchange?.uncertain).toBe(true))
  await secondSent
  expect(f.state().pendingExchange?.quote).toEqual(second)
  expect([...f.state().unconfirmedExchanges]).toEqual([first])
  f.answerHeld(0)
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(0))
  expect(f.state().pendingExchange?.quote).toEqual(second)
  expect(f.state().pendingExchange?.uncertain).toBe(true)
  f.totals()
  f.legacy(false)
  f.show()
  f.answerHeld(1)
  await wait(() => expect(f.state().pendingExchange).toBeNull())
  expect(f.deliveries).toHaveLength(2)
  expect(f.room.t.exchanges?.['0']?.seq).toBe(2)
  f.totals()
})

test('a fresh source is usable before an obsolete first delivery finally receives its refusal', async () => {
  const f = await fixture()
  const old = f.held()
  f.changeSource()
  f.holdNextAnswer()
  await f.say(old)
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(1))
  expect(f.state().pendingExchange).toBeNull()
  const fresh = f.held()
  expect(fresh.source?.generation).toBe(f.room.stackGeneration)
  f.holdNextAnswer()
  const sent = f.say(fresh)
  await wait(() => expect(f.deliveries).toHaveLength(2))
  f.legacy(true)
  f.show()
  await wait(() => expect(f.state().pendingExchange?.uncertain).toBe(true))
  await sent
  f.answerHeld(0)
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(0))
  expect(f.state().pendingExchange?.quote).toEqual(fresh)
  expect(f.state().pendingExchange?.uncertain).toBe(true)
  f.legacy(false)
  f.show()
  f.answerHeld(1)
  await wait(() => expect(f.state().pendingExchange).toBeNull())
  expect(f.room.t.exchanges?.['0']?.seq).toBe(1)
  f.totals()
})

test('a fresh quote is sent while an accepted earlier source is still awaiting its acknowledgement', async () => {
  const f = await fixture()
  const old = f.held()
  f.holdNextAnswer()
  const first = f.say(old)
  await wait(() => expect(f.deliveries).toHaveLength(1))
  f.room.stackGeneration++
  f.show()
  await wait(() => expect(f.state().pendingExchange?.uncertain).toBe(true))
  await first
  const fresh = f.held(1)
  expect(fresh.seq).toBe(1)
  f.holdNextAnswer()
  const second = f.say(fresh)
  await wait(() => expect(f.deliveries).toHaveLength(2))
  f.room.stackGeneration++
  f.show()
  await wait(() => expect(f.state().pendingExchange?.uncertain).toBe(true))
  await second
  expect(f.state().pendingExchange?.quote).toEqual(fresh)
  f.answerHeld(0)
  await wait(() => expect(f.state().unconfirmedExchanges.size).toBe(0))
  expect(f.state().pendingExchange?.quote).toEqual(fresh)
  expect(f.state().pendingExchange?.uncertain).toBe(true)
  f.answerHeld(1)
  await wait(() => expect(f.state().pendingExchange).toBeNull())
  expect(f.room.t.exchanges?.['0']?.seq).toBe(2)
  f.totals()
})
