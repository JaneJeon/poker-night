// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { TitleScreen } from '../../src/app/room/TitleScreen.tsx'
import {
  browserToken,
  currentLanguage,
  go,
  rememberLanguage,
  roomPath,
  singlePath,
  titlePath,
  refreshRooms,
  rememberRoom,
  rememberSealedRoom,
  savedName,
  yourRooms
} from '../../src/app/room/navigation.ts'

const legacy = [
  { key: 'sealed', who: ['Ann'], at: 30, over: true },
  { key: 'open', who: ['Ben'], at: 20 },
  { key: 'gone', who: [], at: 10 }
]
const stored = () => JSON.parse(localStorage.getItem('rooms')!) as typeof legacy
beforeEach(() => {
  history.replaceState(null, '', '/new')
  localStorage.clear()
  localStorage.setItem('rooms', JSON.stringify(legacy))
})
afterEach(() => vi.unstubAllGlobals())

it('title.lists-room-results: reads legacy history and identity before a refresh', () => {
  const token = 'a'.repeat(32)
  localStorage.setItem('me', token)
  localStorage.setItem('name', 'Cleo')
  localStorage.setItem('langme', 'ko')
  expect(browserToken()).toBe(token)
  expect(savedName()).toBe('Cleo')
  expect(currentLanguage()).toBe('ko')
  expect(yourRooms()).toEqual([
    { key: 'sealed', names: ['Ann'], over: true },
    { key: 'open', names: ['Ben'], over: undefined },
    { key: 'gone', names: [], over: undefined }
  ])
  expect(stored()).toEqual(legacy)
})

it('title.lists-room-results: refresh updates status and removes only an explicitly gone key', async () => {
  const request = vi.fn(() =>
    Promise.resolve(Response.json(['over', 'open', 'gone']))
  )
  vi.stubGlobal('fetch', request)
  expect(await refreshRooms()).toEqual([
    { key: 'sealed', names: ['Ann'], over: true },
    { key: 'open', names: ['Ben'], over: false }
  ])
  expect(request).toHaveBeenCalledWith('/rooms/known', {
    method: 'POST',
    body: JSON.stringify(legacy.map(room => room.key))
  })
  expect(stored()).toEqual([legacy[0], { ...legacy[1], over: false }])
})

it.each([
  ['network error', () => Promise.reject(Error('offline'))],
  ['HTTP failure', () => Promise.resolve(new Response('', { status: 503 }))],
  ['invalid JSON', () => Promise.resolve(new Response('bad'))],
  ['short reply', () => Promise.resolve(Response.json(['gone']))],
  [
    'unknown state',
    () => Promise.resolve(Response.json(['gone', 'open', 'lost']))
  ]
] as const)(
  'title.lists-room-results: %s preserves saved history',
  async (_, fetch) => {
    vi.stubGlobal('fetch', fetch)
    const before = localStorage.getItem('rooms')
    const shown = yourRooms()
    expect(await refreshRooms()).toEqual(shown)
    expect(localStorage.getItem('rooms')).toBe(before)
  }
)

it('title.lists-room-results: remembers a known sealed paper before the next title refresh', async () => {
  rememberSealedRoom('open')
  rememberSealedRoom('open')
  rememberSealedRoom('unknown-link')
  expect(stored()).toEqual([legacy[0], { ...legacy[1], over: true }, legacy[2]])
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response('', { status: 503 }))
  )
  expect(
    (await refreshRooms()).filter(room => room.over).map(room => room.key)
  ).toEqual(['sealed', 'open'])
  rememberRoom('next', ['Ben'])
  rememberRoom('next', ['Ben'])
  expect(stored().map((room: { key: string }) => room.key)).toEqual([
    'next',
    'sealed',
    'open',
    'gone'
  ])
})

it('title.lists-room-results: a pending refresh cannot forget a newer entry or undo a newly seen result', async () => {
  let answer!: (reply: Response) => void
  vi.stubGlobal(
    'fetch',
    () =>
      new Promise<Response>(done => {
        answer = done
      })
  )
  const pending = refreshRooms()
  rememberRoom('next', ['Cleo'])
  rememberRoom('gone', ['Ann'])
  rememberSealedRoom('open')
  answer(Response.json(['over', 'open', 'gone']))
  expect((await pending).map(room => [room.key, !!room.over])).toEqual([
    ['gone', false],
    ['next', false],
    ['sealed', true],
    ['open', true]
  ])
})

it('title.lists-room-results: a return to the title and a different tab reveal newly saved history', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response('', { status: 503 }))
  )
  const node = document.createElement('div')
  document.body.append(node)
  const root = createRoot(node)
  const buttons = () =>
    [...node.querySelectorAll('button')].map(button =>
      button.textContent?.trim()
    )
  try {
    await act(async () => {
      root.render(
        createElement(TitleScreen, { language: 'en', onLanguage: () => {} })
      )
      await Promise.resolve()
    })
    expect(buttons()).toContain('Back to the room with Ben')
    await act(async () => {
      rememberSealedRoom('open')
      rememberRoom('next', ['Cleo'])
      dispatchEvent(new StorageEvent('storage', { key: 'rooms' }))
      await Promise.resolve()
    })
    expect(buttons()).toContain('Ben · Room results')
    expect(buttons()).toContain('Back to the room with Cleo')
    expect(buttons()).not.toContain('Back to the room with Ben')

    await act(async () => {
      rememberSealedRoom('next')
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
      await Promise.resolve()
    })
    expect(buttons()).toContain('Cleo · Room results')
    expect(buttons()).not.toContain('Back to the room with Cleo')
  } finally {
    act(() => root.unmount())
    node.remove()
  }
})

it('language.before-sitting: follows an explicit language through entry, next room and title', () => {
  localStorage.setItem('langme', 'en')
  history.replaceState(null, '', '/new?lang=ko&as=2')
  expect(currentLanguage()).toBe('ko')
  rememberLanguage('en')
  expect(currentLanguage()).toBe('en')
  expect(new URLSearchParams(location.search).get('lang')).toBe('en')
  expect(localStorage.getItem('langme')).toBe('en')
  const assign = vi.fn()
  vi.stubGlobal('location', { search: '?lang=ko&as=2', assign })
  for (const path of [
    roomPath('first'),
    roomPath('next'),
    titlePath,
    singlePath
  ])
    go(path)
  expect(assign.mock.calls).toEqual([
    ['/new/t/first?lang=ko'],
    ['/new/t/next?lang=ko'],
    ['/new?lang=ko'],
    ['/new/solo?lang=ko']
  ])
})

it('title.lists-room-results: changes made while reading the response body survive', async () => {
  let answer!: (value: string[]) => void
  const body = vi.fn(
    () =>
      new Promise<string[]>(done => {
        answer = done
      })
  )
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: body }))
  const pending = refreshRooms()
  await vi.waitFor(() => expect(body).toHaveBeenCalled())
  rememberSealedRoom('open')
  rememberRoom('next', ['Cleo'])
  answer(['over', 'open', 'gone'])
  expect((await pending).map(room => [room.key, !!room.over])).toEqual([
    ['next', false],
    ['sealed', true],
    ['open', true]
  ])
})
