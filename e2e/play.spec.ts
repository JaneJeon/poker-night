// Plays practice hands with a mouse and the space bar, on the real server. Fails when the page or the server complains, when a chip
// comes or goes, or when the buttons say something else than the chips. What was pressed is in the report.
// More hands: HANDS=10 npx playwright test play
import { expect, test } from '@playwright/test'

const HANDS = Number(process.env.HANDS ?? 1)

// What the server says, as far as it matters here.
interface Told {
  no?: string
  players?: { has: number[] }[]
  hand?: { over: object | null; pot: number[] } | null
  options?: { max: number; call: number; check: boolean } | null
}

test.use({ viewport: { width: 1520, height: 942 } })

test(
  'whole hands against the bots',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }, info) => {
    test.setTimeout(HANDS * 120_000)
    const bad: string[] = []
    const story: string[] = []
    const t0 = Date.now()
    const log = (...x: unknown[]) =>
      story.push([((Date.now() - t0) / 1000).toFixed(1), ...x].join(' '))
    const wait = (ms: number) => page.waitForTimeout(ms)
    const there = async (s: string) => (await page.locator(s).count()) > 0
    const tag = () =>
      page.evaluate(
        () => document.querySelector<HTMLElement>('#air .tag')?.innerText
      )
    const line = (s: string) => s.replace(/\s+/g, ' ').trim()

    page.on('pageerror', e => bad.push(e.message))
    page.on(
      'console',
      m => m.type() === 'error' && bad.push(m.text().slice(0, 300))
    )
    let last: Told = {}
    let start: number[] | null = null
    page.on('websocket', socket =>
      socket.on('framereceived', ({ payload }) => {
        const m = JSON.parse(String(payload)) as Told
        const { players } = m
        if (m.no) bad.push('server said no: ' + m.no)
        if (!players) return
        last = m
        const pot = m.hand && !m.hand.over ? m.hand.pot : [0, 0, 0]
        const chips = [0, 1, 2].map(i =>
          players.reduce((n, p) => n + p.has[i], pot[i])
        )
        start ??= chips
        if (chips.join() !== start.join())
          bad.push(`chips changed: ${start.join()} -> ${chips.join()}`)
      })
    )

    // Points at the nth chip from the top of a stack, the way it lies once it's open, and says how many the stack shows as taken.
    const point = async (kind: string, n: number) => {
      const stack = page.locator(`.slot[data-arg=${kind}]`).last()
      const r = (await stack.locator('.stack').boundingBox())!
      const x = r.x + r.width / 2
      await page.mouse.move(700, 560)
      await wait(30)
      const top = await stack.evaluate(
        e => e.querySelector('g.c:last-of-type')!.getBoundingClientRect().top
      )
      await page.mouse.move(x, top + 8)
      await wait(150)
      if (n > 1) {
        const y = await stack.evaluate(
          (e, n) =>
            [...e.querySelectorAll('g.c')]
              .at(-n)!
              .firstElementChild!.getBoundingClientRect().bottom - 6,
          n
        )
        await page.mouse.move(x, y)
        await wait(150)
      }
      return Number(
        await stack.evaluate(e =>
          (e as HTMLElement).style.getPropertyValue('--u')
        )
      )
    }
    const dragTo = async (
      s: string,
      dx: (width: number) => number,
      dy: (height: number) => number
    ) => {
      await page.mouse.down()
      const r = (await page.locator(s).first().boundingBox())!
      await page.mouse.move(r.x + dx(r.width), r.y + dy(r.height), { steps: 6 })
      await wait(80)
      const says = await tag()
      await page.mouse.up()
      await wait(900)
      return says
    }

    await page.goto('/t/dev/practice')
    await page.waitForSelector('.me')
    await wait(1200)
    let tried = 0
    let hands = 0
    for (let i = 0; i < 2600 && hands < HANDS; i++) {
      if (await there('.bar:not(.wait) .keys [data-do=reset]')) {
        log('out of chips, or won everything')
        break
      }
      if ((await there('.choosing .fan')) && !(await there('.bar.wait'))) {
        await wait(900)
        await page.locator('.fan [data-do=mark]').nth(0).click()
        await wait(200)
        await page.locator('.fan [data-do=mark]').nth(1).click()
        await page.keyboard.press(' ')
        await wait(500)
        const stuck = await there('.choosing')
        log('two picked and one Space:', stuck ? 'NOT SENT' : 'sent')
        if (stuck) bad.push('space was swallowed')
        continue
      }
      if (await there('.bar:not(.wait) .keys [data-do=deal]')) {
        if (last.hand?.over) {
          hands++
          log(
            'hand over:',
            line(await page.locator('.cloth').innerText()).slice(0, 260)
          )
        }
        await wait(450)
        await page.keyboard.press(' ')
        await wait(400)
        continue
      }
      if (
        await there(
          '.bar:not(.wait) .keys :is([data-do=call],[data-do=check],[data-do=swap],[data-do=raise])'
        )
      ) {
        await wait(450)
        const { options } = last
        if (tried === 0 && options && options.max >= 3 && options.check) {
          tried = 1
          const shown = await point('w', 3)
          await page.mouse.down()
          await page.mouse.up()
          await wait(250)
          const button = line(
            await page.evaluate(
              () =>
                document.querySelector<HTMLElement>('.keys .go')?.innerText ??
                ''
            )
          )
          log('pointed at the 3rd, shows', shown, '| button', button)
          if (!button.includes(String(shown)))
            bad.push('button and stack disagree')
          await wait(400)
          await point('r', 1)
          log(
            'over a bot:',
            await dragTo(
              '.rival',
              w => w / 2,
              h => h * 0.55
            )
          )
          continue
        }
        if (tried < 2 && options && !options.check) {
          tried = 2
          log(
            'to call',
            options.call,
            'pointing shows',
            await point('w', Math.min(8, options.call))
          )
          log(
            'over the pile:',
            await dragTo(
              '.pot .heap',
              () => 25,
              () => 20
            )
          )
          continue
        }
        log(
          'press',
          line(
            await page.evaluate(() =>
              [...document.querySelectorAll<HTMLElement>('.keys button')]
                .map(e => e.innerText)
                .join(' | ')
            )
          )
        )
        await page.keyboard.press(' ')
        await wait(500)
        continue
      }
      await wait(60)
    }
    await info.attach('what happened', {
      body: story.join('\n'),
      contentType: 'text/plain'
    })
    expect([...new Set(bad)]).toEqual([])
    expect(hands).toBeGreaterThan(0)
  }
)
