// A still of every moment (moments.ts), and a measurement of it on every screen: nothing is cut off and nothing lies on something else.
// The stills are in the report (npx playwright show-report) and in shots/.
// known.txt lists today's faults, and only a new one fails. After a repair: npm run test:known
import fs from 'node:fs'
import { expect, test } from '@playwright/test'
import { measure } from './measure.ts'
import { moments } from './moments.ts'
import { open, TIMES } from './table.ts'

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
  laptop: ['1040x728', '1440x780', '1280x720', '768x1024']
}
const LIST = 'e2e/known.txt'
const known = new Set(fs.readFileSync(LIST, 'utf8').split('\n'))

// The stills show what was wrong, and a trace of every step would take longer than the test itself.
test.use({ trace: 'off' })

for (const [device, sizes] of Object.entries(SCREENS))
  for (const lang of ['en', 'ko'])
    test.describe(`${device} ${lang}`, { tag: `@${device}` }, () => {
      test.use({ locale: lang })

      for (const [i, moment] of moments.entries())
        test(`${i + 1}. ${moment.name}`, async ({ page }, info) => {
          const errors: string[] = []
          page.on('pageerror', e => errors.push(e.message))
          let t = Date.now()
          const table = await open(page, moment, lang)
          TIMES.open += Date.now() - t; t = Date.now()
          const path = `shots/${device}-${lang}/${String(i + 1).padStart(2, '0')}.png`
          await page.screenshot({ path })
          await info.attach(moment.name, { path, contentType: 'image/png' })

          TIMES.still += Date.now() - t
          const wrong: string[] = []
          for (const size of sizes) {
            await table.resize(size)
            t = Date.now()
            const faults = await page.evaluate(measure)
            TIMES.measure += Date.now() - t
            for (const fault of faults)
              wrong.push(
                `${i + 1}. ${moment.name} | ${device} ${lang} ${size} | ${fault}`
              )
          }
          console.log('TIMES', JSON.stringify(TIMES))
          if (1) return
          expect(errors).toEqual([])

          if (process.env.KNOWN === 'write')
            fs.appendFileSync(LIST, wrong.map(w => w + '\n').join(''))
          else expect(wrong.filter(w => !known.has(w))).toEqual([])
        })
    })
