import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { button } from './buttons.ts'
import { middleOf, mine } from './solo.ts'

interface AudioProof {
  runningStarts: number
  signal: number
  blockedTapeFetches: number
  allowTape: boolean
}
declare global {
  interface Window {
    audioProof: AudioProof
  }
}

/** Listen to the native output graph without changing the game's audio, volume or mute state. */
async function watchSound(page: Page, failFirstTape = false) {
  await page.addInitScript(failFirstTape => {
    const proof = (window.audioProof = {
      runningStarts: 0,
      signal: 0,
      blockedTapeFetches: 0,
      allowTape: !failFirstTape
    })
    if (failFirstTape) {
      const fetch0 = window.fetch.bind(window)
      window.fetch = (...args: Parameters<typeof fetch>) => {
        const input = args[0]
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (!proof.allowTape && url.endsWith('.mp3')) {
          proof.blockedTapeFetches++
          return Promise.reject(
            new TypeError('controlled tape network failure')
          )
        }
        return fetch0(...args)
      }
    }
    const start = Reflect.get(AudioBufferSourceNode.prototype, 'start')
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number
    ) {
      if (duration === undefined) start.call(this, when, offset)
      else start.call(this, when, offset, duration)
      if (this.context.state === 'running') proof.runningStarts++
    }
    const connect = Reflect.get(AudioNode.prototype, 'connect')
    const analysers = new WeakMap<BaseAudioContext, AnalyserNode>()
    AudioNode.prototype.connect = function (
      this: AudioNode,
      ...args: unknown[]
    ) {
      const result = Reflect.apply(connect, this, args) as AudioNode
      const engine = this.context
      if (args[0] === engine.destination) {
        let analyser = analysers.get(engine)
        if (!analyser) {
          analyser = engine.createAnalyser()
          analyser.fftSize = 1024
          analysers.set(engine, analyser)
          const samples = new Float32Array(analyser.fftSize)
          const listening = analyser
          setInterval(() => {
            listening.getFloatTimeDomainData(samples)
            for (const sample of samples)
              proof.signal = Math.max(proof.signal, Math.abs(sample))
          }, 12)
        }
        Reflect.apply(connect, this, [analyser])
      }
      return result
    }
  }, failFirstTape)
}

async function heard(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.audioProof.runningStarts))
    .toBeGreaterThan(0)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.signal))
    .toBeGreaterThan(0.00001)
}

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
  const won = (await mine(page, 'won'))[0]
  const at = middleOf(won)
  await page.touchscreen.tap(at.x, at.y)
  await expect.poll(() => mine(page, 'won')).toHaveLength(0)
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
  const card = (await mine(page, 'hand', 'card'))[0]
  const at = middleOf(card)
  await page.touchscreen.tap(at.x, at.y)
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
