// A still of every moment (moments.ts) on a phone and on a laptop, with no word cut off.
// The stills are in the report (npx playwright show-report) and in shots/.
import { expect, test, type Page } from '@playwright/test'
import { everyMoment, layoutMoments } from './moments.ts'
import { about, type View } from './situations/questions.ts'
import { shown } from './situations/index.ts'
import { open } from './table.ts'

// The stills show what was wrong, and a trace of every step would take longer than the test itself.
test.use({ trace: 'off' })

const moments = everyMoment()

/** Words that don't fit where they stand, in the real letters. Only a long name may be cut. That nothing lies on anything is worked out in test/app/lies-clear.test.ts. */
const cutOff = (page: Page) =>
  page
    .locator(
      '.label:not([data-of^="name "]), .label.lit, .button, .text-button, .menu-row'
    )
    .evaluateAll(all =>
      all
        .filter(e => e.scrollWidth > e.clientWidth + 1)
        .map(e => `"${e.textContent}" is cut off`)
    )

for (const device of ['phone', 'laptop'])
  for (const lang of ['en', 'ko'])
    test.describe(`${device} ${lang}`, { tag: `@${device}` }, () => {
      test.use({ locale: lang })

      for (const { index, moment, generated } of layoutMoments(
        moments,
        device,
        lang
      )) {
        test(`${index + 1}. ${moment.name}`, async ({ page }, info) => {
          const errors: string[] = []
          page.on('pageerror', e => errors.push(e.message))
          await open(page, moment, lang)
          const path = `shots/${device}-${lang}/${String(index + 1).padStart(3, '0')}.png`
          await page.screenshot({ path })
          await info.attach(moment.name, { path, contentType: 'image/png' })

          expect(errors).toEqual([])
          expect(await cutOff(page)).toEqual([])
          if (moment.situationHand) {
            const selectors: Record<string, string> = {
              'one card is picked': '.thing[data-at=spots]',
              'two cards are picked': '.thing[data-at=spots]',
              'a card is carried': '.thing[data-carried=true][data-at=hand]',
              'a picked card is carried back':
                '.thing[data-carried=true][data-at=spots]',
              'chips are carried': '.thing[data-at=fingers]',
              'chips are laid out': '.thing[data-at=cloth]',
              'chips of every colour are laid out': '.thing[data-at=cloth]',
              'your hidden cards are lifted':
                '.card-surface[data-private-peek=true]',
              'your deal or betting button is held down':
                '.buttons button[data-pressed]',
              'the menu is open': '[role=dialog]'
            }
            const selected = page.locator(selectors[moment.situationHand])
            if (moment.situationHand === 'two cards are picked')
              await expect(selected).toHaveCount(2)
            else await expect(selected.first()).toBeVisible()
          }
          if (generated)
            await info.attach('Named combinations', {
              body: shown(
                about(moment.view as View),
                moment.situationHand
              ).join('\n'),
              contentType: 'text/plain'
            })
        })
      }
    })
