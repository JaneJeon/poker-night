import { expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'

const languages = [
  {
    lang: 'en',
    locale: 'en-US',
    tag: '@laptop',
    away: 'Away',
    free: 'Free this place',
    sit: 'Sit down',
    menu: 'Menu',
    notMe: 'Not me'
  },
  {
    lang: 'ko',
    locale: 'ko-KR',
    tag: '@phone',
    away: '자리에 없어요',
    free: '자리 비우기',
    sit: '들어가기',
    menu: '메뉴',
    notMe: '저 아니에요'
  }
] as const

for (const words of languages) {
  test(
    `free.current-place: returning and leaving again withdraws Free (${words.lang})`,
    { tag: words.tag },
    async ({ page, browser, baseURL }) => {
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
      try {
        await page.goto(`/?lang=${words.lang}`)
        await pressNewRoom(page)
        await sit(page, 'Elm')
        const link = new URL(page.url())
        link.searchParams.set('lang', words.lang)
        for (const [person, name] of [
          [ben, 'Ben'],
          [cat, 'Cat'],
          [dan, 'Dane']
        ] as const) {
          await person.goto(link.href)
          await sit(person, name)
        }
        await expect(danSeat).toBeVisible()
        await dan.goto('about:blank')
        await expect(danSeat.getByText(words.away)).toBeVisible()
        await name.click()
        await expect(free).toBeVisible()

        await dan.goto(link.href)
        await expect(dan.locator('.me .purse')).toBeVisible()
        await expect(danSeat.getByText(words.away)).toHaveCount(0)
        await expect(free).toHaveCount(0)
        await dan.goto('about:blank')
        await expect(danSeat.getByText(words.away)).toBeVisible()
        await expect(free).toHaveCount(0)
        await name.click()
        await free.click()
        await expect(danSeat).toHaveCount(0)

        await page.getByRole('button', { name: words.menu }).click()
        const saved = page
          .getByRole('dialog')
          .locator('tr[data-place="got up"]')
        await expect(saved).toContainText('Dane')
        await expect(saved).toContainText('300')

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
      } finally {
        await Promise.all(contexts.map(c => c.close()))
      }
    }
  )
}
