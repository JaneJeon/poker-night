// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import * as E from '../src/engine.ts'
import { capturedRoundOne } from './heap-exchange-fixture.ts'
import { legacyPage } from './exact-raise-page.ts'

test('the old capability never offers a black payment, but a later real red call works', async () => {
  const room = capturedRoundOne(false)
  const { t } = room
  const h = t.hand!
  const me = '2'
  const view = () => ({
    ...E.view(t, me, () => true),
    me,
    was: null,
    deal: false,
    skipIn: {}
  })
  const before = room.text()
  vi.useFakeTimers()
  try {
    const { sent, deliver } = await legacyPage({
      ...view(),
      pay: { n: 41, c: [1, 0, 0], back: [0, 0, 9], change: null }
    })
    const button = () =>
      document.querySelector<HTMLButtonElement>('.keys [data-do=call]')
    const act = () => sent.filter(s => s.t === 'act')
    expect(button()).toBeNull()
    expect(document.querySelector('.keys [data-do=swap]')).toBeNull()
    expect(document.querySelectorAll('.me .fore g.ghost')).toHaveLength(0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(act()).toEqual([])
    expect(room.text()).toBe(before)

    // The old writer separately changes a black for five reds. Its new table
    // can pay the 41 with five reds and nine whites back, with no quote support.
    expect(room.take(me, { t: 'swap', with: 'pot', k: 0 })).toBe(true)
    deliver(view())
    await vi.advanceTimersByTimeAsync(2000)
    expect(E.owes(t, me)).toMatchObject({ c: [0, 5, 0], back: [0, 0, 9] })
    expect(button()?.textContent).toContain('Call 41')
    button()!.click()
    expect(act()).toHaveLength(1)
    expect(act()[0].move).toEqual({ k: 'call', c: [0, 5, 0] })
    expect(room.take(me, act()[0])).toBe(true)
    expect(h.did).toMatchObject({ c: [0, 5, 0], back: [0, 0, 9] })
  } finally {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
