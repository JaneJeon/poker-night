import { expect, type Page } from '@playwright/test'
import { button } from './buttons.ts'
import { pressNewRoom, test } from './room-creation.ts'

async function sit(page: Page, name: string) {
  await page.getByRole('textbox').fill(name)
  await page.getByRole('button', { name: 'Sit down' }).click()
  await expect(page.locator('.me .purse')).toBeVisible()
}

test(
  'back.still-table-tells: a reclaimed chooser cannot answer, and the other player can go on',
  { tag: '@laptop' },
  async ({ page: elm, browser, baseURL }) => {
    const original = await browser.newContext({ baseURL, locale: 'en-US' })
    const replacement = await browser.newContext({ baseURL, locale: 'en-US' })
    const oak = await original.newPage()
    const fresh = await replacement.newPage()
    const oakName = elm
      .locator('.rival')
      .filter({ has: elm.getByRole('heading', { name: 'Oak' }) })
    try {
      await elm.goto('/?lang=en')
      await pressNewRoom(elm)
      await sit(elm, 'Elm')
      const link = elm.url()
      await oak.goto('/?lang=en')
      await oak.goto(link)
      await sit(oak, 'Oak')
      await button(elm, 'Deal').click()
      await expect(oak.locator('.me .fan [data-do=mark]')).toHaveCount(4)
      // A normal chooser has a lit name and an awaited tab.
      await expect(oakName).toHaveClass(/\bon\b/)
      await expect(oak).toHaveTitle('Poker night (Pick two)')

      await oak.goBack()
      await expect(oakName.getByText('Away')).toBeVisible()
      await fresh.goto(link)
      await expect(fresh.getByText('Are you Oak?')).toBeVisible()
      await fresh.getByRole('button', { name: 'Yes, that’s me' }).click()
      await expect(fresh.locator('.me .purse')).toBeVisible()
      await expect(fresh).toHaveTitle('Poker night')
      await expect(fresh.locator('.me .hand .back')).toHaveCount(4)
      await expect(fresh.locator('.me .hand button')).toHaveCount(0)

      const cards = elm.locator('.me .fan [data-do=mark]')
      await cards.first().click()
      await cards.last().click()
      await button(elm, 'Show these two').click()
      await expect(button(elm, 'Go on without Oak')).toBeVisible()
      await expect(oakName).not.toHaveClass(/\bon\b/)
      await elm.waitForTimeout(7500)
      await expect(
        elm.getByText('Waiting for Oak', { exact: true })
      ).toHaveCount(0)
      await expect(fresh).toHaveTitle('Poker night')
      await button(elm, 'Go on without Oak').click()
      await expect(button(elm, 'Tap again and Oak folds')).toBeVisible()
      await button(elm, 'Tap again and Oak folds').click()
      await expect(button(elm, 'Next hand')).toBeVisible()
      await expect(oakName.getByText('Folded')).toBeVisible()
    } finally {
      await original.close()
      await replacement.close()
    }
  }
)
