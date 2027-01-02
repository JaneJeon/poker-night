import type { Page } from '@playwright/test'
import type { Table } from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { ME } from '../test/wager-fixture.ts'
import { openSolo, kept, untilYouAreAsked } from './solo.ts'
import { settle } from './table.ts'

// The built room client sends its actual messages to the same Room used by the server.
export async function openRoom(page: Page, table: Table, lang: string) {
  const room = new Room()
  room.t = table
  for (const player of table.players) {
    room.playerOf[player.id] = player.id
    room.heard[`${player.id} socket`] = room.now
  }
  await page.routeWebSocket(/\/ws\//, ws => {
    const view = () => ws.send(JSON.stringify(room.view(ME)))
    ws.onMessage(raw => {
      const message = JSON.parse(String(raw)) as Message
      if (message.t === 'hi') return ws.send('{"hi":1}')
      if (message.t === 'hold' || message.t === 'look') return
      room.take(ME, message)
      view()
    })
    view()
  })
  await page.clock.install()
  await page.goto('/t/dev?lang=' + lang)
  await settle(page)
}

export async function open(
  page: Page,
  client: 'room' | 'solo',
  table: Table,
  lang: string
) {
  if (client === 'room') {
    await openRoom(page, table, lang)
    return
  }
  await page.addInitScript(
    language => localStorage.setItem('langme', language),
    lang
  )
  await openSolo(page, table, `?lang=${lang}`)
  await untilYouAreAsked(page)
}

export const state = (page: Page, client: 'room' | 'solo', t: Table) =>
  client === 'room' ? Promise.resolve(t) : kept(page)
