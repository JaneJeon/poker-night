import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { button } from './buttons.ts'
import { middleOf, mine } from './solo.ts'
import { hand, middle } from './hand.ts'
import { watchSound, heard, starts, oneCardSound } from './audio.ts'

function freshTable() {
  const table = E.newTable()
  for (const id of ['me', '~0', '~1', '~2']) E.sit(table, id, id)
  table.dealer = 'me'
  return table
}

function wonTable() {
  const me = 'me'
  const table = freshTable()
  E.deal(table, () => 0, Date.now(), me)
  const hand = table.hand!
  for (const seat of hand.seats) E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  while (hand.seats[hand.turn].id !== me)
    E.act(table, hand.seats[hand.turn].id, { k: 'check' })
  E.act(table, me, { k: 'raise', to: 1, c: [0, 0, 1] })
  while (!hand.over) E.act(table, hand.seats[hand.turn].id, { k: 'fold' })
  return table
}

// The room page and its audio come from the built app. The socket sends the
// real Room's views and applies the same requested actions as the server.
async function openRoom(page: Page, table = freshTable()) {
  const room = new Room()
  room.t = table
  for (const { id } of table.players) {
    room.playerOf[id] = id
    room.heard[`${id} connection`] = room.now
  }
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(text => {
      const message = JSON.parse(String(text)) as Message
      if (message.t === 'hi') ws.send('{"hi":1}')
      else if (message.t !== 'hold' && message.t !== 'look') {
        if (room.take('me', message)) ws.send(JSON.stringify(room.view('me')))
      }
    })
    ws.send(JSON.stringify(room.view('me')))
  })
  await page.goto('/t/dev?lang=en')
  return room
}

async function deal(page: Page, solo = false) {
  const target = solo
    ? page
        .locator('.buttons')
        .getByRole('button', { name: 'Deal', exact: true })
    : button(page, 'Deal')
  await expect(target).toBeVisible()
  // The room's button accepts a press only after it has stood for a moment.
  await page.waitForTimeout(400)
  await target.tap()
  await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
}

test('a phone tap starts the room’s dealt cards’ sound @phone', async ({
  page
}) => {
  await watchSound(page)
  const room = await openRoom(page)
  await deal(page)
  expect(room.t.hand).not.toBeNull()
  await heard(page)
})

test('a phone tap collects a room’s won chips with sound @phone', async ({
  page
}) => {
  await watchSound(page)
  const room = await openRoom(page, wonTable())
  const won = page.locator('.me button[data-do="stack"]')
  await expect(won).toBeVisible()
  await won.tap()
  await expect(won).toHaveCount(0)
  expect(room.t.hand!.over!.stacked).toContain('me')
  await heard(page)
})

// A browser may unlock the speaker even when the first recording request fails.
// A later real gesture must retry the recording and not leave the table silent.
test('a second phone gesture recovers a room’s failed recording request @phone', async ({
  page
}) => {
  await watchSound(page, true)
  await openRoom(page)
  await deal(page)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.blockedTapeFetches))
    .toBeGreaterThan(0)
  await page.evaluate(() => {
    window.audioProof.allowTape = true
  })
  await page.locator('.fan [data-do=mark]').first().tap()
  await heard(page)
})

test('a phone tap starts the single-player dealt cards’ sound @phone', async ({
  page
}) => {
  await watchSound(page)
  await page.goto('/solo?lang=en')
  await deal(page, true)
  await heard(page)
})

test('a phone tap collects single-player won chips with sound @phone', async ({
  page
}) => {
  await page.addInitScript(
    saved => localStorage.setItem('solo', saved),
    JSON.stringify({ table: wonTable(), wants: null })
  )
  await watchSound(page)
  await page.goto('/solo?lang=en')
  await expect
    .poll(async () => (await mine(page, 'won')).length)
    .toBeGreaterThan(0)
  const { x, y } = middleOf((await mine(page, 'won'))[0])
  await page.touchscreen.tap(x, y)
  await expect.poll(async () => (await mine(page, 'won')).length).toBe(0)
  await heard(page)
})

test('a second phone gesture recovers single-player’s failed recording request @phone', async ({
  page
}) => {
  await watchSound(page, true)
  await page.goto('/solo?lang=en')
  await deal(page, true)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.blockedTapeFetches))
    .toBeGreaterThan(0)
  await expect
    .poll(async () => (await mine(page, 'hand', 'card')).length)
    .toBe(4)
  await page.evaluate(() => {
    window.audioProof.allowTape = true
  })
  const [card] = await mine(page, 'hand', 'card')
  await page.touchscreen.tap(card.left + card.width * 0.8, middleOf(card).y)
  await expect
    .poll(async () => (await mine(page, 'spots', 'card')).length)
    .toBe(1)
  await heard(page)
})

function hiddenTable() {
  const table = freshTable()
  E.deal(table, () => 0, Date.now(), 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  const h = table.hand!
  while (h.seats[h.turn].id !== 'me')
    E.act(table, h.seats[h.turn].id, { k: 'check' })
  return table
}

const privateEdges = (page: Page) =>
  page.locator(
    '.thing[data-at="hidden"] .card-surface[data-private-peek="true"]'
  )
const otherHidden = (page: Page) =>
  page.locator('.thing[data-at="hidden"]').filter({
    has: page.locator('.card-surface[data-private-peek="false"]')
  })
const peel = (page: Page) =>
  privateEdges(page).evaluateAll(cards =>
    cards.map(card =>
      Number((card as HTMLElement).style.getPropertyValue('--peel'))
    )
  )
async function openHiddenSolo(page: Page, sampleEvery = 100) {
  await page.addInitScript(
    saved => localStorage.setItem('react-solo', saved),
    JSON.stringify({ table: hiddenTable(), wants: null })
  )
  await watchSound(page, false, sampleEvery)
  await page.goto('/solo?lang=en')
  await expect(privateEdges(page)).toHaveCount(2)
  await expect.poll(() => peel(page)).toEqual([0, 0])
  await expect(otherHidden(page).locator('.face')).toHaveCount(0)
  const [card] = await mine(page, 'hidden', 'card')
  return middleOf(card)
}

test('sound.card-bends: a phone tap lifts and settles the same private cards @phone @finger', async ({
  page
}) => {
  const { x, y } = await openHiddenSolo(page, 500)
  const ids = await privateEdges(page).evaluateAll(cards =>
    cards.map(c => c.parentElement!.dataset.id)
  )
  expect(await starts(page)).toBe(0)
  await page.touchscreen.tap(x, y)
  await expect.poll(() => peel(page)).toEqual([1, 1])
  await oneCardSound(page, 0)
  await page.touchscreen.tap(x, y)
  await expect.poll(() => peel(page)).toEqual([0, 0])
  await oneCardSound(page, 1)
  expect(
    await privateEdges(page).evaluateAll(cards =>
      cards.map(c => c.parentElement!.dataset.id)
    )
  ).toEqual(ids)
  const other = (await otherHidden(page).first().boundingBox())!
  await page.touchscreen.tap(
    other.x + other.width / 2,
    other.y + other.height / 2
  )
  await page.waitForTimeout(400)
  expect(await starts(page)).toBe(2)
  expect(await peel(page)).toEqual([0, 0])
  await expect(otherHidden(page).locator('.face')).toHaveCount(0)
  await page.reload()
  await expect(privateEdges(page)).toHaveCount(2)
  await page.waitForTimeout(400)
  expect(await starts(page)).toBe(0)
  expect(await peel(page)).toEqual([0, 0])
})

test('sound.card-bends: the first keyboard gesture lifts and settles the cards @phone @laptop', async ({
  page
}) => {
  await openHiddenSolo(page)
  await page.keyboard.press('p')
  await expect.poll(() => peel(page)).toEqual([1, 1])
  await oneCardSound(page, 0)
  await page.keyboard.press('p')
  await expect.poll(() => peel(page)).toEqual([0, 0])
  await oneCardSound(page, 1)
})

test('sound.card-bends: a real drag sounds on bend and return, without repeating on other frames @phone @finger', async ({
  page
}, info) => {
  const at = await openHiddenSolo(page)
  let sounds = 0
  const realTouch = info.project.name === 'finger'
  const finger = await hand(page, realTouch)
  if (realTouch) {
    // The first touch unlocks audio on release. The return must still be heard.
    await finger.down(at)
    await finger.move({ x: at.x, y: at.y - 25 })
    await expect.poll(async () => (await peel(page))[0]).toBeGreaterThan(0.08)
    expect(await starts(page)).toBe(sounds)
    await finger.up()
    await expect.poll(() => peel(page)).toEqual([0, 0])
    await oneCardSound(page, sounds++)
  } else {
    await page.touchscreen.tap(at.x, at.y)
    await oneCardSound(page, sounds++)
    await page.touchscreen.tap(at.x, at.y)
    await oneCardSound(page, sounds++)
  }
  await finger.down(at)
  await finger.move({ x: at.x, y: at.y - 25 })
  await expect.poll(async () => (await peel(page))[0]).toBeGreaterThan(0.08)
  await oneCardSound(page, sounds++)
  await finger.move({ x: at.x, y: at.y - 40 })
  await finger.move({ x: at.x, y: at.y - 20 })
  expect(await starts(page)).toBe(sounds)
  await finger.up()
  await expect.poll(() => peel(page)).toEqual([0, 0])
  await oneCardSound(page, sounds++)
  await finger.down(at)
  await finger.move({ x: at.x, y: at.y + 25 })
  await finger.up()
  await page.waitForTimeout(400)
  expect(await starts(page)).toBe(sounds)
  expect(await peel(page)).toEqual([0, 0])
})

test('sound.card-bends: the room prepares its tape before the first touch @phone', async ({
  page
}) => {
  await watchSound(page, false, 100, 500)
  await openRoom(page, hiddenTable())
  const target = page.locator('.me button.touch')
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  expect(
    await page.evaluate(() => window.audioProof.tapeFetches)
  ).toBeGreaterThan(0)
  expect(await starts(page)).toBe(0)
  // Wait for the controlled fetch latency, while audio is still locked.
  await page.waitForTimeout(500)
  await target.tap()
  await expect(target).toHaveAttribute('aria-pressed', 'true')
  await oneCardSound(page, 0)
})

test('sound.card-bends: a room has the same quiet tap, drag and return @phone @finger', async ({
  page
}, info) => {
  await watchSound(page)
  const room = await openRoom(page, hiddenTable())
  const target = page.locator('.me button.touch')
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  expect(await starts(page)).toBe(0)
  const at = await middle(target)
  let sounds = 0
  const realTouch = info.project.name === 'finger'
  const pointer = await hand(page, realTouch)
  const roomPeel = () =>
    page
      .locator('.me .sec')
      .evaluate(sec =>
        Number((sec as HTMLElement).style.getPropertyValue('--p'))
      )
  if (realTouch) {
    await pointer.down(at)
    await pointer.move({ x: at.x, y: at.y - 25 })
    await expect.poll(roomPeel).toBeGreaterThan(0.08)
    expect(await starts(page)).toBe(sounds)
    await pointer.up()
    await expect(target).toHaveAttribute('aria-pressed', 'false')
    await oneCardSound(page, sounds++)
  }
  await page.touchscreen.tap(at.x, at.y)
  await expect(target).toHaveAttribute('aria-pressed', 'true')
  await oneCardSound(page, sounds++)
  await page.touchscreen.tap(at.x, at.y)
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await oneCardSound(page, sounds++)
  await pointer.down(at)
  await pointer.move({ x: at.x, y: at.y - 25 })
  await expect.poll(roomPeel).toBeGreaterThan(0.08)
  await oneCardSound(page, sounds++)
  await pointer.move({ x: at.x, y: at.y - 35 })
  expect(await starts(page)).toBe(sounds)
  await pointer.up()
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await oneCardSound(page, sounds++)
  await pointer.down(at)
  await pointer.move({ x: at.x, y: at.y + 25 })
  await pointer.up()
  await page.waitForTimeout(400)
  expect(await starts(page)).toBe(sounds)
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('p')
  await expect(target).toHaveAttribute('aria-pressed', 'true')
  await oneCardSound(page, sounds++)
  await page.keyboard.press('p')
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await oneCardSound(page, sounds++)
  if (realTouch) {
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [at]
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: at.x, y: at.y - 25 }]
    })
    await oneCardSound(page, sounds++)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchCancel',
      touchPoints: []
    })
    await expect(target).toHaveAttribute('aria-pressed', 'false')
    await oneCardSound(page, sounds)
  }
  // Peeking never says a move or changes what lies on the table.
  expect(room.t.hand?.street).toBe(1)
  expect(room.t.hand?.seats.find(s => s.id === 'me')?.down).toHaveLength(2)
})
