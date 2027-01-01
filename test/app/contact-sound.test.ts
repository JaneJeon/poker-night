import { afterEach, expect, it, vi } from 'vitest'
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
