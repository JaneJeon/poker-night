// Takes chips with a real finger on a phone, the ways people do it, and checks what the finger has and where it ends up.
// bun test/part.ts part.html QUICK && URL=file://$PWD/part.html node test/grip.mjs   (EXE= for a Chromium of your own, PICTURES= for a folder)
import { createRequire } from 'node:module'
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')

const browser = await chromium.launch(process.env.EXE ? { executablePath: process.env.EXE } : {})
const phone = await browser.newContext({ viewport: { width: 440, height: 728 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'en-US' })
const page = await phone.newPage()
const touch = await phone.newCDPSession(page)
page.setDefaultTimeout(3000)

const finger = {
  x: 0,
  y: 0,
  async down(x, y) {
    Object.assign(this, { x, y })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  },
  async moveTo(x, y) {
    const from = { x: this.x, y: this.y }
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 12))
    for (let i = 1; i <= steps; i++) {
      const point = { x: from.x + ((x - from.x) * i) / steps, y: from.y + ((y - from.y) * i) / steps }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
      await page.waitForTimeout(8)
    }
    Object.assign(this, { x, y })
  },
  async up() {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  },
}

const ABOVE = 54 // chips are carried this far above the fingertip
const middle = async selector => {
  const box = await page.locator(selector).first().boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
const look = () =>
  page.evaluate(() => {
    const worth = { k: 50, r: 10, w: 1 }
    const chips = selector => [...document.querySelectorAll(selector)].filter(chip => !chip.closest('.ghost, .soon'))
    const total = selector => chips(selector).reduce((sum, chip) => sum + worth[chip.dataset.c], 0)
    const stacks = Object.fromEntries([...document.querySelectorAll('.slot')].map(slot => [slot.dataset.col, slot.querySelectorAll('g.c').length]))
    const hand = document.querySelector('.hold')
    return {
      stacks,
      held: total('.hold g.c'),
      number: hand?.querySelector('.tag').textContent ?? '',
      heldBottom: hand ? Math.max(...chips('.hold g.c').map(chip => chip.getBoundingClientRect().bottom)) : 0,
      front: total('.me .fore g.c'),
      mayAct: !!document.querySelector('.bar:not(.wait) .keys [data-do=fold]'),
    }
  })
const settled = () => page.waitForFunction(() => !document.querySelector('[data-fly], .hold'))
async function touchStack(column) {
  await finger.down(...(await middle(`.slot[data-col=${column}] .stack`)))
}
async function tap(selector) {
  await finger.down(...(await middle(selector)))
  await finger.up()
}
async function gripUntil(count) {
  for (let i = 0; i < 90 && (await look()).held < count; i++) await finger.moveTo(finger.x, finger.y + 1)
}
async function carryTo(selector) {
  const [x, y] = await middle(selector)
  await finger.moveTo(x, y + ABOVE)
}

let failed = 0
async function check(name, act) {
  await page.goto(process.env.URL)
  await page.waitForFunction(() => document.querySelector('.bar:not(.wait) .keys [data-do=fold]'))
  await page.waitForTimeout(500) // a button takes no press before it has been there for a moment
  const wrong = []
  const expect = (what, got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || wrong.push(`${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(wanted)}`)
  await act(expect, await look()).catch(error => wrong.push(error.message.split('\n')[0]))
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name.replaceAll(/\W+/g, '-')}.png` })
  await finger.up().catch(() => {})
  console.log(wrong.length ? `WRONG ${name}\n      ${wrong.join('\n      ')}` : `ok    ${name}`)
  failed += wrong.length ? 1 : 0
}

for (const count of [1, 5, 10]) {
  await check(`${count} of 10 gripped and carried to the cloth`, async (expect, before) => {
    await touchStack('w0')
    await gripUntil(count)
    const gripped = await look()
    expect('held', gripped.held, count)
    expect('the number on them', gripped.number, String(count))
    expect('left in the stack', gripped.stacks.w0, before.stacks.w0 - count)
    expect('above the fingertip', gripped.heldBottom < finger.y - 10, true)
    await carryTo('.me .spot')
    expect('carried', (await look()).held, count)
    await finger.up()
    await settled()
    expect('in front of you', (await look()).front, count)
  })
}
await check('holding still for three seconds changes nothing', async expect => {
  await touchStack('w0')
  await page.waitForTimeout(1500)
  expect('held after a touch', (await look()).held, 1)
  await gripUntil(4)
  await page.waitForTimeout(3000)
  expect('held after a grip', (await look()).held, 4)
})
await check('going up after a moment of doubt keeps what was gripped', async expect => {
  await touchStack('w0')
  await gripUntil(5)
  await finger.moveTo(finger.x, finger.y - 6)
  await page.waitForTimeout(700)
  await carryTo('.me .spot')
  await finger.up()
  await settled()
  expect('in front of you', (await look()).front, 5)
})
await check('gripped and let go on the stacks, all of it is back', async (expect, before) => {
  await touchStack('w0')
  await gripUntil(7)
  await finger.up()
  await settled()
  expect('stacks', (await look()).stacks, before.stacks)
  expect('in front of you', (await look()).front, 0)
})
await check('three quick taps are three chips', async expect => {
  const place = await middle('.slot[data-col=w0] .stack')
  for (let i = 0; i < 3; i++) {
    await finger.down(...place)
    await finger.up()
  }
  await settled()
  expect('in front of you', (await look()).front, 3)
})
// Between two stacks on the cloth, where there's no chip: that's part of the same bet.
async function touchBetweenStacks() {
  const [left, right] = await page.locator('.me .fore button').evaluateAll(stacks => stacks.map(stack => stack.getBoundingClientRect().toJSON()).sort((a, b) => a.x - b.x))
  await finger.down((left.right + right.left) / 2, left.bottom - 4)
}
await check('two colours go to the pile as one bet', async (expect, before) => {
  await tap('.slot[data-col=r0] .stack')
  await tap('.slot[data-col=w0] .stack')
  await settled()
  expect('in front of you', (await look()).front, 11)
  await touchBetweenStacks()
  await carryTo('.pot .heap')
  expect('carried', (await look()).held, 11)
  await finger.up()
  await page.waitForFunction(() => !document.querySelector('.bar:not(.wait) .keys [data-do=fold]'))
  const after = await look()
  expect('in front of you', after.front, 0)
  expect('red and white left', [after.stacks.r0, after.stacks.w0], [before.stacks.r0 - 1, before.stacks.w0 - 1])
})
await check('two colours taken back are in the stacks they came from', async (expect, before) => {
  await tap('.slot[data-col=r0] .stack')
  await tap('.slot[data-col=w0] .stack')
  await settled()
  await touchBetweenStacks()
  await carryTo('.purse')
  await finger.up()
  await settled()
  expect('in front of you', (await look()).front, 0)
  expect('stacks', (await look()).stacks, before.stacks)
})
await check('a tap on the cloth takes one chip back', async expect => {
  for (let i = 0; i < 3; i++) await tap('.slot[data-col=w0] .stack')
  await settled()
  await tap('.me .fore button')
  await settled()
  expect('in front of you', (await look()).front, 2)
})
await browser.close()
process.exit(failed ? 1 : 0)
