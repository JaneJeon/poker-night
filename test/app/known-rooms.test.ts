// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { yourRooms } from '../../src/app/room/remembered.ts'
import { askAboutRooms } from '../../src/app/room/ways-on.ts'

const mom = { key: 'a', who: ['Mom'], at: 3 }
const dad = { key: 'b', who: ['Dad'], at: 2 }
const sis = { key: 'c', who: ['Sis'], at: 1 }

const answer = (reply: () => Promise<Response>) => vi.stubGlobal('fetch', reply)

beforeEach(() => {
  history.replaceState(null, '', '/')
  localStorage.setItem('rooms', JSON.stringify([mom, dad, sis]))
})
afterEach(() => vi.unstubAllGlobals())

test('title.lists-your-rooms: a room that ended is marked, and one that is gone is forgotten', async () => {
  answer(() => Promise.resolve(Response.json(['open', 'over', 'gone'])))
  await askAboutRooms()
  expect(yourRooms()).toEqual([
    { ...mom, over: false },
    { ...dad, over: true }
  ])
})

test.each([
  ['no connection', () => Promise.reject(new Error('offline'))],
  ['a refusal', () => Promise.resolve(new Response('', { status: 503 }))],
  ['something else', () => Promise.resolve(new Response('not a list'))]
])(
  'title.lists-your-rooms: with %s all rooms stay as they are',
  async (_, reply) => {
    answer(reply)
    await askAboutRooms()
    expect(yourRooms()).toEqual([mom, dad, sis])
  }
)

test('title.lists-your-rooms: a room you sat down in meanwhile stays', async () => {
  answer(() => {
    localStorage.setItem('rooms', JSON.stringify([mom, sis]))
    return Promise.resolve(Response.json(['gone', 'open']))
  })
  localStorage.setItem('rooms', JSON.stringify([dad, sis]))
  await askAboutRooms()
  expect(yourRooms()).toEqual([mom, { ...sis, over: false }])
})

for (const [kind, malformed] of [
  ['short', ['gone']],
  ['unknown', ['open', 'bogus', 'gone']],
  ['long', ['open', 'over', 'gone', 'gone']]
] as const) {
  test(`title.lists-your-rooms: ${kind} reply preserves every record`, async () => {
    const before = localStorage.getItem('rooms')
    answer(() => Promise.resolve(Response.json(malformed)))
    await askAboutRooms()
    expect(localStorage.getItem('rooms')).toBe(before)
  })
}

test('title.lists-your-rooms: a pending refresh cannot undo a newer sealed result or remove a new visit', async () => {
  let finish!: (reply: Response) => void
  answer(
    () =>
      new Promise<Response>(done => {
        finish = done
      })
  )
  const pending = askAboutRooms()
  const newlySealed = { ...mom, over: true }
  const reentered = { ...dad, at: 4, who: ['New name'] }
  const newRoom = { key: 'next', who: ['Another'], at: 5 }
  localStorage.setItem(
    'rooms',
    JSON.stringify([newRoom, reentered, newlySealed, sis])
  )
  finish(Response.json(['open', 'gone', 'gone']))
  await pending
  expect(yourRooms()).toEqual([newRoom, reentered, newlySealed])
})

test('title.lists-your-rooms: a sealed paper never becomes an open room again', async () => {
  localStorage.setItem('rooms', JSON.stringify([{ ...mom, over: true }]))
  answer(() => Promise.resolve(Response.json(['open'])))
  await askAboutRooms()
  expect(yourRooms()).toEqual([{ ...mom, over: true }])
})

test('title.lists-your-rooms: a room sealed while the reply body is being read stays sealed', async () => {
  let finish!: (states: string[]) => void
  const body = vi.fn(
    () =>
      new Promise<string[]>(done => {
        finish = done
      })
  )
  answer(() => Promise.resolve({ ok: true, json: body } as unknown as Response))
  const pending = askAboutRooms()
  await vi.waitFor(() => expect(body).toHaveBeenCalled())
  localStorage.setItem(
    'rooms',
    JSON.stringify([{ ...mom, over: true }, dad, sis])
  )
  finish(['open', 'over', 'gone'])
  await pending
  expect(yourRooms()).toEqual([
    { ...mom, over: true },
    { ...dad, over: true }
  ])
})
