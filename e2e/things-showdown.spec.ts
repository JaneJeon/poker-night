import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { button } from './solo.ts'

const people = ['me', '~0', '~1', '~2']
// In #187, Bot 2 has 8♠ 7♥ 7♦ 3♥ open and 7♣ hidden.
// The last decision is your call, with a second five still hidden.
const rows = [
  { up: [12, 3, 29, 2], down: [14, 40, 25] },
  { up: [8, 16, 32, 36], down: [48, 28, 4] },
  { up: [27, 21, 22, 5], down: [20, 43, 34] },
  { up: [47, 46, 51, 10], down: [18, 31, 38] }
]
const current = (t: E.Table) => t.hand!.seats[t.hand!.turn].id
const act = (t: E.Table, move: E.Move) => E.act(t, current(t), move)
const checkRound = (t: E.Table) => {
  while (!t.hand!.due) act(t, { k: 'check' })
}

function setNextCards(t: E.Table, round: number) {
  const h = t.hand!
  const leader = h.seats.reduce(
    (best, s, i) =>
      E.rank(s.up).score > E.rank(h.seats[best].up).score ? i : best,
    0
  )
  const order = people.map((_, i) => (leader + i) % people.length)
  const cards = order.map(i =>
    round === 3 ? rows[i].down[2] : rows[i].up[round + 1]
  )
  h.deck = [...h.deck.filter(c => !cards.includes(c)), ...cards.reverse()]
}

function beforeEnd(allIn = false) {
  const t = E.newTable()
  people.forEach((id, i) => E.sit(t, id, i ? `~${i}` : '~me'))
  E.deal(t, n => n - 1, 0, 'me')
  const h = t.hand!
  h.seats.forEach((seat, i) => {
    seat.down = [...rows[i].up.slice(0, 2), ...rows[i].down.slice(0, 2)]
    E.pick(t, seat.id, rows[i].up.slice(0, 2))
  })
  const taken = h.seats.flatMap(s => [...s.down, ...s.up])
  h.deck = Array.from({ length: 52 }, (_, i) => i).filter(
    c => !taken.includes(c)
  )
  setNextCards(t, 1)
  E.nextCard(t)
  checkRound(t)
  setNextCards(t, 2)
  E.nextCard(t)
  if (allIn) {
    act(t, { k: 'raise', to: E.options(t, current(t))!.max })
    while (!h.due) act(t, { k: 'call' })
    expect(h.faceUp).toBe(true)
    setNextCards(t, 3)
  } else {
    checkRound(t)
    setNextCards(t, 3)
    E.nextCard(t)
    expect(current(t)).toBe('~2')
    act(t, { k: 'check' })
    act(t, { k: 'check' })
    act(t, { k: 'fold' })
    act(t, { k: 'raise', to: 2 })
    act(t, { k: 'fold' })
    expect(current(t)).toBe('me')
  }
  return t
}

interface Turn {
  id: string
  type: string
  ms: number
  elapsed: number
}

interface Frame {
  ms: number
  backs: number
  turning: number
  names: string[]
  shaded: number
  marking: boolean
  won: number
  same: boolean
  foldedBacks: number
}

async function watch(page: Page, names: string[]) {
  // Run on the real animation clock, without page.clock or finishing animations.
  await page.evaluate(names => {
    const all = [
      ...document.querySelectorAll<HTMLElement>('.thing[data-id^="card"]')
    ]
    const ids = new Map(all.map(c => [c.dataset.id, c]))
    const frames: Frame[] = []
    const started = performance.now()
    const turns: Turn[] = []
    const state = { frames, turns, done: false }
    Object.assign(window, { showdownWatch: state })
    function turned(e: TransitionEvent) {
      const card = e.target as HTMLElement
      if (
        e.propertyName !== 'transform' ||
        !card.matches('.thing[data-at="hidden"] .card[data-side="face"]')
      )
        return
      turns.push({
        id: card.closest<HTMLElement>('.thing')!.dataset.id!,
        type: e.type,
        ms: performance.now() - started,
        elapsed: e.elapsedTime
      })
    }
    document.addEventListener('transitionrun', turned)
    document.addEventListener('transitionend', turned)
    function face(c: Element) {
      const card = c.querySelector('.card')!
      const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform)
      const front = card.querySelector('.face')
      return (
        matrix.m11 > 0.05 &&
        !!front &&
        getComputedStyle(front).visibility === 'visible' &&
        getComputedStyle(card.querySelector('.back')!).visibility === 'hidden'
      )
    }
    requestAnimationFrame(function frame(now) {
      const faces = all.filter(c => ['open', 'hidden'].includes(c.dataset.at!))
      const labels = [...document.querySelectorAll('.label')]
        .map(l => l.textContent)
        .filter(l => names.includes(l))
      const backs = faces.filter(c => !face(c))
      const won = document.querySelectorAll('.thing[data-at="won"]').length
      frames.push({
        ms: now - started,
        backs: backs.length,
        turning: backs.filter(
          c => c.querySelector('.card')!.getAttribute('data-side') === 'face'
        ).length,
        names: labels,
        shaded: faces.filter(c => c.dataset.shaded === 'true').length,
        marking:
          labels.length > 0 &&
          faces.some(c =>
            c
              .getAnimations({ subtree: true })
              .some(a => a.playState !== 'finished' && a.playState !== 'idle')
          ),
        won,
        same:
          all.every(c => c.isConnected && ids.get(c.dataset.id) === c) &&
          document.querySelectorAll('.thing[data-id^="card"]').length ===
            all.length,
        foldedBacks: all.filter(c => c.dataset.at === 'folded' && !face(c))
          .length
      })
      if (won) {
        state.done = true
        document.removeEventListener('transitionrun', turned)
        document.removeEventListener('transitionend', turned)
      } else requestAnimationFrame(frame)
    })
  }, names)
}

declare global {
  interface Window {
    showdownWatch: { frames: Frame[]; turns: Turn[]; done: boolean }
  }
}

async function observations(page: Page) {
  await page.waitForFunction(() => window.showdownWatch.done)
  return page.evaluate(() => window.showdownWatch.frames)
}

async function open(page: Page, table: E.Table) {
  await page.addInitScript(
    text => localStorage.setItem('solo', text),
    JSON.stringify({ table, wants: null })
  )
  await page.goto('/solo?lang=en')
}

const tags = ['@phone', '@laptop', '@firefox', '@finger']
const names = ['Three sevens', 'Fives and twos']
test(
  'end.hand-is-named, word.stands-by-its-thing, end.read-before-chips: faces first, then names and the pile',
  { tag: tags },
  async ({ page }, info) => {
    const t = beforeEnd()
    const expected = structuredClone(t)
    E.act(expected, 'me', { k: 'call' })
    expect(expected.hand!.over!.win).toBe('~1')
    expect(expected.hand!.over!.gain).toEqual({ '~1': 8 })
    expect(expected.hand!.over!.best['~1'].cat).toBe(3)
    expect(expected.hand!.over!.best.me.cat).toBe(2)
    await open(page, t)
    await expect(button(page, 'Call 2')).toBeEnabled()
    await watch(page, names)
    await button(page, 'Call 2').click()
    await expect(page.getByText('Three sevens', { exact: true })).toBeVisible()
    await expect(
      page.getByText('Fives and twos', { exact: true })
    ).toBeVisible()
    await expect(page.getByText('Won 8', { exact: true })).toBeVisible()
    const frames = await observations(page)
    await info.attach('showdown frames', {
      body: JSON.stringify(frames),
      contentType: 'application/json'
    })
    const turns = await page.evaluate(() => window.showdownWatch.turns)
    await info.attach('card turn events', {
      body: JSON.stringify(turns),
      contentType: 'application/json'
    })
    // A busy renderer can miss the middle of a 400ms turn. Observe the real
    // transitions independently of frame sampling, including their unique ends.
    const starts = turns.filter(t => t.type === 'transitionrun')
    const ends = turns.filter(t => t.type === 'transitionend')
    expect(starts).toHaveLength(6)
    expect(new Set(starts.map(t => t.id)).size).toBe(6)
    expect(ends.map(t => t.id).sort()).toEqual(starts.map(t => t.id).sort())
    expect(ends.every(t => t.elapsed > 0)).toBe(true)
    expect(
      frames.filter(f => f.backs > 0 && (f.names.length || f.shaded))
    ).toEqual([])
    expect(frames[0].foldedBacks).toBeGreaterThanOrEqual(8)
    expect(
      frames.every(f => f.same && f.foldedBacks === frames[0].foldedBacks)
    ).toBe(true)
    const named = frames.find(f => f.names.length === 2)!
    const pile = frames.find(f => f.won)!
    const settled = frames.find(f => f.names.length === 2 && !f.marking)!
    expect(named).toMatchObject({ backs: 0, shaded: 4, won: 0 })
    expect(settled).toMatchObject({ backs: 0, shaded: 4, won: 0 })
    expect(pile.ms - settled.ms).toBeGreaterThan(1000)
    // Take the still outside the measured sequence. A screenshot can itself
    // keep a busy browser from presenting an animation frame.
    await expect(button(page, 'Next hand')).toBeEnabled()
    await info.attach('finished hand', {
      body: await page.screenshot(),
      contentType: 'image/png'
    })
  }
)

test(
  'end.read-before-chips: slow markings still leave time to read the settled hands',
  { tag: '@finger' },
  async ({ page }, info) => {
    await open(page, beforeEnd())
    await expect(button(page, 'Call 2')).toBeEnabled()
    // The hands need enough reading time even when a style transition lands late.
    await page.addStyleTag({
      content: `.thing[data-shaded='true'] .card > * { transition: filter 1.8s !important; }`
    })
    await watch(page, names)
    await button(page, 'Call 2').click()
    const frames = await observations(page)
    await info.attach('showdown frames', {
      body: JSON.stringify(frames),
      contentType: 'application/json'
    })
    expect(frames.some(f => f.marking)).toBe(true)
    const settled = frames.find(f => f.names.length === 2 && !f.marking)!
    const pile = frames.find(f => f.won)!
    expect(settled).toMatchObject({ backs: 0, shaded: 4, won: 0 })
    expect(pile.ms - settled.ms).toBeGreaterThan(1000)
  }
)

test(
  'end.everyone-folded: folding the last opponent never names or opens hands',
  { tag: tags },
  async ({ page }) => {
    await open(page, beforeEnd())
    await expect(button(page, 'Fold')).toBeEnabled()
    await watch(page, names)
    await button(page, 'Fold').click()
    await expect(page.getByText(/Won 4/)).toBeVisible()
    const frames = await observations(page)
    expect(
      frames.every(f => f.same && !f.names.length && !f.shaded && !f.turning)
    ).toBe(true)
    expect(frames.at(-1)!.backs).toBe(3)
  }
)

test(
  'allin.cards-open: the last dealt cards are readable before the showdown names',
  { tag: tags },
  async ({ page }) => {
    await open(page, beforeEnd(true))
    await expect(button(page, 'Deal')).toBeEnabled()
    await watch(page, names)
    await button(page, 'Deal').click()
    await expect(page.getByText('Three sevens', { exact: true })).toBeVisible({
      timeout: 10000
    })
    await expect(page.getByText(/Won 1200/)).toBeVisible({ timeout: 10000 })
    const frames = await observations(page)
    expect(
      frames.filter(f => f.backs > 0 && (f.names.length || f.shaded))
    ).toEqual([])
    expect(frames.every(f => f.same)).toBe(true)
    const settled = frames.find(f => f.names.length === 2 && !f.marking)!
    const pile = frames.find(f => f.won)!
    expect(settled).toMatchObject({ backs: 0, won: 0, shaded: 8 })
    expect(pile.ms - settled.ms).toBeGreaterThan(1000)
  }
)

async function waitForTurning(page: Page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.thing[data-at=hidden] .card')].some(
      c =>
        c.getAttribute('data-side') === 'face' &&
        c.getAnimations().some(a => a.playState === 'running')
    )
  )
}

test(
  'end.hand-is-named: cancelling a physical turn still presents the readable result',
  { tag: '@finger' },
  async ({ page }) => {
    await open(page, beforeEnd())
    await expect(button(page, 'Call 2')).toBeEnabled()
    await watch(page, names)
    await button(page, 'Call 2').click()
    await waitForTurning(page)
    // A running CSS transition is cancelled if styles stop requesting it.
    await page.addStyleTag({
      content: '.card, .card > * { transition: none !important; }'
    })
    await expect(page.getByText('Three sevens', { exact: true })).toBeVisible()
    await expect(page.getByText('Won 8', { exact: true })).toBeVisible()
    const frames = await observations(page)
    expect(
      frames.filter(f => f.backs > 0 && (f.names.length || f.shaded))
    ).toEqual([])
    expect(frames.find(f => f.names.length === 2)).toMatchObject({
      backs: 0,
      shaded: 4,
      won: 0
    })
  }
)

test(
  'back.no-replay: reloading during a turn shows the finished hands at rest',
  { tag: '@finger' },
  async ({ page }) => {
    await open(page, beforeEnd())
    await expect(button(page, 'Call 2')).toBeEnabled()
    await button(page, 'Call 2').click()
    await waitForTurning(page)
    await page.reload()
    await expect(page.getByText('Won 8', { exact: true })).toBeVisible()
    await expect(page.getByText('Three sevens', { exact: true })).toBeVisible()
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('.thing[data-at=hidden] .card')].every(
          c =>
            c.getAttribute('data-side') === 'face' &&
            getComputedStyle(c.querySelector('.back')!).visibility === 'hidden'
        )
      )
    ).toBe(true)
    await expect(button(page, 'Next hand')).toBeEnabled()
  }
)

test(
  'end.hand-is-named: a stalled turn settles without leaving the game waiting',
  { tag: '@finger' },
  async ({ page }) => {
    await open(page, beforeEnd())
    await expect(button(page, 'Call 2')).toBeEnabled()
    await watch(page, names)
    await button(page, 'Call 2').click()
    await waitForTurning(page)
    const paused = await page.evaluate(() => {
      const motions = [
        ...document.querySelectorAll('.thing[data-at=hidden] .card')
      ].flatMap(c => c.getAnimations({ subtree: true }))
      motions.forEach(motion => motion.pause())
      return motions.length
    })
    expect(paused).toBeGreaterThan(0)
    await expect(button(page, 'Next hand')).toBeEnabled({ timeout: 12000 })
    const frames = await observations(page)
    expect(
      frames.filter(f => f.backs > 0 && (f.names.length || f.shaded))
    ).toEqual([])
    expect(frames.find(f => f.names.length === 2)).toMatchObject({
      backs: 0,
      shaded: 4,
      won: 0
    })
  }
)
