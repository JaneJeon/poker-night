// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { capturedRoundOne } from './heap-exchange-fixture.ts'
import { roomWith } from './exchange-fixture.ts'
import {
  open,
  click,
  wait,
  currentWire,
  status,
  button,
  offerBlack,
  dropExchange,
  drag,
  pointer,
  hoverExchange
} from './legacy-quote-client-fixture.ts'

test('an exact late acknowledgement from the old line can settle the same request without playing its old view', async () => {
  const room = capturedRoundOne()
  const old = await open(room)
  click()
  const [quote] = old.quotes()
  expect(room.take('2', quote)).toBe(true)
  const accepted = room.text()
  old.close()
  await wait()
  const current = currentWire()
  old.view(room, quote.i)
  current.view(room)
  await wait()
  expect(current.quotes()).toEqual([])
  expect(room.text()).toBe(accepted)
  expect(status()).toBeUndefined()
  expect(button()).toBeNull()
  expect(document.querySelector('[data-do="call"]')).not.toBeNull()
})

test('an unchanged exchange count in a new hand cannot answer an undelivered old quote', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const old = await open(room)
  await offerBlack()
  dropExchange()
  const [quote] = old.quotes()
  room.heard = { '0 tab': room.now, '1 tab': room.now, '2 tab': room.now }
  expect(room.take('0', { t: 'deal', v: room.t.v, i: 'new-hand' })).toBe(true)
  expect(room.view('2')).toMatchObject({ exchangeSeq: 0 })
  const saved = room.text()
  expect(() => room.take('2', quote)).toThrow('late')
  old.close()
  await wait()
  const current = currentWire()
  current.view(room)
  await wait()
  expect(current.quotes()).toEqual([])
  expect(room.text()).toBe(saved)
  expect(status()).toBe('Couldn’t confirm the exchange. Check your chips.')
})

test('a refused retry interrupted before its current view is never sent when the holder later can change', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const old = await open(room)
  const source = document.querySelector('.me .slot[data-col="r0"]')!
  drag.down(pointer(120, 580, source))
  hoverExchange()
  await wait()
  dropExchange()
  const [quote] = old.quotes()
  expect(quote).toMatchObject({ c: [0, 1, 0], back: [0, 0, 10] })
  old.close() // original delivery was lost
  room.take('0', { t: 'swap', k: 1, with: '1', i: 'drain-1' })
  room.take('0', { t: 'swap', k: 1, with: '1', i: 'drain-2' })
  await wait()
  const retry = currentWire()
  retry.view(room)
  expect(retry.quotes()).toEqual([quote])
  expect(() => room.take('2', quote)).toThrow('none')
  retry.receive({ no: 'none' })
  retry.close() // Hub's refusal can arrive before the current table
  expect(room.take('1', { t: 'swap', k: 1, with: '0', i: 'restore' })).toBe(
    true
  )
  const saved = room.text()
  await wait()
  const current = currentWire()
  current.view(room)
  await wait()
  expect(current.quotes()).toEqual([])
  expect(room.text()).toBe(saved)
  expect(status()).toBe('Couldn’t confirm the exchange. Check your chips.')
})

test('an abandoned ordinary action cannot refuse a new exchange on a fresh line', async () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  room.t.dealer = '2'
  room.heard = { '0 tab': room.now, '1 tab': room.now, '2 tab': room.now }
  const old = await open(room)
  document.querySelector<HTMLButtonElement>('[data-do="deal"]')!.click()
  expect(old.messages.at(-1)).toMatchObject({ t: 'deal' })
  await vi.advanceTimersByTimeAsync(8500)
  const current = currentWire()
  expect(current).not.toBe(old)
  current.view(room)
  await wait()
  await offerBlack()
  dropExchange()
  const [quote] = current.quotes()
  old.receive({ no: 'wait' })
  expect(room.take('2', quote)).toBe(true)
  current.view(room, quote.i)
  await wait()
  expect(status()).toBeUndefined()
  expect(room.view('2')).toMatchObject({ exchangeSeq: 1 })
})
