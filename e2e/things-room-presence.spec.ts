import { expect, test } from '@playwright/test'
import { button } from './buttons.ts'
import { beforeEnd, showdownRoom } from './showdown.ts'
import { slowAward } from './slow-award.ts'

test(
  'leave.others-see-away: the winner leaves while the pile is moving',
  { tag: ['@finger', '@laptop'] },
  async ({ page }) => {
    const { room, open, broadcast } = showdownRoom(beforeEnd())
    await slowAward(page)
    await open(page)
    await button(page, 'Call 2').click()
    const winner = page.locator('.rival[data-id="~1"]')
    const hand = winner.getByText('Three sevens', { exact: true })
    await expect(hand).toBeVisible()
    await expect(winner.locator('.won')).toBeVisible({ timeout: 12000 })
    delete room.heard['~1 connection']
    broadcast()
    await expect(winner.locator('.id')).toContainText('Away')
    await expect(hand).toBeVisible()
    await expect(page.locator('svg[data-fly]').first()).toBeVisible()
    // The hand is still paying out. Only the label changes.
    const name = winner.locator('button[data-do=who]')
    await expect(name).toHaveCount(0)
    await expect(name).toBeVisible({ timeout: 12000 })
    await expect(page.locator('svg[data-fly]')).toHaveCount(0)
    await name.click()
    await expect(winner.locator('button[data-do=remove]')).toBeVisible()
    await expect(hand).toBeVisible()
    room.heard['~1 connection'] = room.now
    broadcast()
    await expect(winner.locator('button[data-do=remove]')).toHaveCount(0)
    await expect(winner.locator('.id')).not.toContainText('Away')
    await expect(hand).toBeVisible()
  }
)
