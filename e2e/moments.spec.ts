// A still of every moment (moments.ts), and a measurement of it on a phone and on a laptop: nothing is cut off and nothing lies on something else.
// The stills are in the report (npx playwright show-report) and in shots/.
import { expect, test, type Page } from '@playwright/test'
import { measure } from './measure.ts'
import { everyMoment, handMoments, layoutMoments } from './moments.ts'
import { about, type View } from './situations/questions.ts'
import { shown } from './situations/index.ts'
import { open } from './table.ts'
import { MAIN } from './buttons.ts'

// The stills show what was wrong, and a trace of every step would take longer than the test itself.
test.use({ trace: 'off' })

const moments = everyMoment()

// A picture of a hand action counts only if the action actually took place.
async function checkHand(page: Page, hand: string) {
  switch (hand) {
    case 'one card is picked':
      return expect(page.locator('.pub li.sel')).toHaveCount(1)
    case 'two cards are picked':
      return expect(page.locator('.pub li.sel')).toHaveCount(2)
    case 'a card is carried':
      return expect(page.locator('.fan li.drag')).toBeVisible()
    case 'a picked card is carried back':
      return expect(page.locator('.pub li.drag')).toBeVisible()
    case 'chips are carried':
      return expect(page.locator('.hold g.c').first()).toBeVisible()
    case 'chips are laid out':
      return expect(
        page.locator('.fore button[data-do=unfore]').first()
      ).toBeVisible()
    case 'chips of every colour are laid out':
      for (const colour of ['k', 'r', 'w'])
        await expect(
          page.locator(`.fore button[data-arg=${colour}]`)
        ).toBeVisible()
      return
    case 'your hidden cards are lifted':
      return expect(page.locator('.kept.pull')).toBeVisible()
    case 'your deal or betting button is held down':
      return expect(page.locator(`${MAIN}[data-pressed]`)).toBeVisible()
    case 'the menu is open':
      return expect(page.getByRole('dialog')).toBeVisible()
    default:
      throw new Error(`No browser check for ${hand}`)
  }
}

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

          const wrong = (await page.evaluate(measure)).map(
            fault => `${moment.name} | ${device} ${lang} | ${fault}`
          )
          expect(errors).toEqual([])

          if (generated) {
            const view = moment.view as View
            await expect(
              page.locator(
                view.sealed ? '.sealed' : view.me ? '.me' : '.outside'
              )
            ).toBeVisible()
            const answers = about(view)
            if (answers.you === 'folded and deal') {
              await expect(page.locator(MAIN)).toBeVisible()
              await expect(page.locator('.bar button')).toHaveCount(1)
            }
            if (!view.sealed && view.me && view.hand)
              for (const seat of view.hand.seats.filter(seat => seat.folded)) {
                const place = page.locator(
                  seat.id === view.me ? '.me' : `.rival[data-id="${seat.id}"]`
                )
                const pile = place.locator('.folded-hand')
                await expect(
                  pile.locator('.back'),
                  'fold.cards-stay-folded'
                ).toBeVisible()
                await expect(
                  pile.locator('.did'),
                  'back.still-table-tells'
                ).toHaveText(lang === 'ko' ? '다이' : 'Folded')
                await expect(
                  place.locator('.hand .card:not(.back), .hand button')
                ).toHaveCount(0)
              }
            if (moment.situationHand)
              await checkHand(page, moment.situationHand)
            await info.attach('Named combinations', {
              body: shown(answers, moment.situationHand).join('\n'),
              contentType: 'text/plain'
            })
          }
          if (moment.name === 'Your four cards were dealt to another browser') {
            await expect(page.locator('.me .fan')).toHaveCount(0)
            await expect(page.locator(MAIN)).toHaveCount(0)
          }
          if (
            moment.name ===
            'Two of your hidden cards were dealt to another browser'
          )
            await expect(page.locator('.me .touch')).toBeVisible()

          expect(wrong).toEqual([])
        })
      }
    })

// The original fit check measured these hand moments in both languages on eleven screens.
// Keep those dimensions alongside the main phone and laptop stills.
const screens = {
  phone: [
    [440, 728],
    [402, 666],
    [402, 778],
    [375, 553],
    [390, 664],
    [393, 655],
    [430, 739],
    [440, 763],
    [360, 640]
  ],
  laptop: [
    [1040, 728],
    [1440, 780]
  ]
}

for (const [device, sizes] of Object.entries(screens))
  for (const [width, height] of sizes)
    for (const lang of ['en', 'ko'])
      test.describe(`${width}x${height} ${lang}`, { tag: `@${device}` }, () => {
        test.use({ locale: lang, viewport: { width, height } })
        for (const moment of handMoments)
          test(moment.name, async ({ page }) => {
            const errors: string[] = []
            page.on('pageerror', e => errors.push(e.message))
            await open(page, moment, lang)
            await expect(page.locator('.me')).toBeVisible()
            expect(errors).toEqual([])
            expect(await page.evaluate(measure)).toEqual([])
          })
      })
