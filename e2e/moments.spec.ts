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
    .locator('.label:not([data-of^="name "]), .button, .text-button, .menu-row')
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
          if (generated)
            await info.attach('Named combinations', {
              body: shown(about(moment.view as View)).join('\n'),
              contentType: 'text/plain'
            })
        })
      }
    })
