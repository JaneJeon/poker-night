import type { Page } from '@playwright/test'

// The buttons at the bottom of the table by where they stand, for whoever presses what's there in either language.
export const FOLD = '.buttons [data-side=left] button'
export const MAIN = '.buttons :is([data-side=middle], [data-side=whole]) button'
export const ALL_IN = '.buttons [data-side=right] button'

/** One of them by its name. */
export const button = (page: Page, name: string | RegExp) =>
  page.locator('.buttons').getByRole('button', { name })

// In whichever language somebody plays.
export const START_OVER = /Start over|처음부터 다시/
export const NEXT_HAND = /Next hand|다음 판/
