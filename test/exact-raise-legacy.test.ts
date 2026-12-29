// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { exactRaiseFixture } from './exact-raise-fixture.ts'
import { legacyPage } from './exact-raise-page.ts'

test('the actual legacy buttons keep an impossible raise editable between two legal prices', async () => {
  const { table, me, room } = exactRaiseFixture()
  const view = {
    ...room.view(me),
    me,
    exchangeSeq: 0,
    was: null,
    deal: false,
    skipIn: {}
  }
  vi.useFakeTimers()
  try {
    const { sent } = await legacyPage(view)
    const click = async (selector: string, n = 1) => {
      for (let i = 0; i < n; i++) {
        const button = document.querySelector<HTMLButtonElement>(selector)
        expect(button, selector).toBeTruthy()
        button!.click()
        await vi.advanceTimersByTimeAsync(5)
      }
    }
    const raises = () => document.querySelector('[data-do=raise]')?.textContent
    const hold = () => sent.filter(s => s.t === 'hold').at(-1)
    const act = () => sent.filter(s => s.t === 'act')
    const before = room.text()
    await click('.slot[data-col=r0]', 10)
    await click('.slot[data-col=r1]', 8)
    await click('.slot[data-col=w0]', 6)
    expect(hold()).toMatchObject({ x: [0, 18, 6] })
    expect(raises()).toContain('186')
    await click('.slot[data-col=w0]', 2)
    expect(hold()).toMatchObject({ x: [0, 18, 8] })
    expect(raises()).toBeUndefined()
    expect(document.querySelector('.why')?.textContent).toBe(
      'We can’t make change for every call at 188'
    )
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(act()).toEqual([])
    expect(room.text()).toBe(before)

    // The player can retract two whites, leaving the exact 186 choice.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    expect(hold()).toMatchObject({ x: [0, 18, 6] })
    expect(raises()).toContain('186')

    // A larger price, with a different mix, can work at the same table.
    await click('.slot[data-col=r1]')
    await click('.slot[data-col=w0]', 4)
    expect(hold()).toMatchObject({ x: [0, 19, 10] })
    expect(raises()).toContain('200')
    await click('[data-do=raise]')
    expect(act()).toHaveLength(1)
    expect(act()[0]).toMatchObject({
      move: {
        k: 'raise',
        to: 200,
        c: [0, 19, 10],
        source: { take: { r0: 10, r1: 9, w0: 10 }, generation: 0 }
      }
    })
    expect(room.take(me, act()[0])).toBe(true)
    expect(table.hand!.high).toBe(200)
    // No acknowledgement has come back to the page yet.
    await vi.advanceTimersByTimeAsync(50)
    document.querySelector<HTMLButtonElement>('[data-do=raise]')?.click()
    expect(act()).toHaveLength(1)
  } finally {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
