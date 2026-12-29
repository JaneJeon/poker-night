// Chips are drawn in one place while you carry some or while they fly, on a phone.
// bun build.ts && bun test/moments.ts > moments.json && B=webkit node test/carry.mjs dist/page.html moments.json
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const playwright = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const [pageFile, momentsFile] = process.argv.slice(2)

// Somebody has raised, so it's your turn again and two whites of yours already lie there as your bet.
const { view } = JSON.parse(readFileSync(momentsFile, 'utf8')).find(moment => moment.name === 'Your turn, 4 to call')
const seat = view.hand.seats.find(seat => seat.id === view.me)
const me = view.players.find(player => player.id === view.me)
Object.assign(seat, { bet: 2, put: [0, 0, 2] })
me.has[2] -= 2
me.chips -= 2
view.hand.pot[2] += 2
view.options.call -= 2

const browser = await playwright[process.env.B ?? 'webkit'].launch(process.env.EXE ? { executablePath: process.env.EXE } : {})
const page = await browser.newPage({ viewport: { width: 440, height: 728 } })
page.setDefaultTimeout(8000)
await page.route('**/*', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(pageFile, 'utf8') }))
await page.addInitScript(view => {
  window.WebSocket = class {
    readyState = 1
    constructor() {
      setTimeout(() => this.onmessage({ data: JSON.stringify(view) }))
    }
    send() {}
    close() {}
  }
}, view)
await page.goto('http://table.test/t/x?lang=en')
await page.locator('.bar:not(.wait) .keys [data-do=fold]').waitFor()

const wrong = []
const stack = await page.locator('.slot[data-col=w0]').boundingBox()
const [x, y] = [stack.x + stack.width / 2, stack.y + stack.height / 3]

const betChips = () => page.locator('[data-side=me] g.c').evaluateAll(chips => chips.filter(chip => !chip.closest('.ghost')).length)
await page.mouse.move(x, y)
await page.mouse.down()
await page.mouse.move(x, y - 160, { steps: 6 })
if ((await betChips()) !== 2) wrong.push(`your bet of 2 shows ${await betChips()} chips while you carry others`)

// The browser may draw a frame just before a movement starts. The moment a chip takes off, every movement is put back to then.
await page.evaluate(() => {
  new MutationObserver((_, observer) => {
    const flying = [...document.querySelectorAll('[data-fly]')].map(chip => chip.dataset.fly)
    if (!flying.length) return
    observer.disconnect()
    for (const movement of document.getAnimations()) {
      movement.pause()
      movement.currentTime = -1
    }
    const atGoal = id => document.querySelector(`#app g.c[data-id="${id}"]`)
    window.shownTwice = flying.filter(id => +getComputedStyle(atGoal(id)).opacity > 0).length
  }).observe(document.getElementById('air'), { childList: true })
})
await page.mouse.up()
const twice = await (await page.waitForFunction(() => window.shownTwice !== undefined && [window.shownTwice])).evaluate(([count]) => count)
if (twice) wrong.push(`${twice} chips show at their goal and in the air`)

// The touch area of your cards reaches up over the chips in front of you. The chips lie on top, so they get the touch.
await page.evaluate(() => document.getAnimations().forEach(movement => movement.finish()))
const touched = await page.locator('.me .fore button').first().evaluate(chips => {
  const box = chips.getBoundingClientRect()
  return document.elementFromPoint(box.left + box.width / 2, box.bottom - 2)?.closest('button').className
})
if (touched !== 'one') wrong.push(`the lowest strip of the chips in front of you belongs to "${touched}"`)

console.log(wrong.length ? wrong.map(fault => `WRONG ${fault}`).join('\n') : 'every chip is drawn in one place')
await browser.close()
process.exit(wrong.length ? 1 : 0)
