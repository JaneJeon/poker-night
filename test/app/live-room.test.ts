import { expect, test, vi } from 'vitest'
import { takeSeat } from '../../src/app/state/seat.ts'
import {
  deal,
  KEY,
  ownCards,
  ownChips,
  pair,
  room,
  stops,
  TIME
} from './live-room-fixture.ts'

test.each(['before', 'after'] as const)(
  'the line breaks %s the room takes the deal, and it counts once after reconnect',
  async when => {
    const { ann, ben, hub, frames, broken, cut } = await pair()
    const old = ann.table!.hands
    cut(ann.token, 'deal', when)
    await deal(ann, ben)
    expect(broken).toEqual([ann.token])
    expect((await hub.look(KEY))!.t.hands).toBe(old + 1)
    const asks = frames.filter(
      ({ token, message }) => token === ann.token && message.t === 'deal'
    )
    expect(asks.length).toBe(when === 'before' ? 2 : 1)
    expect(new Set(asks.map(({ message }) => message.i)).size).toBe(1)
    expect(ann.refused).not.toHaveBeenCalled()
    expect(ann.table!.me).toBe(ann.me)
    if (when === 'after')
      expect(
        ann.tables.find(table => table.said.hand?.no === ann.table!.hand!.no)
          ?.looking
      ).toBe(false)
    expect(
      ben.table!.hand!.seats.find(seat => seat.id === ann.me)?.down
    ).toBeNull()
  }
)

test.each(['before', 'after'] as const)(
  'the line breaks %s the sealed room handles play again',
  async when => {
    const { ann, ben, hub, frames, broken, cut } = await pair()
    await hub.change(KEY, room => {
      room.seal()
      return true
    })
    await vi.waitFor(() => {
      expect(ann.view?.is).toBe('sealed')
      expect(ben.view?.is).toBe('sealed')
    }, TIME)
    cut(ann.token, 'again', when)
    const answer = ann.room.ask({ t: 'again' })
    await vi.waitFor(
      () => expect(ann.go).toHaveBeenCalledWith(KEY + '-next'),
      TIME
    )
    expect(await answer).toBeUndefined()
    expect(broken).toEqual([ann.token])
    const asks = frames.filter(
      ({ token, message }) => token === ann.token && message.t === 'again'
    )
    expect(asks).toHaveLength(2)
    expect(new Set(asks.map(({ message }) => message.i)).size).toBe(1)
    expect((await hub.look(KEY + '-next'))?.nameOf(ann.token)).toBe('Ann')
  }
)

test('an old swap is not repeated if another tab sharing the token has swapped since', async () => {
  const { ann, ben, phone, hub, frames, broken, cut, pause, resume } =
    await pair()
  const other = phone(KEY, ann.token)
  await vi.waitFor(() => expect(other.me).toBe(ann.me), TIME)
  pause(ann.token)
  cut(ann.token, 'swap', 'after')
  ann.talk.say({
    t: 'exchange',
    with: ben.me!,
    c: [0, 1, 0],
    back: [0, 0, 10],
    by: [1]
  })
  await vi.waitFor(() => expect(ownChips(other)).toEqual([4, 7, 30]), TIME)
  other.talk.say({
    t: 'exchange',
    with: ben.me!,
    c: [1, 0, 0],
    back: [0, 5, 0],
    by: [0]
  })
  await vi.waitFor(() => expect(ownChips(other)).toEqual([3, 12, 30]), TIME)
  resume()
  await vi.waitFor(() => {
    expect(ann.refused).toHaveBeenCalledOnce()
    expect(ownChips(ann)).toEqual([3, 12, 30])
  }, TIME)
  expect(broken).toEqual([ann.token])
  const asks = frames.filter(
    ({ token, message }) => token === ann.token && message.t === 'swap'
  )
  expect(asks.map(({ message }) => message.k)).toEqual([1, 0])
  expect(
    (await hub.look(KEY))!.t.players.find(p => p.id === ann.me)?.has
  ).toEqual([3, 12, 30])
})

test('an exchange sends single swaps in order and waits for each answer', async () => {
  const { ann, ben, hub, frames, replies } = await pair()
  ann.talk.say({
    t: 'exchange',
    with: ben.me!,
    c: [0, 2, 0],
    back: [0, 0, 20],
    by: [1, 1]
  })
  await vi.waitFor(() => expect(ownChips(ann)).toEqual([4, 6, 40]), TIME)
  const requests = frames.filter(({ message }) => message.t === 'swap')
  const swaps = requests.map(({ message }) => message)
  expect(swaps).toEqual([
    expect.objectContaining({ k: 1, with: ben.me }),
    expect.objectContaining({ k: 1, with: ben.me })
  ])
  expect(swaps.every(swap => typeof swap.i === 'string' && !!swap.i)).toBe(true)
  expect(new Set(swaps.map(swap => swap.i)).size).toBe(2)
  const firstAnswer = replies.find(
    reply =>
      reply.token === ann.token &&
      (JSON.parse(reply.text) as { got?: string }).got === swaps[0].i
  )
  expect(firstAnswer).toBeDefined()
  expect(firstAnswer!.order).toBeLessThan(requests[1].order)
  const players = (await hub.look(KEY))!.t.players
  expect(players.map(p => p.chips)).toEqual([300, 300])
  expect(players.find(p => p.id === ben.me)?.has).toEqual([4, 10, 0])
})

test('an exchange reports the actual chips returned when the earlier quote no longer matches', async () => {
  const { ann, ben } = await pair()
  ann.talk.say({
    t: 'exchange',
    with: ben.me!,
    c: [1, 0, 0],
    back: [0, 3, 20], // possible if the holder had only four reds when quoted
    by: [0, 1]
  })
  await vi.waitFor(() => {
    expect(ownChips(ann)).toEqual([3, 12, 30])
    expect(ann.table?.news).toMatchObject({
      k: 'swap',
      c: [1, 0, 0],
      back: [0, 4, 10]
    })
  }, TIME)
})

test('an exchange stops when a swap is refused and shows the accepted swaps', async () => {
  const { ann, ben, hub, frames } = await pair()
  ann.talk.say({
    t: 'exchange',
    with: ben.me!,
    c: [1, 3, 0],
    back: [0, 5, 30],
    by: [1, 1, 1, 0]
  })
  await vi.waitFor(() => {
    expect(ann.refused).toHaveBeenCalledOnce()
    expect(ownChips(ann)).toEqual([4, 6, 40])
  }, TIME)
  const swaps = frames
    .filter(({ message }) => message.t === 'swap')
    .map(({ message }) => message)
  expect(swaps.map(swap => swap.k)).toEqual([1, 1, 1])
  expect(swaps.every(swap => typeof swap.i === 'string' && !!swap.i)).toBe(true)
  expect(new Set(swaps.map(swap => swap.i)).size).toBe(3)
  expect(
    (await hub.look(KEY))!.t.players.find(p => p.id === ann.me)?.has
  ).toEqual([4, 6, 40])
})

test('a deal or choice from an older displayed table is refused', async () => {
  const { ann, ben, hub, frames } = await pair()
  const oldVersion = ann.table!.v - 1
  ann.talk.say({ t: 'deal', v: oldVersion })
  await vi.waitFor(() => expect(ann.refused).toHaveBeenCalledOnce(), TIME)
  expect((await hub.look(KEY))!.t.hand).toBeNull()
  expect(
    frames.find(({ message }) => message.t === 'deal')?.message
  ).toMatchObject({ v: oldVersion })
  ann.refused.mockClear()

  await deal(ann, ben)
  const oldHand = ann.table!.hand!.no - 1
  const cards = ownCards(ann).slice(0, 2) as number[]
  ann.talk.say({ t: 'pick', no: oldHand, cards })
  await vi.waitFor(() => expect(ann.refused).toHaveBeenCalledOnce(), TIME)
  expect(
    frames.find(({ message }) => message.t === 'pick')?.message
  ).toMatchObject({ no: oldHand })
  expect(
    (await hub.look(KEY))!.t.hand!.seats.find(p => p.id === ann.me)?.pick
  ).toBeNull()
})

test('the other client sees valid held chips and ignores an impossible delayed hold', async () => {
  const { ann, ben, hub } = await pair()
  await deal(ann, ben)
  for (const phone of [ann, ben]) {
    phone.talk.say({
      t: 'pick',
      cards: ownCards(phone).slice(0, 2) as number[]
    })
    await vi.waitFor(
      () =>
        expect(
          phone.table!.hand!.seats.find(p => p.id === phone.me)?.ready
        ).toBe(true),
      TIME
    )
  }
  await vi.waitFor(() => expect(ann.table!.deal).toBe(true), TIME)
  ann.talk.say({ t: 'deal' })
  await vi.waitFor(() => {
    expect(ben.table!.hand!.street).toBe(1)
    expect(ann.table!.hand!.street).toBe(1)
  }, TIME)
  const actor = ann.table!.hand!.turn === ann.me ? ann : ben
  const other = actor === ann ? ben : ann
  const { no, n } = actor.table!.hand!
  actor.talk.show!({ is: 'holding', chips: [0, 0, 1] })
  await vi.waitFor(
    () => expect(other.lifted).toHaveBeenCalledWith(actor.me, [0, 0, 1]),
    TIME
  )
  other.lifted.mockClear()

  // Hub relays glances without checking the receiver's newer view.
  hub.pass(KEY, actor.me!, {
    held: { id: actor.me, x: [0, 0, 999], no, n }
  })
  hub.pass(KEY, actor.me!, {
    held: { id: actor.me, x: [0, 0, 2], no, n }
  })
  await vi.waitFor(
    () => expect(other.lifted).toHaveBeenCalledWith(actor.me, [0, 0, 2]),
    TIME
  )
  expect(other.lifted.mock.calls).toEqual([[actor.me, [0, 0, 2]]])
})

test('a missing room is reported without a table', async () => {
  const { phone } = await room()
  const guest = phone('missing-room')
  await vi.waitFor(() => expect(guest.missing).toHaveBeenCalledOnce(), TIME)
  expect(guest.table).toBeUndefined()
})

test('a different browser taking back a seat cannot see its earlier hidden cards', async () => {
  const { ann, ben, phone, hub } = await pair()
  await deal(ann, ben)
  const id = ann.me!
  const cards = ownCards(ann)
  await ann.room.leave()
  await vi.waitFor(
    () => expect(ben.table!.players.find(p => p.id === id)?.on).toBe(false),
    TIME
  )

  const tablet = phone()
  await vi.waitFor(() => expect(tablet.view?.is).toBe('open'), TIME)
  expect(await tablet.room.ask({ t: 'claim', id })).toBeUndefined()
  await vi.waitFor(() => expect(tablet.table?.me).toBe(id), TIME)
  expect(ownCards(tablet)).toEqual([null, null, null, null])
  expect(
    (await hub.look(KEY))!.t.hand!.seats.find(seat => seat.id === id)?.down
  ).toEqual(cards)
  tablet.talk.say({ t: 'pick', cards: cards.slice(0, 2) as number[] })
  await vi.waitFor(() => expect(tablet.refused).toHaveBeenCalledOnce(), TIME)
  expect(tablet.table!.hand!.seats.find(seat => seat.id === id)?.ready).toBe(
    false
  )
})

test('the displayed hold lasts across an unrelated swap and ends when its colour changes', async () => {
  const { ann, ben } = await pair()
  await deal(ann, ben)
  for (const phone of [ann, ben]) {
    phone.talk.say({
      t: 'pick',
      cards: ownCards(phone).slice(0, 2) as number[]
    })
    await vi.waitFor(
      () =>
        expect(
          phone.table!.hand!.seats.find(p => p.id === phone.me)?.ready
        ).toBe(true),
      TIME
    )
  }
  await vi.waitFor(() => expect(ann.table!.deal).toBe(true), TIME)
  ann.talk.say({ t: 'deal' })
  await vi.waitFor(() => {
    expect(ben.table!.hand!.street).toBe(1)
    expect(ann.table!.hand!.street).toBe(1)
  }, TIME)
  const actor = ann.table!.hand!.turn === ann.me ? ann : ben
  const other = actor === ann ? ben : ann
  const seat = takeSeat(other.room.join)
  stops.push(seat.arrive())
  const state = () => seat.table.store.getState()
  await vi.waitFor(() => expect(state().table?.hand?.street).toBe(1), TIME)
  actor.talk.show!({ is: 'holding', chips: [0, 0, 2] })
  await vi.waitFor(
    () => expect(state().lifted).toEqual({ who: actor.me, chips: [0, 0, 2] }),
    TIME
  )

  const reds = ownChips(actor)[1]
  other.talk.say({
    t: 'exchange',
    with: actor.me!,
    c: [1, 0, 0],
    back: [0, 5, 0],
    by: [0]
  })
  await vi.waitFor(() => {
    expect(state().table?.players.find(p => p.id === actor.me)?.has[1]).toBe(
      reds - 5
    )
    expect(state().quiet).toBe(false)
    expect(state().trips.size).toBe(0)
  }, TIME)
  expect(state().lifted).toEqual({ who: actor.me, chips: [0, 0, 2] })

  const whites = ownChips(actor)[2]
  other.talk.say({
    t: 'exchange',
    with: actor.me!,
    c: [0, 1, 0],
    back: [0, 0, 10],
    by: [1]
  })
  await vi.waitFor(() => {
    expect(state().table?.players.find(p => p.id === actor.me)?.has[2]).toBe(
      whites - 10
    )
    expect(state().quiet).toBe(false)
    expect(state().trips.size).toBe(0)
    expect(state().lifted).toBeNull()
  }, TIME)
})
