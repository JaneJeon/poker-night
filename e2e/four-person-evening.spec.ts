import { chromium, expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'
import {
  watch,
  fact,
  w,
  button,
  sit,
  privacy,
  stills,
  choose,
  press,
  stage,
  newPeek,
  peerPeek,
  redPositions,
  holdOffTurn,
  heldBy,
  losePeekRelease,
  describePeople,
  type Seat
} from './four-person.ts'

test('four independent seats in an ordinary mixed evening @phone', async ({
  page,
  browser
}, info) => {
  test.setTimeout(180_000)
  const chrome = await chromium.launch()
  const contexts = await Promise.all([
    browser.newContext({
      viewport: { width: 1470, height: 800 },
      locale: 'en-US'
    }),
    chrome.newContext({
      viewport: { width: 1470, height: 800 },
      locale: 'ko-KR'
    }),
    browser.newContext({
      viewport: { width: 402, height: 681 },
      locale: 'ko-KR',
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2
    })
  ])
  const build = (
    page: Page,
    title: string,
    name: string,
    newClient: boolean,
    lang: Seat['lang']
  ): Seat => ({
    page,
    title,
    name,
    newClient,
    lang,
    seen: null,
    glimpses: [],
    sent: []
  })
  const seats = [
    build(page, 'modern-phone-en', 'Alexandria Lee', true, 'en'),
    build(
      await contexts[0].newPage(),
      'legacy-laptop-en',
      'Patricia North',
      false,
      'en'
    ),
    build(
      await contexts[1].newPage(),
      'modern-laptop-ko',
      '오래앉아있는손님',
      true,
      'ko'
    ),
    build(
      await contexts[2].newPage(),
      'legacy-phone-ko',
      '겨울밤테스트손님',
      false,
      'ko'
    )
  ]
  const missingRelease = await losePeekRelease(seats[1])
  for (const s of seats) watch(s)
  const host = seats[0]
  const waitAll = async (fn: (s: Seat) => boolean) =>
    expect
      .poll(() => seats.every(s => s.seen && fn(s)), { timeout: 15000 })
      .toBe(true)
  const actor = () => seats.find(s => s.seen?.me === host.seen?.hand?.turn)!
  const advance = async (s: Seat, name: string, kind: string) => {
    const n = host.seen!.hand!.n
    await press(s, name, kind)
    await waitAll(p => p.seen!.hand!.n > n)
  }
  try {
    await host.page.goto('/new?lang=en')
    await host.page.screenshot({ path: info.outputPath('00-title.png') })
    await pressNewRoom(host.page, button(host, w(host).make))
    await host.page.waitForURL(/\/new\/t\//)
    await sit(host)
    const path = new URL(host.page.url()).pathname.replace('/new/', '/')
    for (const s of seats.slice(1)) {
      await s.page.goto(`${s.newClient ? '/new' : ''}${path}?lang=${s.lang}`)
      await s.page.screenshot({
        path: info.outputPath(`01-door-${s.title}.png`)
      })
      await sit(s)
    }
    await waitAll(
      s => s.seen!.players.length === 4 && s.seen!.players.every(p => p.on)
    )
    describePeople(seats)
    await stills(seats, info, '02-all-sitting')
    await press(host, w(host).deal, 'deal')
    await waitAll(s => s.seen!.hand?.street === 0)
    privacy(seats, 4)
    fact('four private cards each, every other down is null', true)
    await expect(
      host.page.getByText(w(host).choose, { exact: true })
    ).toBeVisible()
    await stills(seats, info, '03-four-cards')
    await choose(host)
    await waitAll(
      s => s.seen!.hand!.seats.find(p => p.id === host.seen!.me)!.ready
    )
    await stills(seats, info, '04-one-shown')
    for (const s of seats.slice(1)) await choose(s)
    await waitAll(s => s.seen!.hand!.due)
    privacy(seats, 2)
    await stills(seats, info, '05-all-shown')

    await newPeek(host)
    await host.page.waitForTimeout(300)
    fact(
      'modern tap peek seen by each other seat',
      await Promise.all(
        seats
          .slice(1)
          .map(async s => ({ seat: s.title, lifted: await peerPeek(s, host) }))
      )
    )
    for (const s of seats.slice(1))
      await expect.poll(() => peerPeek(s, host)).toBe(2)
    await stills(seats, info, '06-modern-peek')
    await newPeek(host)
    const old = seats[1]
    await old.page.locator('.me .touch').click()
    await old.page.waitForTimeout(300)
    fact(
      'legacy tap peek at 0.3 seconds',
      await Promise.all(
        seats
          .filter(s => s !== old)
          .map(async s => ({ seat: s.title, lifted: await peerPeek(s, old) }))
      )
    )
    await old.page.waitForTimeout(1700)
    fact(
      'legacy peek still up locally at 2 seconds',
      await old.page.locator('.me .sec li.up').count()
    )
    fact(
      'legacy peek after 2 seconds as seen by others',
      await Promise.all(
        seats
          .filter(s => s !== old)
          .map(async s => ({ seat: s.title, lifted: await peerPeek(s, old) }))
      )
    )
    for (const s of seats.filter(s => s !== old))
      await expect.poll(() => peerPeek(s, old)).toBe(2)
    await stills(seats, info, '07-legacy-peek-held')
    missingRelease.start()
    await old.page.locator('.me .touch').click()
    await expect.poll(missingRelease.count).toBe(1)
    await expect(old.page.locator('.me .sec li.up')).toHaveCount(0)
    for (const s of seats.filter(s => s !== old))
      await expect.poll(() => peerPeek(s, old)).toBe(0)
    missingRelease.stop()
    fact(
      'all three receivers flattened the legacy peek when its release message was lost',
      true
    )

    await press(host, w(host).deal, 'deal')
    await waitAll(s => s.seen!.hand!.street === 1)
    const turn = actor()
    const waitingModern = seats.find(s => s.newClient && s !== turn)!
    const waitingLegacy = seats.find(s => !s.newClient && s !== turn)!
    const observers = seats.filter(
      s => s !== waitingModern && s !== waitingLegacy
    )
    const modernObserver = seats.find(s => s.newClient && s !== waitingModern)!
    const before = await redPositions(modernObserver)
    const releaseModern = await holdOffTurn(waitingModern)
    await waitingModern.page.waitForTimeout(300)
    const moved = await redPositions(modernObserver)
    fact('modern off-turn hold received and seen', {
      physicalRedLift: moved.filter(c =>
        before.some(b => b.id === c.id && b.y - c.y > 3)
      ).length,
      others: await Promise.all(
        seats
          .filter(s => s !== waitingModern)
          .map(async s => ({
            seat: s.title,
            lifted: await heldBy(s, waitingModern)
          }))
      )
    })
    for (const s of seats.filter(s => s !== waitingModern))
      await expect.poll(() => heldBy(s, waitingModern)).toBe(1)
    expect(
      moved.filter(c => before.some(b => b.id === c.id && b.y - c.y > 3))
    ).toHaveLength(1)
    const heldOwnerBefore = await redPositions(waitingModern)
    const releaseOld = await holdOffTurn(waitingLegacy)
    await waitingLegacy.page.waitForTimeout(350)
    const both = await redPositions(modernObserver)
    fact('two people off turn holding one red at once', {
      physicalRedLiftInModernObserver: both.filter(c =>
        before.some(b => b.id === c.id && b.y - c.y > 3)
      ).length,
      others: await Promise.all(
        observers.map(async s => ({
          seat: s.title,
          modern: await heldBy(s, waitingModern),
          old: await heldBy(s, waitingLegacy)
        }))
      )
    })
    for (const s of observers) {
      await expect.poll(() => heldBy(s, waitingModern)).toBe(1)
      await expect.poll(() => heldBy(s, waitingLegacy)).toBe(1)
    }
    fact('each holder sees the other while their own hands are occupied', {
      legacyOwner: await heldBy(waitingLegacy, waitingModern),
      modernOwner: await heldBy(waitingModern, waitingLegacy)
    })
    await expect.poll(() => heldBy(waitingLegacy, waitingModern)).toBe(1)
    await expect.poll(() => heldBy(waitingModern, waitingLegacy)).toBe(1)
    await expect
      .poll(
        async () =>
          (await redPositions(waitingModern)).filter(c =>
            heldOwnerBefore.some(b => b.id === c.id && b.y - c.y > 3)
          ).length
      )
      .toBe(1)
    await waitingLegacy.page.waitForTimeout(1700) // the same lifted chips are still true after an initial lease
    const afterPause = await redPositions(modernObserver)
    expect(
      afterPause.filter(c => before.some(b => b.id === c.id && b.y - c.y > 3))
    ).toHaveLength(2)
    for (const s of observers) {
      await expect.poll(() => heldBy(s, waitingModern)).toBe(1)
      await expect.poll(() => heldBy(s, waitingLegacy)).toBe(1)
    }
    await stills(seats, info, '08-two-held')
    await releaseOld()
    for (const s of observers) {
      await expect.poll(() => heldBy(s, waitingLegacy)).toBe(0)
      await expect.poll(() => heldBy(s, waitingModern)).toBe(1)
    }
    await advance(turn, w(turn).check, 'check')
    for (const s of observers)
      await expect
        .poll(() => heldBy(s, waitingModern), { timeout: 10000 })
        .toBe(1)
    fact(
      'actual held chip is renewed for the new turn while its owner keeps holding it',
      true
    )
    await releaseModern()
    for (const s of seats.filter(s => s !== waitingModern))
      await expect.poll(() => heldBy(s, waitingModern)).toBe(0)
    await waitAll(s => s.seen!.hand!.n === 1)

    // Four people finish the first round with one ordinary bet of four.
    let opened = false
    while (!host.seen!.hand!.due) {
      const s = actor()
      if (!opened && s.newClient) {
        await expect(button(s, w(s).check)).toBeVisible()
        await stage(s, 'white', 4)
        await advance(s, w(s).bet(4), 'bet')
        opened = true
        await stills(seats, info, '09-four-owed')
      } else {
        const option = s.seen!.options!
        await advance(
          s,
          option.call ? w(s).call(option.call) : w(s).check,
          option.call ? 'call' : 'check'
        )
      }
    }
    fact(
      'round one',
      host.seen!.hand!.seats.map(p => ({ bet: p.bet, paid: p.paid }))
    )
    await press(host, w(host).deal, 'deal')
    await waitAll(s => s.seen!.hand!.street === 2)
    let opener: Seat | null = null
    let raised = false
    while (!host.seen!.hand!.due) {
      const s = actor()
      if (!opener && s.newClient) {
        await expect(button(s, w(s).check)).toBeVisible()
        await stage(s, 'red', 1)
        await advance(s, w(s).bet(10), 'bet')
        opener = s
      } else if (opener && !raised && s.newClient && s !== opener) {
        await expect(button(s, w(s).call(10))).toBeVisible()
        await stage(s, 'red', 2)
        await stage(s, 'white', 2)
        await expect(button(s, w(s).raise(22))).toBeVisible()
        await stills(seats, info, '10-raise-set-out')
        await advance(s, w(s).raise(22), 'raise')
        raised = true
        await stills(seats, info, '11-raise-said')
      } else {
        const option = s.seen!.options!
        await advance(
          s,
          option.call ? w(s).call(option.call) : w(s).check,
          option.call ? 'call' : 'check'
        )
      }
    }
    expect(raised).toBe(true)
    fact(
      'round two',
      host.seen!.hand!.seats.map(p => ({ bet: p.bet, paid: p.paid }))
    )
    await press(host, w(host).deal, 'deal')
    await waitAll(s => s.seen!.hand!.street === 3)
    privacy(seats, 3)
    await stills(seats, info, '12-last-round')
    while (!host.seen!.hand!.over) {
      const s = actor()
      await advance(s, w(s).check, 'check')
    }
    await waitAll(s => !!s.seen!.hand!.over)
    const result = host.seen!.hand!.over
    fact(
      'showdown all views agree with chip conservation',
      seats.map(s => ({
        seat: s.title,
        win: s.seen!.hand!.over!.win === result.win,
        amount: Object.values(s.seen!.hand!.over!.gain),
        total: s.seen!.players.reduce((n, p) => n + p.chips, 0)
      }))
    )
    for (const s of seats) {
      expect(s.seen!.hand!.over!.gain).toEqual(result.gain)
      expect(s.seen!.players.reduce((n, p) => n + p.chips, 0)).toBe(1200)
      expect(s.seen!.hand!.seats.every(p => p.down?.length === 3)).toBe(true)
      await expect
        .poll(
          async () =>
            s.page
              .getByText(s.lang === 'en' ? /^Won \d+$/ : /\d+ 땄어요/)
              .count(),
          { timeout: 15000 }
        )
        .toBeGreaterThan(0)
    }
    await host.page.waitForTimeout(1000)
    await stills(seats, info, '13-showdown')
    await Promise.all(seats.map(s => s.page.reload()))
    await waitAll(s => s.seen!.hand?.no === 1 && s.seen!.hand.over !== null)
    const winner = seats.find(s => s.seen!.me === result.win)!
    await press(winner, w(winner).next, 'deal')
    await waitAll(s => s.seen!.hand?.no === 2 && s.seen!.hand.street === 0)
    privacy(seats, 4)
    await expect(
      host.page.getByText(w(host).choose, { exact: true })
    ).toBeVisible()
    await stills(seats, info, '14-next-hand')
    fact(
      'next hand after four reloads',
      seats.map(s => ({
        seat: s.title,
        hand: s.seen!.hand!.no,
        players: s.seen!.players.length,
        connected: s.seen!.players.every(p => p.on)
      }))
    )
  } finally {
    for (const c of contexts) await c.close()
    await chrome.close()
  }
})
