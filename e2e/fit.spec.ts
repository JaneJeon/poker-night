// Measures instead of looking: every moment of a hand, on many screens, in both languages. Fails when something sticks out of the
// screen, when a word is cut off, or when a word or number lies on another word, a card or a chip.
// One screen: npx playwright test fit -g '402x666 ko'. A picture of every moment with something wrong is in the report.
import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { seat } from './table.ts'

// The report has its own pictures, one of each moment that's wrong. A recording of every page would be far too much.
test.use({ trace: 'off', screenshot: 'off' })

const PHONES = [
  '440x728',
  '402x666',
  '402x778',
  '375x553',
  '390x664',
  '393x655',
  '430x739',
  '440x763',
  '360x640'
]
const LAPTOPS = ['1040x728', '1440x780']

// Runs in the page.
const measure = () => {
  type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  const W = innerWidth
  const H = innerHeight
  const out: string[] = []
  const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]
  const seen = (e: HTMLElement) => {
    const r = e.getBoundingClientRect()
    return (
      r.width > 1 &&
      r.height > 1 &&
      +getComputedStyle(e).opacity > 0.05 &&
      !e.closest('.next0,#air,.edge,.back')
    )
  }
  const name = (e: HTMLElement) =>
    (e.innerText || e.getAttribute('aria-label') || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 26) ||
    e.getAttribute('class') ||
    e.tagName
  const text = (e: HTMLElement) => {
    const r = document.createRange()
    r.selectNodeContents(e)
    return r.getBoundingClientRect()
  }
  const things = [
    ...all('.cards li>.card:not(.back,.edge),.cards li>.back')
      .filter(e => !(e.matches('.back') && e.nextElementSibling))
      .map(e => ({ kind: 'card', e, r: e.getBoundingClientRect() })),
    ...all('.stock .stack,.bets .stack,.heap .stack')
      .filter(seen)
      .map(e => ({ kind: 'chips', e, r: e.getBoundingClientRect() }))
  ]
  const words = all(
    'h2,.cnt,.word,.cost,.say b,.say small,.sum,.round,.did,.lead,.keys button,.menu span'
  )
    .filter(seen)
    .map(e => ({
      kind: 'word',
      e,
      r: e.matches('button') ? e.getBoundingClientRect() : text(e)
    }))

  for (const { kind, e, r } of [...things, ...words]) {
    const off = Math.max(-r.left, r.right - W, -r.top, r.bottom - H)
    if (off > 1.5)
      out.push(`${kind} "${name(e)}" sticks out by ${Math.round(off)}`)
  }
  for (const e of all('.keys button')) {
    const r = text(e)
    const o = e.getBoundingClientRect()
    if (Math.max(o.left - r.left, r.right - o.right) > 1)
      out.push(`button "${name(e)}" is too small for its text`)
  }

  // A card or a chip you're meant to touch is big enough to touch, and nobody's cards are too small to read.
  const mine = all('.me .cards li>:last-child').find(
    e => e.offsetWidth && e.offsetWidth < Math.min(W * 0.17, 84)
  )
  if (mine) out.push(`your cards are only ${mine.offsetWidth} wide`)
  const theirs = all('.rival .card').find(e => e.offsetWidth < 38)
  if (theirs) out.push(`somebody's cards are only ${theirs.offsetWidth} wide`)
  if (all('.purse .stack').some(e => e.getBoundingClientRect().width < 34))
    out.push('your chips are too small to touch')

  const over = (a: Box, b: Box) =>
    Math.min(
      Math.min(a.right, b.right) - Math.max(a.left, b.left),
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    )
  words.forEach(({ e, r }, i) => {
    for (const { e: f, r: s } of words.slice(i + 1))
      if (!e.contains(f) && !f.contains(e) && over(r, s) > 2.5)
        out.push(`"${name(e)}" and "${name(f)}" lie on each other`)
    if (
      e.matches('button') ||
      (document.querySelector('.fan') && e.matches('.cnt'))
    )
      return
    const letters = {
      left: r.left,
      right: r.right,
      top: r.top + r.height * 0.18,
      bottom: r.bottom - r.height * 0.18
    }
    const under = things.find(({ r: s }) => over(letters, s) > 3)
    if (under)
      out.push(
        `"${name(e)}" lies on ${under.kind === 'card' ? 'a card' : 'chips'}`
      )
  })
  return [...new Set(out)]
}

for (const size of [...PHONES, ...LAPTOPS])
  for (const lang of ['en', 'ko']) {
    const phone = PHONES.includes(size)
    const [width, height] = size.split('x').map(Number)

    test.describe(
      `${size} ${lang}`,
      { tag: phone ? '@phone' : '@laptop' },
      () => {
        test.use({
          viewport: { width, height },
          deviceScaleFactor: 1,
          locale: lang
        })

        test('nothing is cut off and nothing lies on something else', async ({
          context
        }, info) => {
          test.setTimeout(180_000)
          for (const [i, { name, view }] of moments.entries()) {
            const page = await context.newPage()
            await seat(page, view)
            await page.goto(`/t/dev?lang=${lang}`)
            await page.waitForTimeout(700)
            const wrong = await page.evaluate(measure)
            if (wrong.length)
              await info.attach(`${i + 1}. ${name}`, {
                body: await page.screenshot(),
                contentType: 'image/png'
              })
            expect.soft(wrong, `${i + 1}. ${name}`).toEqual([])
            await page.close()
          }
        })
      }
    )
  }
