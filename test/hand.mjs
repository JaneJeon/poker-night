// What somebody's hand is doing right now, which the server never hears of: cards picked but not shown, chips taken up or laid out.
// A step is [what, selector, which], and `which` counts from the left.
const MOVES = {
  async tap(page, target) {
    await target.click()
  },
  async carry(page, target) {
    const box = await target.boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 4
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 20, y - 60, { steps: 5 })
  },
  async press(page, target) {
    await target.hover()
    await page.mouse.down()
  },
  async lift(page, target) {
    const box = await target.boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height - 8
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 60, { steps: 5 })
  },
}

export async function act(page, steps = []) {
  for (const [what, selector, which = 0] of steps) {
    await MOVES[what](page, page.locator(selector).nth(which))
    await page.waitForTimeout(400)
  }
}

// Picks every two of the four cards and says which of the others didn't stay exactly where they were.
export async function pickEveryTwo(page) {
  const places = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fan [data-do=mark]')].map(card => {
    const box = card.getBoundingClientRect()
    return [card.dataset.arg, { left: box.left, top: box.top, right: box.right }]
  })))
  const rest = () => page.waitForFunction(() => document.getAnimations().every(moving => moving.playState !== 'running'))
  await rest()
  const start = await places()
  const cards = Object.keys(start)
  const width = page.viewportSize().width
  const faults = new Set()
  const look = async touched => {
    for (const [card, now] of Object.entries(await places())) {
      if (card === touched) continue
      const moved = Math.hypot(now.left - start[card].left, now.top - start[card].top)
      if (moved > 0.5) faults.add(`a card you didn't pick moves by ${Math.round(moved)}`)
      if (now.right > width || now.left < 0) faults.add(`a card you didn't pick leaves the screen by ${Math.round(Math.max(now.right - width, -now.left))}`)
    }
  }
  const pick = async card => {
    // The next card may lie over most of it, but never over its near corner.
    await page.locator(`.me [data-do=mark][data-arg="${card}"]`).click({ position: { x: 14, y: 30 } })
    // A mouse that stays lifts the card it's on.
    await page.mouse.move(0, 0)
  }
  // Picking both and putting them back in the same order leaves each of them out alone once.
  for (const [i, first] of cards.entries()) for (const second of cards.slice(i + 1)) {
    for (const card of [first, second, first, second]) {
      await pick(card)
      await look(card)
      await rest()
      await look()
    }
  }
  return [...faults]
}
