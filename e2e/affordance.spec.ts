import { expect, test, type Locator, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle, type Point } from './hand.ts'
import { kept, mine, middleOf, things } from './solo.ts'
import { hiddenTable, openRoom, wonTable } from './sound-table.ts'

function pickingTable() {
  const table = E.newTable()
  for (const id of ['me', '~0', '~1', '~2']) E.sit(table, id, id)
  E.deal(table, () => 0, Date.now(), 'me')
  return table
}

async function practice(page: Page, table: E.Table) {
  await page.addInitScript(
    saved => localStorage.setItem('react-solo', saved),
    JSON.stringify({ table, wants: null })
  )
  await page.goto('/solo?lang=en')
}

async function chosenIds(page: Page, solo: boolean) {
  return solo
    ? (await mine(page, 'spots', 'card')).map(c => c.id).sort()
    : page
        .locator('.me .pub button[data-do=mark]')
        .evaluateAll(cards =>
          cards.map(c => c.getAttribute('data-arg')!).sort()
        )
}
async function cardAt(page: Page, solo: boolean, chosen = false) {
  if (solo) {
    const [card] = await mine(page, chosen ? 'spots' : 'hand', 'card')
    return page.locator(`.thing[data-id="${card.id}"]`)
  }
  return page
    .locator(`.me ${chosen ? '.pub' : '.fan'} button[data-do=mark]`)
    .last()
}
const cursorAt = (page: Page, at: Point) =>
  page.evaluate(
    ({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor,
    at
  )
const liftOf = (card: Locator, solo: boolean) =>
  card.evaluate((el, solo) => {
    if (solo) {
      const transform = getComputedStyle(
        el.querySelector('.card-surface')!
      ).transform
      return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42
    }
    return Number.parseFloat(
      getComputedStyle(el).translate.split(' ')[1] ?? '0'
    )
  }, solo)

for (const client of ['room', 'single player'] as const) {
  test(`hover.possible-grip: ${client} only responds to a card that can go somewhere @laptop @firefox`, async ({
    page
  }) => {
    const solo = client === 'single player'
    if (solo) await practice(page, pickingTable())
    else await openRoom(page, pickingTable())
    const rights = solo
      ? page.locator('.thing[data-at=hand]')
      : page.locator('.me .fan button[data-do=mark]')
    await expect(rights.first()).toBeVisible()
    const inert = solo
      ? [
          middleOf(
            (await things(page)).find(c => c.at === 'hand' && c.top < 300)!
          ),
          middleOf((await mine(page, 'deck', 'card'))[0]),
          middleOf((await things(page)).find(c => c.at === 'heap')!)
        ]
      : await Promise.all([
          middle(page.locator('.rival .cards li').first()),
          middle(page.locator('.me .deck')),
          middle(page.locator('.pot .heap'))
        ])
    for (const point of inert) {
      await page.mouse.move(point.x, point.y)
      await expect.poll(() => cursorAt(page, point)).not.toBe('grab')
    }
    const card = await cardAt(page, solo)
    const at = await middle(card)
    await page.mouse.move(at.x, at.y)
    await expect.poll(() => cursorAt(page, at)).toBe('grab')
    await expect.poll(() => liftOf(card, solo)).toBeCloseTo(-4, 0)
    // The same card follows the hand and can come back without choosing it.
    const identity = await card.elementHandle()
    await page.mouse.down()
    await page.mouse.move(page.viewportSize()!.width / 2, 220, { steps: 8 })
    await page.mouse.up()
    await expect.poll(() => chosenIds(page, solo)).toEqual([])
    await expect.poll(() => identity.evaluate(e => e.isConnected)).toBe(true)
    // A returned card is already in the hand in the game, but its moving
    // rectangle has not necessarily reached home. A mouse must enter the
    // resting card, rather than wait at a place the moving card will cover.
    await expect
      .poll(() =>
        card.evaluate(el =>
          (el.closest('li') ?? el)
            .getAnimations({ subtree: true })
            .some(a => a.playState === 'running')
        )
      )
      .toBe(false)
    // Re-enter from bare cloth, even if the browser still has a hover from
    // the captured pointer's previous drag.
    await page.mouse.move(15, 15)
    await expect.poll(() => liftOf(card, solo)).toBeCloseTo(0, 0)
    const distanceFromHome = async () => {
      const now = await middle(card)
      return Math.hypot(now.x - at.x, now.y - at.y)
    }
    await expect.poll(distanceFromHome).toBeLessThanOrEqual(0.5)
    await page.keyboard.press('1')
    await expect.poll(async () => (await chosenIds(page, solo)).length).toBe(1)
    await expect.poll(distanceFromHome).toBeLessThanOrEqual(0.5)
    await page.mouse.move(at.x, at.y)
    await expect.poll(() => liftOf(card, solo)).toBeCloseTo(-4, 0)
    // The other spot filling removes this grip even with the mouse still there.
    await page.keyboard.press('2')
    await expect.poll(async () => (await chosenIds(page, solo)).length).toBe(2)
    const picked = await chosenIds(page, solo)
    await expect.poll(() => liftOf(card, solo)).toBeCloseTo(0, 0)
    await expect.poll(() => cursorAt(page, at)).not.toBe('grab')
    const slot = await cardAt(page, solo, true)
    // The newly chosen card is already in its spot in the game, but its
    // element has a moving rectangle until the flight lands.
    await expect
      .poll(() =>
        slot.evaluate(el =>
          (el.closest('li') ?? el)
            .getAnimations({ subtree: true })
            .some(a => a.playState === 'running')
        )
      )
      .toBe(false)
    const target = await middle(slot)
    await page.mouse.down()
    await page.mouse.move(target.x, target.y, { steps: 8 })
    await page.mouse.up()
    await expect.poll(() => chosenIds(page, solo)).toEqual(picked)
    // A selected card can still be returned, freeing the next grip.
    const returned = await middle(slot)
    await expect.poll(() => cursorAt(page, returned)).toBe('grab')
    await page.mouse.click(returned.x, returned.y)
    await expect.poll(async () => (await chosenIds(page, solo)).length).toBe(1)
    await page.mouse.move(at.x, at.y)
    await expect.poll(() => cursorAt(page, at)).toBe('grab')
    await expect.poll(() => liftOf(card, solo)).toBeCloseTo(-4, 0)
    // Return the remaining choice by carrying it out of the two spots.
    const remaining = await middle(await cardAt(page, solo, true))
    await page.mouse.move(remaining.x, remaining.y)
    await page.mouse.down()
    await page.mouse.move(page.viewportSize()!.width / 2, 220, { steps: 8 })
    await page.mouse.up()
    await expect.poll(() => chosenIds(page, solo)).toEqual([])
  })

  test(`deal.by-pulling: ${client} offers the won heap and loose deck to the hand @laptop @firefox`, async ({
    page
  }) => {
    const solo = client === 'single player'
    const room = solo
      ? (await practice(page, wonTable()), null)
      : await openRoom(page, wonTable())
    const before = solo ? (await kept(page)).hand!.no : room!.t.hand!.no
    const won = solo
      ? middleOf((await mine(page, 'won'))[0])
      : await middle(page.locator('.me button.won'))
    await page.mouse.move(won.x, won.y)
    await expect.poll(() => cursorAt(page, won)).toBe('grab')
    const deck = solo
      ? middleOf((await mine(page, 'deck', 'card'))[0])
      : await middle(page.locator('.me button.deck.off'))
    if (!solo) {
      const target = page.locator('.me button.deck.off')
      const hits = await target.evaluate(button => {
        const box = button.getBoundingClientRect()
        const y = box.top + box.height / 2
        const owns = (x: number) =>
          document.elementFromPoint(x, y)?.closest('button.deck') === button
        // A finger can miss the loose card slightly. The empty cloth
        // farther to either side must never deal a hand.
        return [box.left - 24, box.left - 4, box.right + 4, box.right + 24].map(
          owns
        )
      })
      expect(hits).toEqual([false, true, true, false])
    }
    await page.mouse.move(deck.x, deck.y)
    await expect.poll(() => cursorAt(page, deck)).toBe('grab')
    await page.mouse.down()
    await page.mouse.move(deck.x - 10, deck.y - 120, { steps: 8 })
    await page.mouse.up()
    await expect
      .poll(async () => (solo ? (await kept(page)).hand!.no : room!.t.hand!.no))
      .toBe(before + 1)
  })

  test(`pick.third-card-stays: ${client} keeps two choices when a third card is touched @phone @finger`, async ({
    page
  }, info) => {
    const solo = client === 'single player'
    if (solo) await practice(page, pickingTable())
    else await openRoom(page, pickingTable())
    const rights = solo
      ? page.locator('.thing[data-at=hand]')
      : page.locator('.me .fan button[data-do=mark]')
    await expect(rights.first()).toBeVisible()
    for (const n of [1, 2]) {
      const card = await cardAt(page, solo)
      const at = await middle(card)
      await page.touchscreen.tap(at.x, at.y)
      await expect
        .poll(async () => (await chosenIds(page, solo)).length)
        .toBe(n)
    }
    const picked = await chosenIds(page, solo)
    const at = await middle(await cardAt(page, solo))
    await page.touchscreen.tap(at.x, at.y)
    await expect.poll(() => chosenIds(page, solo)).toEqual(picked)
    if (info.project.name === 'finger') {
      const pointer = await hand(page, true)
      await pointer.down(at)
      await pointer.move(await middle(await cardAt(page, solo, true)))
      await pointer.up()
      await expect.poll(() => chosenIds(page, solo)).toEqual(picked)
    }
  })

  test(`peek.choices-stay: ${client} leaves wager buttons in place during a peek @laptop @phone @finger`, async ({
    page
  }, info) => {
    const solo = client === 'single player'
    const room = solo
      ? (await practice(page, hiddenTable()), null)
      : await openRoom(page, hiddenTable())
    const buttons = page.locator(solo ? '.buttons button' : '.bar button')
    await expect(buttons.first()).toBeEnabled()
    const states = () =>
      buttons.evaluateAll(all =>
        all.map(b => {
          const r = b.getBoundingClientRect()
          return {
            words: b.textContent,
            opacity: getComputedStyle(b).opacity,
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height
          }
        })
      )
    await expect
      .poll(async () => (await states()).every(b => b.opacity === '1'))
      .toBe(true)
    const before = await states()
    const moment = solo ? (await kept(page)).hand!.n : room!.t.hand!.n
    const at = solo
      ? middleOf((await mine(page, 'hidden', 'card'))[0])
      : await middle(page.locator('.me button.touch'))
    const realTouch = info.project.name === 'finger'
    if (info.project.name === 'laptop') {
      await page.mouse.move(at.x, at.y)
      await expect.poll(() => cursorAt(page, at)).toBe('grab')
      const edge = solo
        ? page.locator('.card-surface[data-private-peek=true]').first()
        : page.locator('.me .sec li').first()
      const amount = () =>
        edge.evaluate(
          (e, solo) =>
            Number(
              getComputedStyle(e).getPropertyValue(
                solo ? '--hover-peel' : '--p'
              )
            ),
          solo
        )
      await expect.poll(amount).toBeCloseTo(0.09, 2)
    }
    const pointer = await hand(page, realTouch)
    await pointer.down(at)
    await page.waitForTimeout(450)
    await expect.poll(states).toEqual(before)
    await expect(buttons.first()).toBeDisabled()
    await pointer.move({ x: at.x, y: at.y - 25 })
    await page.waitForTimeout(450)
    await expect.poll(states).toEqual(before)
    await page.keyboard.press('f')
    await page.keyboard.press('Space')
    if (realTouch) {
      const wager = await middle(buttons.last())
      await page.mouse.click(wager.x, wager.y)
    }
    expect(solo ? (await kept(page)).hand!.n : room!.t.hand!.n).toBe(moment)
    await pointer.up()
    await expect(buttons.first()).toBeEnabled()
    await expect.poll(states).toEqual(before)
    // A tap leaves the edges up, but the hand is free to say the same choices again.
    if (info.project.name === 'laptop') await page.mouse.click(at.x, at.y)
    else await page.touchscreen.tap(at.x, at.y)
    await expect(buttons.first()).toBeEnabled()
    await expect.poll(states).toEqual(before)
    expect(solo ? (await kept(page)).hand!.n : room!.t.hand!.n).toBe(moment)
  })
}
