import { expect, test, type Locator, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

// Between hands, Dane's place has been freed. His six blacks are in the case.
async function openDoor(
  page: Page,
  seated: Record<string, E.Chips>,
  broke: string[] = []
) {
  const room = new Room()
  for (const [name, has] of Object.entries(seated)) {
    room.t.players.push({ id: name, name, has, chips: E.worth(has) })
    room.playerOf[name] = name
    room.heard[`${name} socket`] = room.now
  }
  room.t.putAway.push({ name: 'Dane', has: [6, 0, 0], lent: 0 })
  for (const name of broke)
    room.t.putAway.push({ name, has: [0, 0, 0], lent: 0 })

  await page.routeWebSocket(/\/ws\//, ws => {
    const view = () => ws.send(JSON.stringify(room.view('guest')))
    ws.onMessage(raw => {
      const message = JSON.parse(String(raw)) as { t: string }
      if (message.t === 'hi') return ws.send('{"hi":1}')
      try {
        room.take('guest', message)
        view()
      } catch (error) {
        if (!(error instanceof E.Nope)) throw error
        ws.send(JSON.stringify({ no: error.message }))
      }
    })
    view()
  })
  await page.goto('/t/dev?lang=en')
  async function sit(name: string) {
    await page.getByRole('textbox').fill(name)
    await page.getByRole('button', { name: 'Sit down', exact: true }).click()
  }
  return { room, sit }
}

async function myStacks(page: Page) {
  const mine = page.locator('.me .purse')
  await expect(mine.locator('.n')).toHaveText('300')
  await expect
    .poll(() => mine.evaluate(e => e.getAnimations({ subtree: true }).length))
    .toBe(0)
  return mine
}

function colours(place: Locator) {
  return place
    .locator('.stock g.c:visible')
    .evaluateAll(chips =>
      ['k', 'r', 'w'].map(
        colour => chips.filter(c => c.getAttribute('data-c') === colour).length
      )
    )
}

test(
  'place.sit-brings-300: all the whites are already on the table',
  { tag: '@laptop' },
  async ({ page }) => {
    const { room, sit } = await openDoor(page, {
      Ari: [10, 32, 80],
      Bo: [0, 0, 0],
      Cleo: [0, 0, 0]
    })
    await sit('Eli')
    const mine = await myStacks(page)
    const eli = E.player(room.t, room.playerOf.guest)
    expect(eli.has).toEqual([5, 5, 0])
    expect(await colours(mine)).toEqual(eli.has)
    expect(E.total(room.t)).toEqual([15, 37, 80])
    expect(await colours(page.locator('.me .purse, .rival .own'))).toEqual(
      E.total(room.t)
    )
  }
)

test(
  'place.case-reserves-returns: only a returning name can sit down',
  { tag: '@laptop' },
  async ({ page }) => {
    const { room, sit } = await openDoor(
      page,
      { Ari: [7, 21, 40], Gia: [20, 16, 40], Hal: [6, 0, 0] },
      ['Bo', 'Cleo', 'Eli', 'Fran']
    )
    await expect(page.locator('.door-questions')).toContainText(/chips/i)
    await sit('Ivy')
    await expect(page.getByRole('alert')).toContainText(/chips/i)
    expect(room.playerOf.guest).toBeUndefined()
    await sit('Dane')
    const mine = await myStacks(page)
    expect(await colours(mine)).toEqual([6, 0, 0])
    expect(E.total(room.t)).toEqual([39, 37, 80])
  }
)
