// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { capturedRoundOne } from './heap-exchange-fixture.ts'
import { roomWith } from './exchange-fixture.ts'
import { returnRequest } from './return-proof.ts'
import {
  drag,
  button,
  wait,
  currentWire,
  open,
  click,
  press,
  release,
  held,
  pointer,
  liftBlack,
  hoverExchange,
  dropExchange,
  offerBlack,
  offerWhites,
  status
} from './legacy-quote-client-fixture.ts'

const unconfirmed = 'Couldn’t confirm the exchange. Check your chips.'

// Exercise the shipped client event handlers and actual Room's quote receipt. The mock socket
// controls which views are lost and which writer is visible on reconnect.
test('lost.said-once: an unsent press must be chosen again, but a sent quote retains its exact receipt', async () => {
  const room = capturedRoundOne()
  let wire = await open(room)
  expect(button()).not.toBeNull()
  press()
  expect(button()!.classList.contains('pressed')).toBe(true)
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  await wait()
  release()
  expect(wire.quotes()).toEqual([])
  click()
  const [quote] = wire.quotes()
  expect(quote).toMatchObject({
    t: 'exchange',
    from: '2',
    seq: 0,
    c: [0, 1, 0],
    back: [0, 0, 10],
    fromBets: true
  })
  expect(room.take('2', quote)).toBe(true)
  const accepted = room.text()
  wire.close() // the server saved it, but the ID never reached this page
  await wait()
  wire = currentWire()
  wire.view(room, undefined, false)
  await vi.advanceTimersByTimeAsync(18_000)
  expect(wire.quotes()).toEqual([])
  expect(button()).toBeNull()
  expect(status()).toBe(unconfirmed)
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  expect(wire.quotes()).toEqual([])
  await wait()
  expect(room.text()).toBe(accepted)
  expect(button()).toBeNull()
  expect(document.querySelector('[data-do="call"]')).not.toBeNull()
  expect(status()).toBe(unconfirmed)
  await offerWhites()
  dropExchange()
  const next = wire.quotes().at(-1)!
  expect(next).toMatchObject({
    from: '2',
    seq: 1,
    with: '1',
    c: [0, 0, 10],
    back: [0, 1, 0]
  })
  expect(next.i).not.toBe(quote.i)
  expect(room.take('2', next)).toBe(true)
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room, quote.i) // older receipt, while the newer request is uncertain
  expect(wire.quotes()).toEqual([next])
  expect(status()).toBe(unconfirmed)
  expect(room.take('2', next)).toBe(false)
  wire.view(room, next.i)
  await wait()
  expect(status()).toBeUndefined()
  wire.receive({ no: 'late' })
  wire.view(room)
  await wait()
  expect(document.querySelector('.me .why')).toBeNull()
  expect(wire.quotes()).toEqual([next])
  expect(room.view('2')).toMatchObject({ exchangeSeq: 2 })
})

test('drag.offer-stays-the-same: unknown writer returns only the held offer, current other-tab sequence refuses a stale release', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  let wire = await open(room)
  await offerBlack()
  wire.close()
  await wait()
  expect(held()).toBeNull()
  wire = currentWire()
  wire.view(room, undefined, false)
  await wait()
  dropExchange()
  expect(wire.quotes()).toEqual([])
  liftBlack()
  hoverExchange()
  await wait()
  expect(held()?.textContent).not.toContain('Exchange')
  wire.view(room)
  await wait()
  expect(held()).not.toBeNull() // a grip that had no exchange is still yours
  hoverExchange()
  await wait()
  expect(held()?.textContent).toContain('Exchange')
  room.take('2', {
    t: 'exchange',
    from: '2',
    seq: 0,
    i: 'other-tab',
    with: '0',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: null
  })
  wire.view(room)
  await wait()
  const saved = room.text()
  expect(held()?.textContent).not.toContain('Exchange')
  dropExchange()
  await wait()
  expect(wire.quotes()).toEqual([])
  expect(room.text()).toBe(saved)
  await offerBlack()
  dropExchange()
  const [fresh] = wire.quotes()
  expect(fresh).toMatchObject({ from: '2', seq: 1, with: '1', c: [1, 0, 0] })
  expect(room.take('2', fresh)).toBe(true)
  wire.view(room, fresh.i)
  await wait()
  expect(held()).toBeNull()
  expect(room.view('2')).toMatchObject({ exchangeSeq: 2 })
})

// Timeout reopens the raw connection before resending so untagged refusals cannot belong to two requests.
test('lost.said-once: a timed-out sent exchange can only retry the original receipt', async () => {
  const room = capturedRoundOne()
  const old = await open(room)
  click()
  const [quote] = old.quotes()
  expect(room.take('2', quote)).toBe(true)
  const saved = room.text()
  await vi.advanceTimersByTimeAsync(8500)
  expect(old.quotes()).toEqual([quote])
  const wire = currentWire()
  expect(wire).not.toBe(old)
  wire.view(room)
  expect(wire.quotes()).toEqual([quote])
  expect(room.take('2', quote)).toBe(false)
  wire.view(room, quote.i)
  await wait()
  expect(room.text()).toBe(saved)
  expect(button()).toBeNull()
  expect(document.querySelector('[data-do="call"]')).not.toBeNull()
})

test('a replacement cannot release or receive a retry of another person’s held quote', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  let wire = await open(room)
  await offerBlack()
  room.take('2', { ...returnRequest(room, '2', 'notme', '2'), i: 'give-back' })
  room.take('2', { t: 'sit', name: 'Replacement', i: 'new-seat' })
  expect(room.view('2').me).not.toBe('2')
  wire.view(room)
  await wait()
  dropExchange()
  expect(held()).toBeNull()
  expect(wire.quotes()).toEqual([])
  await offerBlack()
  dropExchange()
  const [sent] = wire.quotes()
  expect(sent.from).toBe(room.view('2').me)
  room.take('2', {
    ...returnRequest(room, '2', 'notme', '2'),
    i: 'another-give-back'
  })
  room.take('2', { t: 'sit', name: 'New replacement', i: 'another-seat' })
  expect(room.view('2').me).not.toBe(sent.from)
  const saved = room.text()
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  await wait()
  expect(wire.quotes()).toEqual([])
  expect(room.text()).toBe(saved)
  expect(held()).toBeNull()
  expect(status()).toBeUndefined()
  await offerBlack()
  dropExchange()
  const [fresh] = wire.quotes()
  expect(fresh.from).toBe(room.view('2').me)
  expect(room.take('2', fresh)).toBe(true)
  wire.view(room, fresh.i)
  await wait()
})

// At the current sequence the old receipt is no longer the one that can acknowledge the
// original. A late retry still must never make another transfer or claim that it failed.
test('a later accepted choice does not let a stale retry undo the original exchange', async () => {
  const room = capturedRoundOne()
  let wire = await open(room)
  click()
  const [first] = wire.quotes()
  expect(room.take('2', first)).toBe(true)
  room.take('2', {
    t: 'exchange',
    from: '2',
    seq: 1,
    i: 'other-tab',
    with: 'pot',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: first.no,
    fromBets: true
  })
  const saved = room.text()
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  expect(wire.quotes()).toEqual([])
  expect(() => room.take('2', first)).toThrow('late')
  await wait()
  expect(room.text()).toBe(saved)
  expect(status()).toBe(unconfirmed)
  expect(document.querySelector('.me .why')).toBeNull()
  const call = document.querySelector<HTMLButtonElement>('[data-do="call"]')!
  expect(call.textContent).toContain('41')
  call.click()
  const ordinary = wire.messages.at(-1)!
  expect(ordinary).toMatchObject({ t: 'act', move: { k: 'call' } })
  expect(room.take('2', ordinary)).toBe(true)
  wire.view(room, ordinary.i)
  await wait()
  expect(status()).toBe(unconfirmed)
  expect(wire.quotes()).toEqual([])
})

test('a first delivery refused on the current writer returns the offered chips', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const wire = await open(room)
  const source = document.querySelector('.me .slot[data-col="r0"]')!
  drag.down(pointer(120, 580, source))
  hoverExchange()
  await wait()
  expect(held()?.textContent).toContain('Exchange')
  dropExchange()
  const [quote] = wire.quotes()
  expect(quote).toMatchObject({
    from: '2',
    seq: 0,
    c: [0, 1, 0],
    back: [0, 0, 10]
  })
  room.take('0', { t: 'swap', k: 1, with: '1', i: 'drain-1' })
  room.take('0', { t: 'swap', k: 1, with: '1', i: 'drain-2' })
  const saved = room.text()
  expect(() => room.take('2', quote)).toThrow('none')
  wire.receive({ no: 'none' })
  wire.view(room)
  await wait()
  expect(room.text()).toBe(saved)
  expect(held()).toBeNull()
  expect(document.querySelector('.me .why')?.textContent).toBe('No change')
  expect(status()).toBeUndefined()
  expect(room.view('2')).toMatchObject({ exchangeSeq: 0 })
})

test('sequence-less view allows an ordinary known act without sending the retired quote later', async () => {
  const room = capturedRoundOne()
  let wire = await open(room, 'ko')
  click()
  const [quote] = wire.quotes()
  expect(room.take('2', quote)).toBe(true)
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room, undefined, false)
  await wait()
  expect(status()).toBe('교환됐는지 알 수 없어요. 칩을 확인해 주세요.')
  const call = document.querySelector<HTMLButtonElement>('[data-do="call"]')!
  call.click()
  const ordinary = wire.messages.at(-1)!
  expect(ordinary).toMatchObject({ t: 'act', move: { k: 'call' } })
  expect(room.take('2', ordinary)).toBe(true)
  wire.view(room, ordinary.i, false)
  await wait()
  expect(wire.quotes()).toEqual([])
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  await wait()
  expect(wire.quotes()).toEqual([])
  expect(status()).toBe('교환됐는지 알 수 없어요. 칩을 확인해 주세요.')
})

test('unanswered exact retry retires its send eligibility and releases ordinary play', async () => {
  const room = capturedRoundOne()
  let wire = await open(room)
  click()
  const [quote] = wire.quotes()
  expect(room.take('2', quote)).toBe(true)
  await vi.advanceTimersByTimeAsync(8500)
  wire = currentWire()
  wire.view(room)
  expect(wire.quotes()).toEqual([quote])
  await vi.advanceTimersByTimeAsync(8500)
  wire = currentWire()
  wire.view(room)
  await wait()
  expect(wire.quotes()).toEqual([])
  expect(status()).toBe(unconfirmed)
  expect(button()).toBeNull()
  expect(document.querySelector('[data-do="call"]')).not.toBeNull()
  await offerWhites()
  dropExchange()
  const [fresh] = wire.quotes()
  expect(fresh).toMatchObject({ seq: 1, from: '2' })
  expect(fresh.i).not.toBe(quote.i)
})

test('an exact retry within the receipt window may be late without establishing the first outcome', async () => {
  const room = capturedRoundOne()
  let wire = await open(room)
  click()
  const [quote] = wire.quotes()
  expect(room.take('2', { ...quote, i: 'other-tab' })).toBe(true)
  const saved = room.text()
  wire.close()
  await wait()
  wire = currentWire()
  wire.view(room)
  expect(wire.quotes()).toEqual([quote])
  expect(() => room.take('2', quote)).toThrow('late')
  wire.receive({ no: 'late' })
  wire.view(room)
  await wait()
  expect(room.text()).toBe(saved)
  expect(status()).toBe(unconfirmed)
  expect(document.querySelector('.me .why')).toBeNull()
  expect(document.querySelector('[data-do="call"]')).not.toBeNull()
  await offerWhites()
  dropExchange()
  const fresh = wire.quotes().at(-1)!
  expect(fresh).toMatchObject({ from: '2', seq: 1 })
  expect(fresh.i).not.toBe(quote.i)
  expect(room.take('2', fresh)).toBe(true)
  wire.view(room, fresh.i)
  await wait()
  expect(status()).toBe(unconfirmed)
})

test('a capable displaced view retires the send even before the raw refusal arrives', async () => {
  const room = capturedRoundOne()
  const old = await open(room)
  click()
  const [quote] = old.quotes()
  expect(room.take('2', { ...quote, i: 'other-tab' })).toBe(true)
  expect(
    room.take('2', {
      t: 'exchange',
      from: '2',
      seq: 1,
      i: 'other-second',
      with: 'pot',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: quote.no,
      fromBets: true
    })
  ).toBe(true)
  old.view(room)
  const wire = currentWire()
  expect(wire).not.toBe(old)
  old.receive({ no: 'late' })
  wire.view(room)
  await wait()
  expect(status()).toBe(unconfirmed)
  expect(wire.quotes()).toEqual([])
  document.querySelector<HTMLButtonElement>('[data-do="call"]')!.click()
  const ordinary = wire.messages.at(-1)!
  expect(ordinary).toMatchObject({ t: 'act', move: { k: 'call' } })
  old.receive({ no: 'late' }) // the old socket cannot refuse the newer ordinary request
  expect(room.take('2', ordinary)).toBe(true)
  wire.view(room, ordinary.i)
  await wait()
  expect(status()).toBe(unconfirmed)
})
