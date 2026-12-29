// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { capturedRoundOne } from './heap-exchange-fixture.ts'
import {
  drag,
  pointer,
  open,
  wait,
  button
} from './legacy-quote-client-fixture.ts'

const stock = () =>
  [...document.querySelectorAll('.me .slot[data-col^=r] g.c')].map(e =>
    e.getAttribute('data-id')
  )

test('an accepted main exchange keeps the already laid chip in its own place', async () => {
  const room = capturedRoundOne()
  const wire = await open(room)
  const source = document.querySelector('.me .slot[data-col=r0]')!
  drag.down(pointer(120, 580, source))
  drag.move(pointer(120, 450))
  drag.end(pointer(120, 450))
  await wait()
  const cloth = () =>
    [...document.querySelectorAll('.me .fore g.c[data-c=r]')].map(e =>
      e.getAttribute('data-id')
    )
  expect(cloth()).toHaveLength(1)
  const laid = cloth()
  const available = stock()
  expect(button()).not.toBeNull()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  const [quote] = wire.quotes()
  expect(quote).toMatchObject({
    c: [0, 1, 0],
    back: [0, 0, 10],
    source: { take: { r0: 1 }, from: { r0: 7 }, generation: 0 }
  })
  expect(room.take('2', quote)).toBe(true)
  expect(room.t.news?.source).toEqual({ r0: 1 })
  wire.view(room, quote.i)
  await wait()
  expect(cloth()).toEqual(laid)
  expect(stock()).toEqual(available.slice(0, -1))
  expect(document.querySelectorAll(`g.c[data-id="${laid[0]}"]`)).toHaveLength(1)
  wire.view(room)
  await wait()
  expect(cloth()).toEqual(laid)
})

test('an ordinary main exchange still takes only the top available chip', async () => {
  const room = capturedRoundOne()
  const wire = await open(room)
  const available = stock()
  button()!.click()
  const [quote] = wire.quotes()
  expect(quote).toMatchObject({
    c: [0, 1, 0],
    back: [0, 0, 10],
    source: { take: { r0: 1 }, from: { r0: 7 }, generation: 0 }
  })
  expect(room.take('2', quote)).toBe(true)
  expect(room.t.news?.source).toEqual({ r0: 1 })
  wire.view(room, quote.i)
  await wait()
  expect(stock()).toEqual(available.slice(0, -1))
  expect(document.querySelectorAll('.me .fore g.c[data-c=r]')).toHaveLength(0)
})
