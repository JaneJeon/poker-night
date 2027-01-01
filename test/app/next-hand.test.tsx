// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { island } from '../../src/app/island.tsx'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { choices } from '../../src/app/signs/choices.ts'
import { lit } from '../../src/app/signs/lit.ts'
import { createTable, type PlayedTable } from '../../src/app/state/play.ts'
import { useAttention } from '../../src/app/table/attention.ts'
import { Choices } from '../../src/app/table/Choices.tsx'
import { TableContext } from '../../src/app/table/context.ts'
import { Labels } from '../../src/app/table/Labels.tsx'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { practice } from '../../src/app/talk/practice.ts'
import type { Talk } from '../../src/app/talk/talk.ts'
import { dice } from './evening.ts'

const ME = 'me'
const WINNER = '~0'
const screen = { width: 402, height: 681 }
let table: PlayedTable | undefined
let talk: Talk | undefined

function botWon() {
  const table = E.newTable()
  const players = [ME, WINNER, '~1', '~2']
  players.forEach((id, i) => E.sit(table, id, i ? `~${i}` : '~me'))
  E.deal(table, dice(1), 0, ME)
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  while (!table.hand!.over) {
    const hand = table.hand!
    if (hand.due) E.nextCard(table)
    else {
      const id = hand.seats[hand.turn].id
      E.act(table, id, { k: id === WINNER ? 'check' : 'fold' })
    }
  }
  expect(table.dealer).toBe(WINNER)
  return table
}

function Attention({ table }: { table: PlayedTable }) {
  useAttention(table)
  return null
}

afterEach(() => {
  talk?.leave()
  table?.stop()
  document.body.replaceChildren()
  localStorage.clear()
})

test.each([
  ['en', 'Next hand', 'Pick two'],
  ['ko', '다음 판', '두 장 고르세요']
] as const)(
  'wait.solo-next-hand: the person starting the next hand is lit (%s)',
  async (language, next, pick) => {
    const finished = botWon()
    localStorage.setItem(
      'solo',
      JSON.stringify({ table: finished, wants: null })
    )
    document.documentElement.lang = language
    document.body.innerHTML = '<div></div>'
    const here = createTable()
    table = here
    talk = practice({
      said: said => here.hear(said, false),
      refused: () => {
        throw new Error('The next hand was refused')
      },
      lifted: () => undefined
    })
    await vi.waitFor(() =>
      expect(here.store.getState().table?.hand?.over).toBeTruthy()
    )
    const before = here.store.getState()
    expect(before.table?.dealer).toBe(WINNER)
    expect(before.table?.deal).toBe(true)
    const [action] = choices(before)
    expect(action?.says.is).toBe('next hand')
    expect(action?.hears).toEqual({ t: 'deal' })
    island(
      document.body.firstElementChild!,
      <TableContext
        value={{
          table: here,
          layout: layoutFor(screen, seatedAround(before.table))
        }}
      >
        <Labels />
        <Choices
          say={say => {
            talk!.say(say)
            return Promise.resolve()
          }}
        />
        <Attention table={here} />
      </TableContext>
    )
    const highlighted = () =>
      [...document.querySelectorAll('.label.lit')].map(
        label => label.textContent
      )
    const button = () =>
      [...document.querySelectorAll('button')].find(
        button => button.textContent === next
      )
    expect(highlighted()).toEqual([next])
    expect(lit(before.table!, true)).toEqual([])
    expect(document.title).toContain(next)
    expect(button()).toBeTruthy()
    await vi.waitFor(() => expect(button()?.disabled).toBe(false))
    button()!.click()
    await vi.waitFor(() =>
      expect(here.store.getState().table?.hands).toBe(finished.hands + 1)
    )
    const after = here.store.getState()
    expect(after.table?.dealer).toBe(WINNER)
    expect(after.table?.deal).toBe(false)
    expect(choices(after).map(choice => choice.says.is)).not.toContain(
      'next hand'
    )
    await vi.waitFor(() => {
      expect(highlighted()).toContain(pick)
      expect(highlighted()).not.toContain(next)
      expect(document.title).toContain(pick)
      expect(button()).toBeUndefined()
    })
  }
)
