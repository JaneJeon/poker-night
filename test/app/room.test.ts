// @vitest-environment jsdom
// A room as the page hears it, over a line that breaks, answers late, or answers something else first.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { enterRoom, type RoomNow } from '../../src/app/talk/room.ts'
import type { Said } from '../../src/app/things/said.ts'

class Socket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static all: Socket[] = []
  static answersHello = true
  readyState = Socket.OPEN
  sent: Record<string, unknown>[] = []
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void
  constructor() {
    Socket.all.push(this)
  }
  send(text: string) {
    const message = JSON.parse(text) as Record<string, unknown>
    if (message.t !== 'hi') this.sent.push(message)
    else if (Socket.answersHello) this.says({ hi: 1 })
  }
  says(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
  close(code = 1000) {
    if (this.readyState > 1) return
    this.readyState = 3
    this.onclose?.({ code })
  }
}
const line = () => Socket.all.at(-1)!

const table = E.newTable()
for (const [id, name] of [
  ['me', 'Mom'],
  ['dad', 'Dad']
])
  E.sit(table, id, name)
table.dealer = 'me'
const view = (more: object = {}) => ({
  ...E.view(table, 'me', () => true),
  me: 'me',
  was: null,
  got: null,
  deal: true,
  needed: false,
  skipIn: {},
  ...more
})

const now = vi.fn<(now: RoomNow) => void>()
const lost = vi.fn<(is: boolean) => void>()
const nowhere = vi.fn()
const next = vi.fn()
const hears = {
  said: vi.fn<(said: Said, isAnswer?: boolean, looking?: boolean) => void>(),
  refused: vi.fn(),
  lifted: vi.fn(),
  looks: vi.fn()
}
const enter = () => enterRoom('ws://here/ws/key', { now, lost, nowhere, next })
/** At a table that has just been heard of. */
function sitting() {
  const room = enter()
  line().says(view())
  const talk = room.join(hears)
  hears.said.mockClear()
  return { room, talk }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', Socket)
  Socket.all = []
  Socket.answersHello = true
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('lost.says-so-plainly: a gap of a second is nobody’s business, and a longer one is said until it’s over', () => {
  enter()
  line().says(view())
  lost.mockClear()
  line().close(1012)
  vi.advanceTimersByTime(130)
  expect(Socket.all).toHaveLength(2)
  line().close(1013)
  vi.advanceTimersByTime(250)
  expect(Socket.all).toHaveLength(3)
  expect(lost).not.toHaveBeenCalledWith(true)
  line().close(1013)
  vi.advanceTimersByTime(2000)
  expect(lost).toHaveBeenLastCalledWith(true)
  line().says(view())
  expect(lost).toHaveBeenLastCalledWith(false)
})

test('a line that looks open and says nothing is given up for a new one', () => {
  enter()
  line().says(view())
  Socket.answersHello = false
  vi.advanceTimersByTime(4000 + 3000)
  expect(Socket.all).toHaveLength(2)
})

test('a link to no room says so, and isn’t tried again', () => {
  enter()
  line().close(4404)
  vi.advanceTimersByTime(20_000)
  expect(nowhere).toHaveBeenCalledOnce()
  expect(Socket.all).toHaveLength(1)
})

test('lost.said-once: what was said as the line broke is said again under the same name', () => {
  const { talk } = sitting()
  talk.say({ t: 'deal' })
  const [first] = line().sent
  expect(first).toMatchObject({ t: 'deal', v: table.v })
  line().close(1012)
  vi.advanceTimersByTime(130)
  line().says(view())
  expect(line().sent).toEqual([first])
  expect(hears.said).toHaveBeenLastCalledWith(expect.anything(), false, false)
  line().says(view({ got: first.i }))
  expect(hears.said).toHaveBeenLastCalledWith(expect.anything(), true, true)
  line().close(1012)
  vi.advanceTimersByTime(130)
  line().says(view({ got: first.i }))
  expect(line().sent).toEqual([])
})

test('what the server refuses counts for nothing, and so does what it never answers', async () => {
  const { room, talk } = sitting()
  const freed = room.ask({ t: 'remove', id: 'dad' })
  line().says({ no: 'taken' })
  expect(await freed).toBe('taken')
  talk.say({ t: 'deal' })
  await vi.advanceTimersByTimeAsync(8000)
  expect(hears.refused).toHaveBeenLastCalledWith({ why: 'no connection' })
  line().close(1012)
  vi.advanceTimersByTime(130)
  line().says(view())
  expect(line().sent).toEqual([])
})

test('an exchange that is several for the server is one for whoever watches', () => {
  const { talk } = sitting()
  talk.say({
    t: 'exchange',
    with: 'dad',
    c: [0, 2, 0],
    back: [0, 0, 20],
    by: [1, 1]
  })
  const swaps = line().sent
  expect(swaps.map(({ t, k }) => [t, k])).toEqual([['swap', 1]])
  const n = table.news!.n
  const news = {
    k: 'swap',
    who: 'me',
    to: 'dad',
    c: [0, 1, 0],
    back: [0, 0, 10]
  }
  line().says(view({ news: { ...news, n: n + 1 }, got: swaps[0].i }))
  expect(swaps.map(({ t, k }) => [t, k])).toEqual([
    ['swap', 1],
    ['swap', 1]
  ])
  expect(hears.said).not.toHaveBeenCalled()
  line().says(view({ news: { ...news, n: n + 2 }, got: swaps[1].i }))
  expect(hears.said).toHaveBeenCalledOnce()
  expect(hears.said.mock.lastCall![0].news).toEqual({
    ...news,
    n: n + 1,
    c: [0, 2, 0],
    back: [0, 0, 20]
  })
  // And the next thing beside the game is only one further.
  line().says(view({ news: { ...news, n: n + 3 } }))
  expect(hears.said.mock.lastCall![0].news!.n).toBe(n + 2)
})

test('lost.go-on-without: somebody away can be passed over once the server allows it', () => {
  enter()
  line().says(view({ skipIn: { dad: 2500 } }))
  expect(now.mock.lastCall![0]).toMatchObject({ late: null })
  vi.advanceTimersByTime(2600)
  expect(now.mock.lastCall![0]).toMatchObject({ late: 'dad' })
  line().says(view())
  expect(now.mock.lastCall![0]).toMatchObject({ late: null })
})

test('place.sit-brings-300: your chips are still in the case when you first see your place', () => {
  const room = enter()
  line().says(view({ me: null }))
  const news = { ...table.news!, who: 'me' }
  line().says(view({ news }))
  room.join(hears)
  const mine = (said: Said) => said.players.find(p => p.id === 'me')!.chips
  expect(mine(hears.said.mock.lastCall![0])).toBe(0)
  vi.advanceTimersByTime(100)
  expect(mine(hears.said.mock.lastCall![0])).toBe(300)
})

test('leave.fold-and-leave-folds: the last word goes out before the line is closed', async () => {
  const { room } = sitting()
  const last = line()
  await room.leave(true)
  expect(last.sent).toEqual([{ t: 'leave' }])
  vi.advanceTimersByTime(20_000)
  expect(Socket.all).toHaveLength(1)
})
