import { expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'

// Four browsers sit down, leave, return and deal. Give the whole journey
// the same budget as together.spec.ts, and fail a stuck action sooner.
test.describe.configure({ timeout: 60_000 })
test.use({ actionTimeout: 10_000, navigationTimeout: 10_000 })

const languages = [
  {
    lang: 'en',
    locale: 'en-US',
    tag: '@laptop',
    away: 'Away',
    free: 'Free this place',
    sit: 'Sit down',
    menu: 'Menu',
    notMe: 'Not me',
    thatsMe: 'Yes, that’s me',
    close: 'Close',
    deal: 'Deal'
  },
  {
    lang: 'ko',
    locale: 'ko-KR',
    tag: '@phone',
    away: '자리에 없어요',
    free: '자리 비우기',
    sit: '들어가기',
    menu: '메뉴',
    notMe: '저 아니에요',
    thatsMe: '네, 맞아요',
    close: '닫기',
    deal: '카드 돌리기'
  }
] as const

for (const words of languages) {
  test(
    `free.current-place: returning and leaving again withdraws Free (${words.lang})`,
    { tag: words.tag },
    async ({ page, browser, baseURL }, info) => {
      const contexts = await Promise.all(
        Array.from({ length: 3 }, () =>
          browser.newContext({
            baseURL,
            locale: words.locale,
            viewport: page.viewportSize(),
            hasTouch: words.tag === '@phone',
            isMobile: words.tag === '@phone'
          })
        )
      )
      const [ben, cat, dan] = await Promise.all(contexts.map(c => c.newPage()))
      const sit = async (person: Page, name: string) => {
        await person.getByRole('textbox').fill(name)
        await person.getByRole('button', { name: words.sit }).click()
        await expect(person.locator('.me .purse')).toBeVisible()
      }
      const danSeat = page.locator('.rival').filter({
        has: page.getByRole('heading', { name: 'Dane' })
      })
      const free = danSeat.getByRole('button', { name: words.free })
      const name = danSeat.getByRole('button', { name: 'Dane' })
      const returns: { roomRevision: number; awayMarker: string }[] = []
      page.on('websocket', ws =>
        ws.on('framesent', ({ payload }) => {
          const request = JSON.parse(String(payload)) as {
            t: string
            roomRevision: number
            awayMarker: string
          }
          if (request.t === 'remove') returns.push(request)
        })
      )
      try {
        await page.goto(`/?lang=${words.lang}`)
        await pressNewRoom(page)
        await sit(page, 'Elm')
        const link = new URL(page.url())
        link.searchParams.set('lang', words.lang)
        const newcomers = [
          [ben, 'Ben'],
          [cat, 'Cat'],
          [dan, 'Dane']
        ] as const
        await Promise.all(newcomers.map(([person]) => person.goto(link.href)))
        // Sit in order so the same people occupy the same places.
        for (const [person, name] of newcomers) await sit(person, name)
        await expect(danSeat).toBeVisible()
        await dan.goto('about:blank')
        await expect(danSeat.getByText(words.away)).toBeVisible()
        await name.click()
        await expect(free).toBeVisible()
        await info.attach('Free while Dane is away', {
          body: await page.screenshot({ scale: 'css' }),
          contentType: 'image/png'
        })
        const box = (await free.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()

        await dan.goto(link.href)
        await expect(dan.locator('.me .purse')).toBeVisible()
        await expect(danSeat.getByText(words.away)).toHaveCount(0)
        await expect(free).toHaveCount(0)
        await dan.goto('about:blank')
        await expect(danSeat.getByText(words.away)).toBeVisible()
        await expect(free).toHaveCount(0)
        await page.mouse.up()
        await expect(danSeat).toBeVisible()
        expect(returns).toEqual([])
        await info.attach('After Dane returns and leaves again', {
          body: await page.screenshot({ scale: 'css' }),
          contentType: 'image/png'
        })
        await name.click()
        await free.click()
        await expect(danSeat).toHaveCount(0)
        expect(returns).toHaveLength(1)
        expect(returns[0].roomRevision).toBeGreaterThan(0)
        expect(returns[0].awayMarker).not.toBe('')

        await page.getByRole('button', { name: words.menu }).click()
        const saved = page
          .getByRole('dialog')
          .locator('tr[data-place="got up"]')
        await expect(saved).toContainText('Dane')
        await expect(saved).toContainText('300')
        await info.attach('The freed place still has its line', {
          body: await page.screenshot({ scale: 'css' }),
          contentType: 'image/png'
        })

        // Dane comes back to the saved line, then gives up this device.
        await dan.goto(link.href)
        await sit(dan, 'Dane')
        await dan.getByRole('button', { name: words.menu }).click()
        await dan
          .getByRole('dialog')
          .getByRole('button', { name: words.notMe })
          .click()
        await expect(dan.locator('.me .purse')).toHaveCount(0)
        await expect(danSeat.getByText(words.away)).toBeVisible()
        await expect(saved).toHaveCount(0)
        await expect(
          page.getByRole('dialog').locator('tr[data-place="away"]')
        ).toContainText('Dane')
        const awayLine = page
          .getByRole('dialog')
          .locator('tr[data-place="away"]')
        await expect(awayLine).toContainText('300')
        await info.attach('Not me leaves the returned line intact', {
          body: await page.screenshot({ scale: 'css' }),
          contentType: 'image/png'
        })
        await dan.getByRole('button', { name: words.thatsMe }).click()
        await expect(dan.locator('.me .purse')).toBeVisible()
        await expect(danSeat.getByText(words.away)).toHaveCount(0)
        await expect(awayLine).toHaveCount(0)
        const back = page
          .getByRole('dialog')
          .locator('tr[data-place="here"]')
          .filter({ hasText: 'Dane' })
        await expect(back).toContainText('300')
        await page.getByRole('button', { name: words.close }).click()
        await page
          .locator('.bar')
          .getByRole('button', { name: words.deal })
          .click()
        await expect(dan.locator('.choosing .fan [data-do=mark]')).toHaveCount(
          4
        )
      } finally {
        await Promise.all(contexts.map(c => c.close()))
      }
    }
  )
}
