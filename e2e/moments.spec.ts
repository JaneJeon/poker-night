// A still of every moment in moments.ts, without playing: the quickest way to see whether the table says what it should.
// npx playwright test moments, then look in the report (npx playwright show-report), or in shots/ for the pictures themselves.
import fs from 'node:fs'
import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { seat } from './table.ts'

test.use({ trace: 'off', screenshot: 'off' })

test.beforeAll(() => {
  fs.mkdirSync('shots', { recursive: true })
  fs.writeFileSync(
    'shots/moments.json',
    JSON.stringify(moments.map(({ name, ask }) => ({ name, ask })))
  ) // the names, for sheet.py
})

for (const lang of ['en', 'ko'])
  test.describe(lang, { tag: ['@phone', '@laptop'] }, () => {
    test.use({ locale: lang })

    for (const [i, { name, view }] of moments.entries())
      test(`${i + 1}. ${name}`, async ({ page }, info) => {
        const wrong: string[] = []
        page.on('pageerror', e => wrong.push(e.message))
        page.on('console', m => m.type() === 'error' && wrong.push(m.text()))
        await seat(page, view)
        await page.goto(`/t/dev?lang=${lang}`)
        await page.waitForTimeout(1150)
        const path = `shots/${info.project.name}-${lang}/${String(i + 1).padStart(2, '0')}.png`
        await page.screenshot({ path })
        await info.attach(name, { path, contentType: 'image/png' })
        expect(wrong).toEqual([])
      })
  })
