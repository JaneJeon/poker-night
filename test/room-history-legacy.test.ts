// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { client } from '../src/client.ts'
import {
  refreshRooms,
  rememberRoom,
  rememberSealedRoom
} from '../src/app/room/navigation.ts'

it('title.lists-room-results: a short old title keeps a result and shares newer history with React', async () => {
  vi.useFakeTimers()
  document.body.innerHTML = readFileSync('index.html', 'utf8').match(
    /<body>(.*)<\/body>/s
  )![1]
  history.replaceState(null, '', '/?lang=en')
  vi.stubGlobal('innerWidth', 375)
  vi.stubGlobal('innerHeight', 568)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }))
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      resume() {
        return Promise.resolve()
      }
      decodeAudioData(
        _bytes: ArrayBuffer,
        _loaded: unknown,
        failed: (error: Error) => void
      ) {
        failed(Error('no audio in jsdom'))
      }
    }
  )
  let answer!: (reply: Response) => void
  vi.stubGlobal(
    'fetch',
    () =>
      new Promise<Response>(done => {
        answer = done
      })
  )
  const known = [
    { key: 'first', who: ['Ann'], at: 30 },
    { key: 'other', who: ['Ben'], at: 20 },
    { key: 'past', who: ['Cleo'], at: 10, over: true }
  ]
  localStorage.setItem('rooms', JSON.stringify(known))
  const button = (key: string) =>
    document.querySelector(`.ways button[data-arg="${key}"]`)?.textContent
  try {
    client()
    expect(button('first')).toContain('Back to the room with Ann')
    expect(button('past')).toContain('Cleo · It’s over')

    // A modern tab sees the sealed paper and follows its next link during the old request.
    rememberSealedRoom('first')
    rememberRoom('next', ['Ann'])
    dispatchEvent(new StorageEvent('storage', { key: 'rooms' }))
    expect(button('next')).toContain('Back to the room with Ann')
    expect(button('first')).toContain('Ann · It’s over')

    answer(Response.json(['open', 'gone', 'over']))
    await vi.advanceTimersByTimeAsync(0)
    const before = localStorage.getItem('rooms')
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('', { status: 503 }))
    )
    expect(await refreshRooms()).toEqual([
      { key: 'next', names: ['Ann'], over: undefined },
      { key: 'first', names: ['Ann'], over: true },
      { key: 'past', names: ['Cleo'], over: true }
    ])
    expect(localStorage.getItem('rooms')).toBe(before)
    document
      .querySelector<HTMLButtonElement>('[data-do="lang"][data-arg="ko"]')!
      .click()
    expect(new URLSearchParams(location.search).get('lang')).toBe('ko')
    expect(button('next')).toContain('Ann')
    expect(button('first')).toContain('Ann · 끝났어요')
  } finally {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    localStorage.clear()
  }
})
