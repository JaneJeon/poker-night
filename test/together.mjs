// Two people in two browsers: a room is made, its link is opened somewhere else, both sit down, a hand is played while the server is
// replaced, one folds and leaves and comes back. Then the same person comes in from another browser, and from one inside a chat app that
// keeps nothing. Needs a redis-server, or TEST_REDIS_URL.   bun build.ts && node test/together.mjs [PICTURES_DIR]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { webkit, firefox } = createRequire(
  process.env.PLAYWRIGHT ?? '/opt/npm-tools/'
)('playwright')
const PICTURES = process.argv[2]
const PORT = 3190
const HOME = `http://localhost:${PORT}`
const REDIS_PORT = 3191
const REDIS_URL =
  process.env.TEST_REDIS_URL ?? `redis://localhost:${REDIS_PORT}`
const SERVER = fileURLToPath(new URL('../dist/index.tsx', import.meta.url))
const PATIENCE = 8000
const CHAT_APP =
  'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36;KAKAOTALK 2611210'
// What a browser says when the server is away or the fonts don't load.
const HARMLESS = /Failed to load|WebSocket|ERR_|can’t establish|Cookie|fonts/

const started = Date.now()
const problems = []
const wait = ms => new Promise(done => setTimeout(done, ms))
const log = what =>
  console.log(((Date.now() - started) / 1000).toFixed(1), what)
const succeeds = promise =>
  promise.then(
    () => true,
    () => false
  )

function must(isRight, otherwise) {
  if (isRight) return
  problems.push(otherwise)
  log(`WRONG: ${otherwise}`)
}

// ---- the server

let server

async function startServer() {
  const env = {
    ...process.env,
    TABLE_KEY: 'dev',
    PORT: String(PORT),
    REDIS_URL
  }
  server = spawn('bun', [SERVER], {
    env,
    stdio: ['ignore', 'ignore', 'inherit']
  })
  for (let i = 0; i < 80; i++) {
    const response = await fetch(`${HOME}/health`).catch(() => null)
    if (response?.ok) return
    await wait(50)
  }
  throw new Error('the server never came up')
}

async function replaceServer() {
  const old = server
  const gone = new Promise(done => old.once('exit', done))
  old.kill('SIGTERM')
  await gone
  await startServer()
}

// ---- people

const [phones, laptops] = await Promise.all([webkit.launch(), firefox.launch()])
const PHONE = {
  viewport: { width: 402, height: 681 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  locale: 'ko-KR'
}
const LAPTOP = { viewport: { width: 1470, height: 800 }, locale: 'en-US' }
const newPhone = (more = {}) => phones.newContext({ ...PHONE, ...more })

async function openPage(context, who) {
  const page = await context.newPage()
  page.on('pageerror', e => problems.push(`${who}: ${e.message}`))
  page.on('console', message => {
    const isProblem =
      message.type() === 'error' && !HARMLESS.test(message.text())
    if (isProblem) problems.push(`${who}: ${message.text().slice(0, 200)}`)
  })
  return page
}

let pictures = 0
async function photograph(page, name) {
  if (!PICTURES) return
  await wait(400)
  mkdirSync(PICTURES, { recursive: true })
  const number = String(++pictures).padStart(2, '0')
  await page.screenshot({ path: `${PICTURES}/${number}-${name}.png` })
}

const press = (page, what) =>
  page.locator(what).first().click({ timeout: PATIENCE })
const count = (page, what) => page.locator(what).count()
const appears = (page, what) =>
  succeeds(page.waitForSelector(what, { timeout: PATIENCE }))
const readAll = async page =>
  (await page.locator('body').innerText()).replace(/\s+/g, ' ')
const showsWords = words =>
  document.body.innerText.replace(/\s+/g, ' ').includes(words)
const reads = (page, words, timeout = PATIENCE) =>
  succeeds(page.waitForFunction(showsWords, words, { timeout }))
const isSeated = page => appears(page, '.me .purse')
const isAtTitle = page => page.waitForURL(`${HOME}/`, { timeout: PATIENCE })

async function sitDown(page, name) {
  await page.fill('#name', name)
  await press(page, '.seat form button')
  must(await isSeated(page), `${name} can’t sit down`)
}

const pressIfThere = (page, what) =>
  succeeds(page.locator(what).first().click({ timeout: 1500 }))

async function carry(page, from, to, other) {
  const middle = async what => {
    const box = await page.locator(what).first().boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  await page.mouse.move(...(await middle(from)))
  await page.mouse.down()
  await page.mouse.move(...(await middle(to)), { steps: 12 })
  const otherSawStacks = await succeeds(other.waitForFunction(() => !document.querySelector('.rival .won') && Number(document.querySelector('.rival .own .n')?.textContent) === 600, null, { timeout: PATIENCE }))
  await wait(300) // the acknowledgement can come back while this chip is still held
  const held = await page.locator('#air .hold g.c').evaluateAll(chips => chips.map(chip => ({ k: 50, r: 10, w: 1 })[chip.dataset.c]))
  const outlined = await count(page, '.rival .stock [data-aim]')
  await photograph(page, 'winnings-held')
  await photograph(other, 'winnings-other-seat-held')
  await page.mouse.up()
  return { held, outlined, otherSawStacks }
}

async function chooseTwo(page) {
  for (let i = 0; i < 2; i++) {
    await pressIfThere(page, '.fan [data-do=mark]')
    await wait(250)
  }
}

const GO_ON = '.keys .go:enabled:not([data-do=reset])'

// Everybody presses whatever is the thing to do, or what they'd rather do when that's there, until it's how it should be.
async function playUntil(pages, isReached, rather = GO_ON) {
  const end = Date.now() + 60_000
  while (Date.now() < end) {
    if (await isReached()) return true
    for (const page of pages) {
      if (await count(page, '.bar.wait')) continue
      if (await count(page, '.choosing .fan')) await chooseTwo(page)
      const choice = (await count(page, rather)) ? rather : GO_ON
      if (!(await count(page, choice))) continue
      await wait(380)
      await pressIfThere(page, choice)
    }
    await wait(120)
  }
  return false
}

// ---- what happens

async function makeRoom(mom) {
  await mom.goto(HOME)
  await reads(mom, '방 만들기')
  await photograph(mom, 'title')
  must((await count(mom, '.ways button')) === 2, 'a new phone knows a room')
  await press(mom, '[data-do=fresh]')
  await mom.waitForSelector('#name', { timeout: PATIENCE })
  await photograph(mom, 'new-room')
  must(await reads(mom, '빈자리'), 'free places don’t say so')
  await sitDown(mom, '엄마')
  await wait(1600)
  await photograph(mom, 'alone')
  must(/\/t\/[\w-]{22}$/.test(mom.url()), 'the address is not the link')
  must(
    (await count(mom, '.keys button')) === 1,
    'alone, there’s more than one thing to do'
  )
  await press(mom, '.keys [data-do=invite]')
  must(
    await reads(mom, '링크 복사했어요', 2000),
    'the button doesn’t say it copied the link'
  )
  log('room made, link copied')
  return mom.url()
}

async function joinByLink(dad, mom, link) {
  await dad.goto(link)
  must(await reads(dad, '엄마'), 'the door doesn’t show who’s in there')
  await photograph(dad, 'before-sitting')
  await sitDown(dad, 'Dad')
  must(await reads(mom, 'Dad'), 'the other one doesn’t show')
  await wait(1500)
  await photograph(dad, 'two-of-four')
  await photograph(mom, 'two-of-four-phone')
  log('both sit')
}

async function playWhileServerIsReplaced(dad, mom) {
  const inFirstRound = async () =>
    /Round 1|Call|Check/.test(await readAll(dad)) &&
    !(await count(dad, '.choosing'))
  must(
    await playUntil([mom, dad], inFirstRound),
    'the hand never got to the first round'
  )
  await photograph(mom, 'round-1')

  let noticed = false
  const watching = setInterval(async () => {
    for (const page of [mom, dad]) {
      const words = await readAll(page).catch(() => '')
      if (/연결이 끊겼어요|자리에 없어요|Connection lost|Away/.test(words))
        noticed = true
    }
  }, 60)
  await replaceServer()
  log('server replaced')
  const isOver = async () =>
    /땄어요/.test(await readAll(mom)) || /Won/.test(await readAll(dad))
  must(await playUntil([mom, dad], isOver), 'the hand never ended')
  clearInterval(watching)
  must(!noticed, 'the change of servers was noticed')
  await photograph(mom, 'end')
  log('one hand played')
}

async function foldAndLeave(dad, mom) {
  must(
    await playUntil([mom, dad], () => count(dad, '.choosing .fan')),
    'no second hand'
  )
  await wait(2500)
  await press(dad, '[data-do=sheet]')
  await press(dad, '#box [data-do=leave]')
  must(
    await reads(dad, 'Fold and leave', 3000),
    'leaving with cards in the hand doesn’t say that it folds'
  )
  await photograph(dad, 'fold-and-leave')
  await press(dad, '#box [data-do=leave]')
  await isAtTitle(dad)
  must(
    await reads(dad, 'Back to the room with 엄마'),
    'the title doesn’t offer the way back'
  )
  await photograph(dad, 'title-again')
  must(await reads(mom, '자리에 없어요'), 'the other one doesn’t see it')
  must(await reads(mom, '땄어요'), 'the hand waits for somebody who has folded')
  await photograph(mom, 'dad-has-left')
  log('folded and left')
}

async function comeBack(dad, mom) {
  await succeeds(dad.goBack())
  await wait(600)
  must(
    !dad.url().includes('/t/'),
    'going back from the title lands in the room again'
  )
  await dad.goto(HOME)
  await press(dad, '[data-do=room]')
  must(await isSeated(dad), 'the title doesn’t lead back to the place')
  must(
    (await reads(mom, '다음 판')) || (await reads(dad, 'Next hand')),
    'nobody can go on'
  )
  must(
    !(await count(mom, '.rival .did:text("자리에 없어요")')),
    'still shown as gone'
  )
  log('back again')
}

// Somebody wins every chip. There's no next hand until they've lent some, straight from what they've just won.
async function winEverythingAndLend(mom, dad) {
  await press(mom, '[data-do=fresh]')
  must(await isSeated(mom), 'no third room')
  await dad.goto(mom.url())
  await sitDown(dad, 'Dad')
  const people = [mom, dad]
  const winnersHeap = '.me button.won .heap'
  const hasEverything = async page =>
    (await count(page, winnersHeap)) && (await count(page, '.keys [data-do=reset]'))
  const isOver = async () =>
    (await hasEverything(mom)) || (await hasEverything(dad))
  if (!(await playUntil(people, isOver, '.keys [data-do=push]')))
    throw new Error('nobody ever wins every chip')
  const [winner, loser] = (await hasEverything(mom)) ? [mom, dad] : [dad, mom]
  // The heap is drawn before the chips have arrived. A hand can only take it once they have landed.
  await winner.locator('.bar:not(.wait) [data-do=reset]').waitFor()
  await photograph(winner, 'has-everything')
  must(!(await count(loser, '.purse .slot')), 'the loser still has chips')

  const { held, outlined, otherSawStacks } = await carry(winner, winnersHeap, '.rival .own', loser)
  must(held.length === 1 && [1, 10, 50].includes(held[0]), 'exactly one chip comes along from the heap')
  must(otherSawStacks, 'the other person never sees the winner put the heap in their stacks')
  must(outlined > 0, 'the lending outline remains there while the chip is held')
  must(await appears(loser, '.purse .slot'), 'a chip pulled off the heap isn’t lent')
  must(await appears(winner, '.purse .slot'), 'the rest of the heap isn’t in the stacks')
  const readsCount = (page, selector, amount) => succeeds(page.waitForFunction(([s, n]) => Number(document.querySelector(s)?.textContent) === n, [selector, amount], { timeout: PATIENCE }))
  must(await readsCount(loser, '.purse .n', held[0]), 'the loser receives the chip that was carried')
  must(await readsCount(loser, '.rival .own .n', 600 - held[0]), 'the other person sees the rest in the winner’s stacks')
  must(!(await count(loser, '.rival .won')), 'the other person still sees the old won heap')
  await winner.reload()
  must(await readsCount(winner, '.purse .n', 600 - held[0]), 'the winner’s chips are still in their stacks after reload')
  must(!(await count(winner, '.me .won')), 'the won heap returns after reload')
  must(await appears(winner, '.keys [data-do=deal]'), 'nobody can go on after lending')
  await photograph(winner, 'has-lent')
  must(
    await playUntil(people, () => count(loser, '.choosing .fan')),
    'no hand after lending'
  )
  log('one has won everything, lent some, and they play on')
}

// The browser's own way back means "not here". It neither asks nor folds.
async function goBackDuringHand(dad, mom) {
  must(
    await playUntil([mom, dad], () => count(dad, '.choosing .fan')),
    'no third hand'
  )
  await wait(2500)
  await dad.goBack()
  await isAtTitle(dad)
  must(
    await reads(mom, '자리에 없어요'),
    'the browser’s way back isn’t seen as leaving'
  )
  await press(dad, '[data-do=room]')
  must(
    await appears(dad, '.choosing .fan'),
    'the cards are gone after coming back'
  )
  log('went back and returned to the same cards')
}

async function comeFromAnotherBrowser(mom, dad, link) {
  await mom.goto('about:blank')
  await mom.goto(link)
  must(await isSeated(mom), 'the same phone has to say again who it is')
  await mom.close()
  must(await reads(dad, 'Away'), 'gone and nobody sees it')

  const tablet = await openPage(await newPhone(), 'other browser')
  await tablet.goto(link)
  must(
    await reads(tablet, '엄마 맞으세요?'),
    'doesn’t ask first whether it’s her'
  )
  await photograph(tablet, 'other-browser')
  await press(tablet, '[data-do=other]')
  await tablet.fill('#name', '엄마')
  await press(tablet, '.seat form button')
  must(await reads(tablet, '엄마 맞으세요?'), 'the same name again doesn’t ask')
  await press(tablet, '[data-do=claim]')
  must(await isSeated(tablet), '“that’s me” doesn’t lead to the place')
  log('another browser: “yes, that’s me”')
  return tablet
}

async function lookIntoCorner(page) {
  await press(page, '[data-do=sheet]')
  await photograph(page, 'corner')
  await press(page, '#box [data-do=hands]')
  await photograph(page, 'corner-hands')
  await press(page, '#box [data-do=sheet]')
  must(!(await count(page, '#box[open]')), '“Close” doesn’t close the paper')
  await press(page, '[data-do=sheet]')
  await page.mouse.click(20, 660)
  await wait(200)
  must(
    !(await count(page, '#box[open]')),
    'a touch beside the paper doesn’t put it away'
  )
}

async function makeSecondRoom(mom, dad) {
  await mom.goBack()
  await isAtTitle(mom)
  must(await reads(dad, 'Away'), 'going back isn’t seen as leaving')
  await press(mom, '[data-do=fresh]')
  must(await isSeated(mom), 'a known name is asked for again')
  await mom.goBack()
  await isAtTitle(mom)
  must(
    await reads(mom, '만들어 둔 방'),
    'the title doesn’t know the second room'
  )
  await mom.locator('[data-do=room]', { hasText: 'Dad' }).click()
  must(await isSeated(mom), 'the first room is lost')
  log('a second room, and back to the first')
}

// It keeps nothing a page writes down, only cookies, and can neither share nor copy the new way.
async function comeFromChatApp(link) {
  const context = await newPhone({ userAgent: CHAT_APP })
  await context.addInitScript(() => {
    const refuse = () => {
      throw new Error('no')
    }
    Object.defineProperty(window, 'localStorage', { get: refuse })
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    Object.defineProperty(navigator, 'share', { value: undefined })
  })
  const page = await openPage(context, 'chat app')
  await page.goto(link)
  await page.waitForSelector('.seat button')
  if (await count(page, '[data-do=other]')) await press(page, '[data-do=other]')
  await sitDown(page, '할머니')
  await press(page, '[data-do=sheet]')
  await press(page, '#box [data-do=invite]')
  must(await reads(page, '링크 복사했어요', 3000), 'can’t copy in a chat app')
  await page.close()
  const again = await openPage(context, 'chat app again')
  await again.goto(link)
  must(await isSeated(again), 'a chat app’s browser forgets who you are')
  log('a chat app’s browser: just back')
}

async function openLinkToNowhere(page) {
  await page.goto(`${HOME}/t/nothing-of-the-kind`)
  must(await reads(page, '없어진 방이에요'), 'a link to nowhere says nothing')
  must(new URL(page.url()).pathname === '/', 'a link to nowhere stays there')
  await photograph(page, 'no-such-room')
}

const redisOptions = ['--port', String(REDIS_PORT), '--save', '']
const redis = process.env.TEST_REDIS_URL
  ? null
  : spawn('redis-server', redisOptions, { stdio: 'ignore' })
try {
  await wait(300)
  await startServer()
  const mom = await openPage(await newPhone(), 'phone')
  const dad = await openPage(await laptops.newContext(LAPTOP), 'laptop')
  const link = await makeRoom(mom)
  await joinByLink(dad, mom, link)
  await playWhileServerIsReplaced(dad, mom)
  await foldAndLeave(dad, mom)
  await comeBack(dad, mom)
  await goBackDuringHand(dad, mom)
  const tablet = await comeFromAnotherBrowser(mom, dad, link)
  await lookIntoCorner(tablet)
  await makeSecondRoom(tablet, dad)
  await comeFromChatApp(link)
  await openLinkToNowhere(tablet)
  await winEverythingAndLend(tablet, dad)
} catch (e) {
  problems.push(e.message.split('\n').slice(0, 3).join(' '))
}
console.log(
  problems.length ? [...new Set(problems)].join('\n') : 'nothing went wrong'
)
await Promise.race([Promise.all([phones.close(), laptops.close()]), wait(5000)])
server?.kill('SIGKILL')
redis?.kill()
process.exit(problems.length ? 1 : 0)
