import type { Page } from '@playwright/test'

// The buttons at the bottom of the table by where they stand, for whoever presses what's there in either language.
export const FOLD = '.bar [data-side=left] button'
export const MAIN = '.bar :is([data-side=middle], [data-side=whole]) button'
export const ALL_IN = '.bar [data-side=right]:not([data-max=true]) button'

/** One of them by its name. The deck on the table has the same name as "Deal". */
export const button = (page: Page, name: string | RegExp) =>
  page.locator('.bar').getByRole('button', { name })

// In whichever language somebody plays.
export const START_OVER = /Start over|처음부터 다시/
export const NEXT_HAND = /Next hand|다음 판/
