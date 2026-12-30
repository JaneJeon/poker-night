import {
  expect,
  test,
  type Locator,
  type Page,
  type WebSocketRoute
} from '@playwright/test'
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
      page.getByRole('button', { name: 'New room' }),
      isMobile
    )
    await slideOff(
      page,
      page.getByRole('button', { name: 'Single player' }),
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
    await slideOff(page, page.locator('.keys [data-do=fold]'), isMobile)
    await slideOff(page, page.locator('.keys [data-do=call]'), isMobile)
    expect(betting.asked).toEqual([])
  }
)

test(
  'press.down-at-once-and-until-done: a pending bet feels a second press and rises on refusal',
  { tag },
  async ({ page, isMobile }) => {
    const { asked, sockets } = await table(page)
    const call = page.locator('.keys [data-do=call]')
    const pointer = await hand(page, isMobile)
    const before = await appearance(call)
    await pointer.down(await middle(call))
    await pointer.up()
    await expect.poll(() => asked).toEqual(['act'])
    await page.waitForTimeout(1000)
    await expect(call).toHaveClass(/\bpressed\b/)
    expect(await appearance(call)).not.toEqual(before)
    await pointer.down(await middle(call))
    // A second press rattles without saying the bet again.
    expect(
      await call.evaluate(e =>
        e
          .getAnimations()
          .some(
            a =>
              a.playState === 'running' &&
              (a.effect as KeyframeEffect)
                .getKeyframes()
                .some(f => Number(f.opacity) === 0.6)
          )
      )
    ).toBe(true)
    await pointer.up()
    await page.waitForTimeout(400)
    expect(asked).toEqual(['act'])
    sockets.at(-1)!.send('{"no":"late"}')
    sockets.at(-1)!.send(JSON.stringify(turn.view))
    await expect(call).not.toHaveClass(/\bpressed\b/)
    await expect.poll(() => appearance(call)).toEqual(before)
    expect(asked).toEqual(['act'])
  }
)

test(
  'press.down-at-once-and-until-done: a bet with no answer rises, says so and is not retried on reconnect',
  { tag },
  async ({ page, isMobile }) => {
    const { asked, sockets } = await table(page)
    const call = page.locator('.keys [data-do=call]')
    const pointer = await hand(page, isMobile)
    const before = await appearance(call)
    await pointer.down(await middle(call))
    await pointer.up()
    await expect.poll(() => asked).toEqual(['act'])
    await page.waitForTimeout(1000)
    await expect(call).toHaveClass(/\bpressed\b/)
    await expect(page.locator('.why')).toHaveText('No connection. Try again.', {
      timeout: 8500
    })
    await expect(call).not.toHaveClass(/\bpressed\b/)
    expect(await appearance(call)).toEqual(before)
    await sockets.at(-1)!.close({ code: 1012 })
    await expect.poll(() => sockets.length).toBe(2)
    await page.waitForTimeout(1000)
    expect(asked).toEqual(['act'])
  }
)
