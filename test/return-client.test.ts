// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { Room } from '../src/room.ts'

class Line {
  static all: Line[] = []
  readyState = 1
  sent: object[] = []
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void

  constructor() {
    Line.all.push(this)
  }

  send(raw: string) {
    this.sent.push(JSON.parse(raw) as object)
  }

  deliver(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }

  close() {
    this.readyState = 3
    this.onclose?.({ code: 1012 })
  }
}

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('free.current-place: losing the answer never sends Free again without a new press', async () => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'Date',
      'performance'
    ]
  })
  document.body.innerHTML = readFileSync('index.html', 'utf8').match(
    /<body>(.*)<\/body>/s
  )![1]
  history.replaceState(null, '', '/t/dev?lang=en')
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {}
  }))
  Element.prototype.animate = () => ({}) as Animation
  Element.prototype.getAnimations = () => []
  HTMLDialogElement.prototype.close = () => {}
  vi.stubGlobal('WebSocket', Line)
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      resume = () => Promise.resolve()
      close = () => Promise.resolve()
    }
  )

  const room = new Room()
  for (const name of ['A', 'B', 'C', 'D']) room.take(name, { t: 'sit', name })
  for (const name of ['A', 'B', 'C']) room.heard[name + ' line'] = room.now
  const id = room.playerOf.D
  room.v = 1
  await import('../src/main.ts')
  const first = Line.all[0]
  first.deliver(room.view('A'))
  await vi.advanceTimersByTimeAsync(1000)

  const openFree = () =>
    document
      .querySelector<HTMLButtonElement>(`[data-do=who][data-arg="${id}"]`)!
      .click()
  const pressFree = () => {
    openFree()
    document.querySelector<HTMLButtonElement>('[data-do=remove]')!.click()
  }
  const returns = (line: Line) =>
    line.sent.filter(m => 't' in m && m.t === 'remove')
  // An absent player came back and went away again before we pressed Free.
  openFree()
  expect(document.querySelector('[data-do=remove]')).not.toBeNull()
  room.presenceMarks.D = 'new-absence'
  first.deliver(room.view('A'))
  await vi.advanceTimersByTimeAsync(1000)
  expect(document.querySelector('[data-do=remove]')).toBeNull()
  expect(returns(first)).toHaveLength(0)
  pressFree()
  expect(returns(first)).toEqual([
    expect.objectContaining({
      id,
      from: room.playerOf.A,
      roomRevision: 1,
      awaySince: 0,
      awayMarker: 'new-absence'
    })
  ])
  first.close()
  await vi.advanceTimersByTimeAsync(1000)
  const second = Line.all.at(-1)!
  expect(second).not.toBe(first)
  room.v = 2
  second.deliver(room.view('A'))
  await vi.advanceTimersByTimeAsync(1000)
  expect(returns(second)).toHaveLength(0)
  pressFree()
  expect(returns(second)).toEqual([
    expect.objectContaining({ id, from: room.playerOf.A, roomRevision: 2 })
  ])
  expect(returns(second)[0]).not.toEqual(returns(first)[0])
})
