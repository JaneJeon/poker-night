import { expect, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { watchSound } from './audio.ts'
import { middleOf, mine } from './solo.ts'

function freshTable() {
  const table = E.newTable()
  for (const id of ['me', '~0', '~1', '~2']) E.sit(table, id, id)
  table.dealer = 'me'
  return table
}

export function wonTable() {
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
export async function openRoom(page: Page, table = freshTable()) {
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

export function hiddenTable() {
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

export const privateEdges = (page: Page) =>
  page.locator(
    '.thing[data-at="hidden"] .card-surface[data-private-peek="true"]'
  )
export const otherHidden = (page: Page) =>
  page.locator('.thing[data-at="hidden"]').filter({
    has: page.locator('.card-surface[data-private-peek="false"]')
  })
export const peel = (page: Page) =>
  privateEdges(page).evaluateAll(cards =>
    cards.map(card =>
      Number((card as HTMLElement).style.getPropertyValue('--peel'))
    )
  )
export async function openHiddenSolo(page: Page, sampleEvery = 100) {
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
