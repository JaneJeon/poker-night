// @vitest-environment jsdom
// What happens at a room's door and in a room that is over when somebody presses or types. What stands on them is in test/words/.
import type { ComponentProps, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Door } from '../../src/app/room/Door.tsx'
import { Sealed } from '../../src/app/room/Sealed.tsx'
import { WordsContext, wordsIn } from '../../src/app/table/words.ts'

const DAD = { id: 'dad', name: 'Dad' }
const SIS = { id: 'sis', name: 'Sis' }
const onSitDown = vi.fn()
const onThatsMe = vi.fn()
const onLeave = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  document.documentElement.lang = 'en'
  document.body.innerHTML = '<div></div>'
  root = createRoot(document.body.firstElementChild!)
})
let root: Root
afterEach(() => root.unmount())

const draw = (part: ReactNode) =>
  flushSync(() =>
    root.render(
      <WordsContext
        value={wordsIn(document.documentElement.lang === 'ko' ? 'ko' : 'en')}
      >
        {part}
      </WordsContext>
    )
  )

const door = (props: Partial<ComponentProps<typeof Door>> = {}) =>
  draw(
    <Door
      away={[]}
      isFull={false}
      isLost={false}
      rememberedName=""
      onSitDown={onSitDown}
      onThatsMe={onThatsMe}
      onLeave={onLeave}
      {...props}
    />
  )

const field = () => document.querySelector('input')
const says = () => document.body.textContent
const button = (name: string) => {
  const found = [...document.querySelectorAll('button')].find(
    button => button.textContent === name
  )
  if (!found) throw new Error(`No button "${name}" beside "${says()}"`)
  return found
}
const press = async (name: string) => {
  button(name).click()
  await vi.waitFor(() => undefined)
}
const type = async (text: string) => {
  // React has put its own setter on the field, which would hide the change from it.
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!.call(field(), text)
  field()!.dispatchEvent(new Event('input', { bubbles: true }))
  await vi.waitFor(() => expect(field()!.value).toBe(text))
}

test('you sit down with the name you typed, without the spaces round it', async () => {
  door()
  await type('  엄마 ')
  await press('Sit down')
  expect(onSitDown).toHaveBeenCalledExactlyOnceWith('엄마')
})

test('name.asked-once: the name this device remembers is there already', async () => {
  door({ rememberedName: 'Mom' })
  await press('Sit down')
  expect(onSitDown).toHaveBeenCalledExactlyOnceWith('Mom')
})

test('without a name nothing is asked, and it says why until you type', async () => {
  door()
  await press('Sit down')
  await vi.waitFor(() => expect(says()).toContain('Type a name first.'))
  expect(onSitDown).not.toHaveBeenCalled()
  await type('K')
  expect(says()).not.toContain('Type a name first.')
})

test('a name somebody here has is said until you type another', async () => {
  door({ rememberedName: 'Mom', refusal: 'taken' })
  expect(says()).toContain('Someone here already has that name.')
  await type('Kate')
  expect(says()).not.toContain('Someone here already has that name.')
})

test('door.two-ways-in: one press takes back the place of somebody who is away', async () => {
  door({ away: [DAD, SIS] })
  expect(field()).toBeNull()
  await press('Sis')
  expect(onThatsMe).toHaveBeenCalledExactlyOnceWith('sis')
  await press('Sit down with another name')
  await vi.waitFor(() => expect(field()).not.toBeNull())
  await press('I was here before')
  await vi.waitFor(() => expect(says()).toContain('Who are you?'))
})

test('whoever types the name of somebody who is away is asked whether that’s them', async () => {
  door({ away: [DAD, SIS] })
  await press('Sit down with another name')
  await vi.waitFor(() => expect(field()).not.toBeNull())
  await type('Dad')
  await press('Sit down')
  await vi.waitFor(() => expect(says()).toContain('Are you Dad?'))
  await press('Yes, that’s me')
  expect(onSitDown).not.toHaveBeenCalled()
  expect(onThatsMe).toHaveBeenCalledExactlyOnceWith('dad')
})

test('the field stays while you type, also when somebody in the room goes away', async () => {
  door()
  const before = field()
  await type('Ka')
  door({ away: [DAD] })
  expect(field()).toBe(before)
  expect(field()?.value).toBe('Ka')
})

test('room.full-says-so: in a full room there is only the way back', async () => {
  door({ isFull: true })
  expect(says()).toContain('All four places are taken.')
  expect(field()).toBeNull()
  await press('Leave')
  expect(onLeave).toHaveBeenCalledOnce()
})

test('without a connection it says so, and you can’t sit down', async () => {
  door({ rememberedName: 'Mom', isLost: true })
  expect(says()).toContain('Connection lost. Trying again')
  await press('Sit down')
  expect(onSitDown).not.toHaveBeenCalled()
})

test.each([
  ['en', 'Play again'],
  ['ko', '나가기']
] as const)(
  'press.down-at-once-and-until-done: the final scores accept one press of %s “%s” until it finishes',
  async (language, action) => {
    document.documentElement.lang = language
    let finish!: () => void
    const pending = new Promise<void>(resolve => {
      finish = resolve
    })
    const onPlayAgain = vi.fn(() => pending)
    onLeave.mockReturnValue(pending)
    draw(
      <Sealed
        lines={[
          { name: 'Mom', net: -80 },
          { name: 'Ben', net: 120 },
          { name: 'Kate', net: -40 }
        ]}
        isLost={false}
        language={language}
        onLanguage={() => undefined}
        onPlayAgain={onPlayAgain}
        onLeave={onLeave}
      />
    )
    const lines = [...document.querySelectorAll('li')].map(li => li.textContent)
    expect(lines).toEqual(['Ben+120', 'Kate−40', 'Mom−80'])
    const isPending = () => button(action).hasAttribute('data-pending')
    await press(action)
    await vi.waitFor(() => expect(isPending()).toBe(true))
    await press(action)
    expect(onPlayAgain).toHaveBeenCalledTimes(action === 'Play again' ? 1 : 0)
    expect(onLeave).toHaveBeenCalledTimes(action === '나가기' ? 1 : 0)
    finish()
    await vi.waitFor(() => expect(isPending()).toBe(false))
  }
)
