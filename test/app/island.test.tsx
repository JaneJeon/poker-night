// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { useEffect } from 'react'
import { island } from '../../src/app/island.tsx'
import { useWords } from '../../src/app/table/words.ts'

const makeRoom = () => document.querySelector('p')

function MakeRoom({ onGone }: { onGone?: () => void }) {
  useEffect(() => onGone, [onGone])
  return <p>{useWords().room.makeRoom}</p>
}

function place() {
  const at = document.createElement('div')
  document.body.replaceChildren(at)
  return at
}

beforeEach(() => {
  document.documentElement.lang = 'en'
})

test('the part is on the page as soon as island() returns', () => {
  const at = place()
  island(at, <MakeRoom />)
  expect(at.hasAttribute('data-island')).toBe(true)
  expect(makeRoom()?.textContent).toBe('New Room')
})

test('drawing it again keeps the element and follows the language', () => {
  const at = place()
  island(at, <MakeRoom />)
  const before = makeRoom()
  document.documentElement.lang = 'ko'
  island(at, <MakeRoom />)
  expect(makeRoom()).toBe(before)
  expect(makeRoom()?.textContent).toBe('방 만들기')
})

test('it is unmounted when the old client takes its element away, and not when the element moves', async () => {
  const onGone = vi.fn()
  const at = place()
  island(at, <MakeRoom onGone={onGone} />)
  const elsewhere = document.createElement('section')
  document.body.append(elsewhere)
  elsewhere.append(at)
  await Promise.resolve()
  expect(onGone).not.toHaveBeenCalled()
  elsewhere.remove()
  await vi.waitFor(() => expect(onGone).toHaveBeenCalledOnce())
})
