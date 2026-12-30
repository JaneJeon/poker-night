// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { yourToken } from '../../src/app/room/remembered.ts'

afterEach(() => {
  history.replaceState(null, '', '/')
  localStorage.clear()
  document.cookie = 'me=;path=/;max-age=0'
})

test('a token stays with its browser, also when only the cookie remains', () => {
  const token = yourToken()
  expect(token).toMatch(/^[0-9a-f]{32}$/)
  expect(localStorage.getItem('me')).toBe(token)
  expect(document.cookie).toContain('me=' + token)
  localStorage.clear()
  history.replaceState(null, '', '/t/another-room')
  expect(yourToken()).toBe(token)
  expect(localStorage.getItem('me')).toBe(token)
})

test('a second tab with an as parameter has its own token and leaves the main cookie alone', () => {
  const first = yourToken()
  history.replaceState(null, '', '/t/room?as=2')
  const other = yourToken()
  expect(other).not.toBe(first)
  expect(yourToken()).toBe(other)
  expect(localStorage.getItem('me2')).toBe(other)
  expect(document.cookie).toContain('me=' + first)
})
