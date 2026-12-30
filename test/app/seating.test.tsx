// @vitest-environment jsdom
import { flushSync } from 'react-dom'
import { expect, test } from 'vitest'
import { createRoot } from 'react-dom/client'
import type { Layout } from '../../src/app/layout/layout.ts'
import { createTable } from '../../src/app/state/play.ts'
import { useLayout } from '../../src/app/table/context.ts'
import { Table } from '../../src/app/table/Table.tsx'
import { evening } from './evening.ts'

test('a fresh snapshot keeps the layout until someone changes seats', () => {
  const table = createTable()
  const at = document.createElement('div')
  document.body.append(at)
  const layouts: Layout[] = []
  function Seats() {
    layouts.push(useLayout())
    return null
  }
  const root = createRoot(at)
  flushSync(() =>
    root.render(
      <Table table={table} screen={{ width: 390, height: 844 }}>
        <Seats />
      </Table>
    )
  )
  expect(layouts).toHaveLength(0)
  const view = [...evening({ seed: 1, people: 3, hands: 0 })].at(-1)!
  const update = (snapshot: ReturnType<typeof view>) =>
    flushSync(() => table.store.setState({ table: snapshot }))
  update(view('p1'))
  const first = layouts.at(-1)!
  expect(first.me).toBe('p1')
  update(view('p1'))
  expect(layouts.at(-1)).toBe(first)
  const changed = view('p1')
  changed.players.reverse()
  update(changed)
  expect(layouts.at(-1)!.others.p0).toEqual(first.others.p2)
  root.unmount()
  at.remove()
})
