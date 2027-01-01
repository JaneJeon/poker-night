import { afterEach, expect, it, vi } from 'vitest'
import { gestureWake } from '../../src/app/sound/speaker.ts'
import { soundAtContact } from '../../src/app/sound/contact.ts'

function frames() {
  const waiting = new Map<number, FrameRequestCallback>()
  let next = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    waiting.set(++next, callback)
    return next
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => waiting.delete(id))
  return (now: number) => {
    const callbacks = [...waiting.values()]
    waiting.clear()
    for (const callback of callbacks) callback(now)
  }
}

afterEach(() => vi.unstubAllGlobals())

it('sound.first-contact: a delayed first visible frame waits for the actual contact', () => {
  const frame = frames()
  const play = vi.fn()
  let ready = false
  soundAtContact(
    () => true,
    () => ready,
    play
  )
  frame(539)
  expect(play).not.toHaveBeenCalled()
  ready = true
  frame(556)
  frame(600)
  expect(play).toHaveBeenCalledOnce()
})

it('sound.first-contact: a sound arriving too late after a visible frame stays silent', () => {
  const frame = frames()
  const play = vi.fn()
  let ready = false
  soundAtContact(
    () => true,
    () => ready,
    play
  )
  frame(18)
  ready = true
  frame(450)
  expect(play).not.toHaveBeenCalled()
})

it('sound.first-contact: a superseded contact stays silent even after audio wakes', () => {
  const frame = frames()
  const play = vi.fn()
  let ready = false
  const cancel = soundAtContact(
    () => true,
    () => ready,
    play
  )
  cancel()
  ready = true
  frame(20)
  expect(play).not.toHaveBeenCalled()
  let current = true
  ready = false
  soundAtContact(
    () => current,
    () => ready,
    play
  )
  frame(40)
  current = false
  ready = true
  frame(60)
  expect(play).not.toHaveBeenCalled()
})

it('sound.first-contact: readiness between frames starts only the current contact, once', () => {
  const frame = frames()
  const play = vi.fn()
  const now = vi.spyOn(performance, 'now').mockReturnValue(1100)
  let ready = false
  const changes = new Set<() => void>()
  const wait = (check: () => void) => {
    changes.add(check)
    return () => changes.delete(check)
  }
  try {
    soundAtContact(
      () => true,
      () => ready,
      play,
      0,
      wait
    )
    frame(1000)
    ready = true
    for (const check of changes) check()
    expect(play).toHaveBeenCalledWith(0)
    expect(changes.size).toBe(0)
    frame(1658)
    expect(play).toHaveBeenCalledOnce()
  } finally {
    now.mockRestore()
  }
})

it('sound.first-contact: a late recording keeps upcoming cards on the original deal clock', () => {
  const frame = frames()
  const first = vi.fn()
  const past = vi.fn()
  const future = vi.fn()
  let ready = false
  for (const [play, delay] of [
    [first, 0],
    [past, 450],
    [future, 1600]
  ] as const) {
    soundAtContact(
      () => true,
      () => ready,
      play,
      delay
    )
  }
  frame(100)
  ready = true
  frame(700)
  expect(first).not.toHaveBeenCalled()
  expect(past).toHaveBeenCalledWith(0)
  expect(future).toHaveBeenCalledWith(1000)
  frame(1700)
  expect(future).toHaveBeenCalledOnce()
})

it('sound.first-contact: retries of one touch are distinct from the next key, tap or click', () => {
  const wake = vi.fn()
  const activate = gestureWake({
    wake,
    prepare: vi.fn(),
    play: vi.fn(),
    hush: vi.fn()
  })
  const touch = () =>
    activate(
      Object.assign(new Event('pointerdown'), {
        isPrimary: true,
        pointerType: 'touch'
      })
    )
  touch()
  expect(wake).not.toHaveBeenCalled()
  activate(new Event('pointerup'))
  activate(new Event('touchend'))
  activate(new Event('click'))
  activate(new Event('click'))
  activate(new Event('keydown'))
  activate(new Event('keydown'))
  touch()
  activate(new Event('pointerup'))
  expect(wake.mock.calls).toEqual([
    [true, false],
    [true, true],
    [true, true],
    [true, false],
    [true, false],
    [true, false],
    [true, false]
  ])
})
