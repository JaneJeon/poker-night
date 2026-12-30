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
