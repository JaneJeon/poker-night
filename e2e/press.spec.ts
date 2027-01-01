import {
  expect,
  test,
  type Locator,
  type Page,
  type WebSocketRoute
} from '@playwright/test'
import { button, MAIN } from './buttons.ts'
import { hand, middle } from './hand.ts'
import { moments } from './moments.ts'

const turn = moments.find(m => m.name === 'Your turn, 4 to call')!
const door = moments.find(m => m.name === 'A new room before you sit down')!
const tag = ['@laptop', '@finger']

// Only the replies are controlled. The page, styles, pointer handling and timers come from dist.
async function table(page: Page, moment = turn) {
  const asked: string[] = []
  const sockets: WebSocketRoute[] = []
  await page.routeWebSocket(/\/ws\//, ws => {
    sockets.push(ws)
    ws.onMessage(text => {
      const { t } = JSON.parse(String(text)) as { t: string }
      if (t === 'hi') ws.send('{"hi":1}')
      else if (t !== 'hold' && t !== 'look') asked.push(t)
    })
    ws.send(JSON.stringify(moment.view))
  })
  await page.goto('/t/dev?lang=en')
  await page.waitForTimeout(600)
  return { asked, sockets }
}

const appearance = (button: Locator) =>
  button.evaluate(e => {
    const s = getComputedStyle(e)
    return {
      opacity: s.opacity,
      transform: s.transform,
      shadow: s.boxShadow,
      background: s.backgroundImage,
      color: s.backgroundColor
    }
  })

const isDown = (button: Element) => button.matches('.pressed, [data-pressed]')

async function slideOff(page: Page, button: Locator, touch: boolean) {
  const pointer = await hand(page, touch)
  await expect(button).toBeVisible()
  const at = await middle(button)
  const before = await appearance(button)
  await pointer.down(at)
  // Measure the down state before releasing, without relying on :active or waiting for a click.
  expect(await button.evaluate(isDown)).toBe(true)
  expect(await appearance(button)).not.toEqual(before)
  const box = (await button.boundingBox())!
  const y = box.y >= 35 ? box.y - 30 : box.y + box.height + 30
  await pointer.move({ x: at.x, y })
  expect(await button.evaluate(isDown)).toBe(false)
  expect(await appearance(button)).toEqual(before)
  await pointer.up()
  await page.waitForTimeout(350)
}

test(
  'press.down-at-once-and-until-done: title buttons rise when you slide off',
  { tag },
  async ({ page, isMobile }) => {
    const requests: string[] = []
    await page.route('**/rooms', route => {
      requests.push(route.request().method())
      return route.fulfill({ json: { no: 'net' } })
    })
    await page.goto('/?lang=en')
    await slideOff(
      page,
      page.getByRole('button', { name: 'New Room' }),
      isMobile
    )
    await slideOff(
      page,
      page.getByRole('button', { name: 'Single Player' }),
      isMobile
    )
    await slideOff(page, page.getByRole('radio', { name: '한국어' }), isMobile)
    expect(requests).toEqual([])
    expect(new URL(page.url()).pathname).toBe('/')
  }
)

test(
  'press.down-at-once-and-until-done: the door button rises when you slide off',
  { tag },
  async ({ page, isMobile }) => {
    const connection = await table(page, door)
    await page.getByRole('textbox', { name: 'Your name' }).fill('Player')
    await slideOff(
      page,
      page.getByRole('button', { name: 'Sit down' }),
      isMobile
    )
    expect(connection.asked).toEqual([])
  }
)

test(
  'press.down-at-once-and-until-done: bet buttons rise when you slide off',
  { tag },
  async ({ page, isMobile }) => {
    const betting = await table(page)
    await slideOff(page, button(page, 'Fold'), isMobile)
    await slideOff(page, button(page, 'Call 4'), isMobile)
    expect(betting.asked).toEqual([])
  }
)

test(
  'press.down-at-once-and-until-done: a bet stays down and nothing else can be said until it is refused',
  { tag },
  async ({ page, isMobile }) => {
    const { asked, sockets } = await table(page)
    const call = button(page, 'Call 4')
    const pointer = await hand(page, isMobile)
    const before = await appearance(call)
    await pointer.down(await middle(call))
    await pointer.up()
    await expect.poll(() => asked).toEqual(['act'])
    await page.waitForTimeout(1000)
    await expect(call).toHaveAttribute('data-pending')
    expect(await appearance(call)).not.toEqual(before)
    const fold = button(page, 'Fold')
    await expect(fold).toBeDisabled()
    await pointer.down(await middle(fold))
    await pointer.up()
    await pointer.down(await middle(call))
    await pointer.up()
    await page.waitForTimeout(400)
    expect(asked).toEqual(['act'])
    sockets.at(-1)!.send('{"no":"late"}')
    sockets.at(-1)!.send(JSON.stringify(turn.view))
    await expect(call).not.toHaveAttribute('data-pending')
    await expect.poll(() => appearance(call)).toEqual(before)
    expect(asked).toEqual(['act'])
    await button(page, 'Fold').click()
    await expect.poll(() => asked).toEqual(['act', 'act'])
  }
)

test(
  'press.down-at-once-and-until-done: a bet with no answer rises, says so and is not retried on reconnect',
  { tag },
  async ({ page, isMobile }) => {
    const { asked, sockets } = await table(page)
    const call = button(page, 'Call 4')
    const pointer = await hand(page, isMobile)
    const before = await appearance(call)
    await pointer.down(await middle(call))
    await pointer.up()
    await expect.poll(() => asked).toEqual(['act'])
    await page.waitForTimeout(1000)
    await expect(call).toHaveAttribute('data-pending')
    await expect(page.locator('.why')).toHaveText('No connection. Try again.', {
      timeout: 8500
    })
    await expect(call).not.toHaveAttribute('data-pending')
    expect(await appearance(call)).toEqual(before)
    await sockets.at(-1)!.close({ code: 1012 })
    await expect.poll(() => sockets.length).toBe(2)
    await page.waitForTimeout(1000)
    expect(asked).toEqual(['act'])
  }
)

test(
  'button.must-have-stood: a press never says anything but what the button said when it was touched',
  { tag },
  async ({ page, isMobile }) => {
    const { asked, sockets } = await table(page)
    const pointer = await hand(page, isMobile)
    await pointer.down(await middle(button(page, 'Call 4')))
    const view = structuredClone(turn.view) as { options: { call: number } }
    view.options.call = 3
    sockets.at(-1)!.send(JSON.stringify(view))
    await expect(button(page, 'Call 3')).toBeVisible()
    expect(await page.locator(MAIN).evaluate(isDown)).toBe(false)
    await pointer.up()
    await page.waitForTimeout(400)
    expect(asked).toEqual([])
    await button(page, 'Call 3').click()
    await expect.poll(() => asked).toEqual(['act'])
  }
)

test(
  'keys.say-what-buttons-say: the space bar says what the main button says, once',
  { tag: '@laptop' },
  async ({ page }) => {
    const { asked } = await table(page)
    await page.keyboard.press('Space')
    await page.keyboard.press('Space')
    await page.keyboard.press('f')
    await expect(button(page, 'Call 4')).toHaveAttribute('data-pending')
    expect(asked).toEqual(['act'])
  }
)
