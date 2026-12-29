// Every moment of a hand (moments.ts), as a phone and as a laptop, in both languages. Makes a still of each, and measures on every
// size of screen that nothing is cut off and nothing lies on something else.
// Look at the stills in the report (npx playwright show-report), or in shots/.
// What's wrong today is in known.json. Something new fails. After a repair: KNOWN=write npx playwright test moments
import fs from 'node:fs'
import { expect, test } from '@playwright/test'
import { measure } from './measure.ts'
import { moments } from './moments.ts'
import { seat, settle } from './table.ts'

const SCREENS = {
  phone: [
    '440x728',
    '402x666',
    '402x778',
    '375x553',
    '390x664',
    '393x655',
    '430x739',
    '440x763',
    '360x640'
  ],
  laptop: ['1040x728', '1440x780']
}
const known = JSON.parse(
  fs.readFileSync(new URL('known.json', import.meta.url), 'utf8')
) as Record<string, string[]>

for (const [device, sizes] of Object.entries(SCREENS))
  for (const lang of ['en', 'ko'])
    test.describe(`${device} ${lang}`, { tag: `@${device}` }, () => {
      test.use({ locale: lang })

      for (const [i, { name, view }] of moments.entries())
        test(`${i + 1}. ${name}`, async ({ page }, info) => {
          const errors: string[] = []
          page.on('pageerror', e => errors.push(e.message))
          page.on('console', m => m.type() === 'error' && errors.push(m.text()))
          const again = await seat(page, view)
          await page.clock.install()
          await page.goto(`/t/dev?lang=${lang}`)
          await settle(page)
          const path = `shots/${device}-${lang}/${String(i + 1).padStart(2, '0')}.png`
          await page.screenshot({ path })
          await info.attach(name, { path, contentType: 'image/png' })

          const wrong: string[] = []
          for (const size of sizes) {
            const [width, height] = size.split('x').map(Number)
            await page.setViewportSize({ width, height })
            again() // some things are fitted to the screen when they're drawn
            await settle(page)
            for (const fault of await page.evaluate(measure))
              wrong.push(`${size}: ${fault}`)
          }
          expect(errors).toEqual([])

          const key = `${i + 1}. ${name} (${lang}, ${device})`
          if (process.env.KNOWN === 'write')
            fs.appendFileSync(
              'test-results/known.txt',
              JSON.stringify([key, wrong]) + '\n'
            )
          else expect(wrong.filter(w => !known[key]?.includes(w))).toEqual([])
        })
    })
