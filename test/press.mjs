// Presses every button and every word that can be pressed, on the title screen, before you sit down and on your turn, and looks at it. A
// phone gets real touches, a laptop gets a mouse. Nobody tells it what there is: it looks for buttons, links and whatever has a data-do,
// also in what a tap brings up, like the menu. What it wants of each:
//   touched and held, it looks different within a tenth of a second
//   the finger slides off, and it looks as before and nobody was asked anything
//   tapped, if that asks somebody something: it still looks pressed when the answer has been held back for a second, a second press on it
//   is felt and asks nothing, and it comes up when the answer comes
//   when no answer comes, it comes up after a while, the page says so, and nothing is asked once more when the line comes back
// The styles for :active are taken out first, because an iPhone may not use them on a tap.
// bun test/moments.ts > moments.json && node test/press.mjs dist/page.html moments.json [440x728] [3,14] [PICTURES_DIR]
import { createRequire } from 'module'
import fs from 'fs'
import os from 'os'
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')

const [pageFile, momentsFile, size = '440x728', only = '', pictures = ''] = process.argv.slice(2)
const html = fs.readFileSync(pageFile, 'utf8').replaceAll(':active', ':not(*)')
const moments = JSON.parse(fs.readFileSync(momentsFile, 'utf8'))
const MOMENTS = ['The title screen, first time', 'A new room before you sit down', 'Your turn, 4 to call']
const wanted = only ? only.split(',').map(Number) : MOMENTS.map(name => moments.findIndex(m => m.name === name) + 1)
const [width, height] = size.split('x').map(Number)
const touch = width < 700
const HOLD = 60 // milliseconds from the touch until the picture is taken, which takes a moment itself
const TOO_LONG = 8500 // milliseconds after which nobody believes an answer is still coming
const VISIBLE = 0.01 // the share of the picture that has to change for an eye to notice
if (pictures) fs.mkdirSync(pictures, { recursive: true })

const sleep = ms => new Promise(go => setTimeout(go, ms))
const began = Date.now()
const faults = new Map()
const tapped = new Set() // the kinds of things that have been tapped: each is tapped once, however often it's there
let pressed = 0

// ---- what runs in the page

// Everybody the page can ask: the table, the server for a new room, and the browser for another page. They write down what they're asked.
// The table and the server answer when they're let, and only that it can't be done. The other page never comes.
function others({ view, keep }) {
  for (const k in keep) localStorage.setItem(k, keep[k])
  let reply = null
  window.asked = []
  window.answer = () => {
    reply?.()
    return !!reply
  }
  window.WebSocket = class {
    readyState = 1
    constructor() {
      window.hangUp = () => this.close(1006)
      setTimeout(() => this.say(view), 20)
    }
    say(message) {
      this.onmessage?.({ data: JSON.stringify(message) })
    }
    send(text) {
      const { t } = JSON.parse(text)
      if (t === 'hi') return void setTimeout(() => this.say({ hi: 1 }))
      if (t === 'hold' || t === 'look') return // that only tells the others what you're holding
      window.asked.push(t)
      reply = () => { this.say({ no: 'late' }); this.say(view) }
    }
    close(code = 1000) {
      if (this.readyState > 1) return
      this.readyState = 3
      setTimeout(() => this.onclose?.({ code }), 20)
    }
  }
  window.fetch = (url, { signal }) => {
    window.asked.push(url)
    return new Promise((done, fail) => {
      reply = () => done(Response.json({ no: 'net' }))
      signal?.addEventListener('abort', () => fail(signal.reason))
    })
  }
  navigation.addEventListener('navigate', e => {
    if (e.destination.sameDocument) return
    e.preventDefault()
    window.asked.push(e.destination.url)
    reply = null
  })
}

// Everything a finger could press right now, and where.
function look() {
  const what = 'button,[role=button],a[href],[data-do]:not(form)'
  const all = () => [...(document.querySelector('dialog[open]') ?? document).querySelectorAll(what)].filter(e => !e.closest('[aria-hidden=true]'))
  const name = e => (e.innerText || e.ariaLabel || '').replace(/\s+/g, ' ').trim().slice(0, 32)
  const key = e => (e.dataset.do ? `${e.dataset.do} ${e.dataset.arg} ${e.dataset.k}` : name(e))
  function measure(e) {
    e.scrollIntoView({ block: 'center' })
    const r = e.getBoundingClientRect()
    const at = [0.5, 0.8, 0.2, 0.95].flatMap(v => [0.5, 0.2, 0.8, 0.05, 0.95].map(u => ({ x: r.left + r.width * u, y: r.top + r.height * v })))
    const point = at.find(({ x, y }) => document.elementFromPoint(x, y)?.closest(what) === e)
    return point ? { point, box: { x: r.left, y: r.top, width: r.width, height: r.height } } : null // without a point, something lies on it
  }
  window.measure = wanted => {
    const e = all().find(e => key(e) === wanted)
    return e ? measure(e) : null
  }
  // Chips and cards are carried, and answer a finger in their own way. This isn't about them.
  const carried = e => getComputedStyle(e).cursor === 'grab' || getComputedStyle(e).touchAction === 'none'
  window.things = () => all().filter(e => !carried(e) && measure(e)).map(e => ({
    name: name(e),
    key: key(e),
    kind: `${e.closest('dialog') ? 'menu: ' : ''}${e.tagName.toLowerCase()} ${e.dataset.do ?? ''}.${[...e.classList].join('.')}`,
  }))
}

// ---- the page from outside

async function open(browser, n) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: pictures ? 2 : 1, hasTouch: touch, isMobile: touch, locale: 'en' })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Animation.enable')
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/art/')) return route.fulfill({ path: new URL(`../art/${url.pathname.endsWith('.jpg') ? 'door.jpg' : 'courts.webp'}`, import.meta.url).pathname })
    return url.host === 'table.test' ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : route.abort()
  })
  await page.addInitScript(others, moments[n - 1])
  await page.addInitScript(look)
  await page.goto(`http://table.test${moments[n - 1].path ?? '/t/x'}?lang=en`)
  await page.waitForSelector('#app section')
  await sleep(600) // a button takes no presses when it has only just appeared
  for (const field of await page.locator('input').all()) await field.fill('Kim')

  const send = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const finger = touch
    ? { over: async () => {}, down: at => send('touchStart', at), move: at => send('touchMove', at), up: () => send('touchEnd'), lose: () => send('touchCancel') }
    : { over: at => page.mouse.move(at.x, at.y), down: () => page.mouse.down(), move: at => page.mouse.move(at.x, at.y), up: () => page.mouse.up(), lose: null }
  return {
    finger,
    things: () => page.evaluate(() => window.things()),
    measure: key => page.evaluate(key => window.measure(key), key),
    asked: () => page.evaluate(() => window.asked.length),
    answer: () => page.evaluate(() => window.answer()),
    hangUp: () => page.evaluate(() => window.hangUp?.()),
    words: () => page.evaluate(() => document.querySelector('#app').innerText),
    async picture(box) {
      return (await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 }, optimizeForSpeed: true })).data
    },
    // how fast things move by themselves
    pace: playbackRate => cdp.send('Animation.setPlaybackRate', { playbackRate }),
    // until nothing moves by itself
    still: () => page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 3000 }).catch(() => {}),
    close: () => context.close(),
  }
}

// Two pictures are compared in a page of their own.
async function comparer(browser) {
  const page = await browser.newPage()
  return (a, b) => page.evaluate(async pictures => {
    const [p, q] = await Promise.all(pictures.map(async data => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')
      canvas.drawImage(image, 0, 0)
      return canvas.getImageData(0, 0, image.width, image.height).data
    }))
    let changed = 0
    for (let i = 0; i < p.length; i += 4) {
      if ([0, 1, 2].some(c => Math.abs(p[i + c] - q[i + c]) > 24)) changed++
    }
    return changed / (p.length / 4)
  }, [a, b])
}

function fault(n, thing, what) {
  const k = `${thing.kind} ${what}`
  if (!faults.has(k)) faults.set(k, { what: `“${thing.name}” (${thing.kind}) ${what}`, where: [] })
  faults.get(k).where.push(n)
}
let picture = 0
function save(n, thing, ...all) {
  if (!pictures) return
  picture++
  all.forEach((data, i) => fs.writeFileSync(`${pictures}/${String(n).padStart(2, '0')}-${picture}-${thing.key.replace(/\W+/g, '_')}-${i}.png`, Buffer.from(data, 'base64')))
}

// ---- pressing

// Everything in one moment is touched, held and let go again somewhere else, one after the other.
async function hold({ browser, differ, n, path, among }) {
  const page = await arrive(browser, n, path)
  const things = await page.things()
  for (const thing of things) {
    if (among && !among.has(thing.kind)) continue
    const { point, box } = await page.measure(thing.key)
    pressed++
    await page.finger.over(point)
    await page.still()
    const before = await page.picture(box)
    await page.finger.down(point)
    await sleep(HOLD)
    const down = await page.picture(box)
    save(n, thing, before, down)
    if (await differ(before, down) < VISIBLE) fault(n, thing, 'looks the same while a finger is on it')
    const y = box.y + box.height + 30 < height ? box.y + box.height + 30 : box.y - 30
    await page.finger.move({ x: point.x, y: (point.y + y) / 2 })
    await page.finger.move({ x: point.x, y })
    await sleep(HOLD)
    const now = await page.measure(thing.key) // the finger may have scrolled it
    if (await differ(before, await page.picture(now.box)) >= VISIBLE) fault(n, thing, 'doesn’t come up when the finger slides off it')
    await page.finger.up()
    await sleep(40)
    if (await page.asked()) fault(n, thing, 'does something although the finger slid off it')
  }
  await page.close()
  return { things }
}

async function arrive(browser, n, path) {
  const page = await open(browser, n)
  for (const key of path) {
    await tap(page, await page.measure(key))
    await page.still()
  }
  return page
}
async function tap(page, { point }) {
  await page.finger.over(point)
  await page.finger.down(point)
  await sleep(40)
  await page.finger.up()
}

// One thing is tapped. Gives back what could be pressed after it.
async function press({ browser, differ, n, path, thing }) {
  const page = await arrive(browser, n, path)
  const { point, box } = await page.measure(thing.key)
  await page.finger.over(point)
  await page.still()
  const before = await page.picture(box)
  await tap(page, { point })
  await sleep(150)
  const asked = await page.asked()
  if (asked) await wait({ page, differ, n, thing, point, box, before, asked })
  else await page.still()
  const things = asked ? [] : await page.things()
  await page.close()
  return { things, asked }
}

// Somebody has been asked something. The answer is held back for a second, and then it comes.
async function wait({ page, differ, n, thing, point, box, before, asked }) {
  await sleep(850)
  if (!await page.measure(thing.key)) return // it's gone, or something else stands there now: that's what it did
  const waiting = await page.picture(box)
  if (await differ(before, waiting) < VISIBLE) fault(n, thing, 'looks as if nobody had pressed it while the answer is on its way')
  await page.pace(0.2) // the answer to this one is soon over, and a picture can be late
  await page.finger.down(point)
  await sleep(HOLD)
  const again = await page.picture(box)
  await page.pace(1)
  save(n, thing, before, waiting, again)
  if (await differ(waiting, again) < VISIBLE) fault(n, thing, 'doesn’t show that a second press was felt')
  await page.finger.up()
  await sleep(400)
  if (await page.asked() > asked) fault(n, thing, 'asks a second time')
  if (!await page.answer()) return
  await sleep(200)
  await page.still()
  if (await page.measure(thing.key) && await differ(waiting, await page.picture(box)) < VISIBLE) fault(n, thing, 'stays down when the answer has come')
}

// Somebody has been asked something and never answers.
async function silence({ browser, differ, n, path, thing }) {
  const page = await arrive(browser, n, path)
  const { point, box } = await page.measure(thing.key)
  const words = await page.words()
  await tap(page, { point })
  await sleep(1000)
  const waiting = await page.picture(box)
  await sleep(TOO_LONG)
  if (await page.measure(thing.key) && await differ(waiting, await page.picture(box)) < VISIBLE) fault(n, thing, 'stays down although no answer comes')
  if (await page.words() === words) fault(n, thing, 'doesn’t say that no answer comes')
  const asked = await page.asked()
  await page.hangUp()
  await sleep(1000)
  if (await page.asked() > asked) fault(n, thing, 'is asked once more by itself')
  await page.close()
  return {}
}

const browser = await chromium.launch(process.env.EXE ? { executablePath: process.env.EXE } : {})
const differ = await comparer(browser)

let free = os.cpus().length * 3 // so many pages at a time: most of the time they only wait
const queue = []
async function whenFree(job) {
  if (!free) await new Promise(go => queue.push(go))
  else free--
  try {
    return await job.do({ browser, differ, ...job })
  } catch (e) {
    fault(job.n, job.thing ?? { name: 'everything', kind: ['moment', ...job.path].join(' > ') }, `can’t be tried: ${e.message.split('\n')[0]}`)
    return {}
  } finally {
    if (queue.length) queue.shift()()
    else free++
  }
}

// One thing leads to the next: what's there in a moment is tapped, and what a tap brings up is held and tapped as well.
async function run(job) {
  const { things = [], asked } = await whenFree(job)
  const next = things.filter(t => !tapped.has(t.kind) && tapped.add(t.kind))
  const path = job.thing ? [...job.path, job.thing.key] : job.path
  const jobs = next.map(thing => ({ do: press, n: job.n, path, thing }))
  if (asked) jobs.push({ ...job, do: silence })
  if (job.thing && next.length) jobs.push({ do: hold, n: job.n, path, among: new Set(next.map(t => t.kind)) })
  await Promise.all(jobs.map(run))
}
await Promise.all(wanted.map(n => run({ do: hold, n, path: [] })))
await browser.close()

for (const { what, where } of faults.values()) console.log(`${what}   in ${[...new Set(where)].slice(0, 8).join(', ')}${where.length > 8 ? ' …' : ''}`)
console.log(`${size}: ${pressed} things held, ${tapped.size} kinds of things tapped, ${faults.size} faults, ${Math.round((Date.now() - began) / 1000)} seconds`)
process.exit(faults.size || !pressed ? 1 : 0)
