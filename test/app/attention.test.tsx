// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { createTable } from '../../src/app/state/play.ts'
import { useAttention } from '../../src/app/table/attention.ts'
import { WordsContext } from '../../src/app/table/words.ts'
import type { Said } from '../../src/app/things/said.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { moments } from '../../e2e/moments.ts'
import chip from '../../art/tab.svg'
import markedChip from '../../art/tab-awaited.svg'

test('tab.names-the-game: single player marks an awaited action and clears it while waiting', async () => {
  document.head.innerHTML = '<link rel="icon" href="/art/tab.svg">'
  document.body.innerHTML = '<div></div>'
  const table = createTable()
  const icon = document.querySelector('link[rel="icon"]')!
  function Attention() {
    useAttention(table)
    return null
  }
  function show(name: string, quiet = false) {
    table.store.setState({
      table: moments.find(m => m.name === name)!.view as Said,
      quiet
    })
  }
  async function check(title: string, href: string) {
    await vi.waitFor(() => {
      expect(document.title).toBe(title)
      expect(icon.getAttribute('href')).toBe(href)
    })
  }
  const at = document.body.firstElementChild!
  const root = createRoot(at)
  flushSync(() =>
    root.render(
      <WordsContext value={en}>
        <Attention />
      </WordsContext>
    )
  )
  await check('Poker night', chip)
  show('Choose two to show')
  await check('Poker night (Pick two)', markedChip)
  flushSync(() =>
    root.render(
      <WordsContext value={ko}>
        <Attention />
      </WordsContext>
    )
  )
  await check('포커 한판 (두 장 고르세요)', markedChip)
  show('Choose two to show', true)
  await check('포커 한판', chip)
  show('Your turn, 4 to call')
  await check('포커 한판 (내 차례)', markedChip)
  show('You have chosen, Mom hasn’t')
  await check('포커 한판', chip)
  const due = moments.find(m => m.name === 'Everyone’s two are up')!
    .view as Said
  const away = {
    ...due,
    players: due.players.map(p =>
      p.id === due.dealer ? { ...p, on: false } : p
    )
  }
  table.store.setState({ table: { ...away, deal: true }, quiet: false })
  await check('포커 한판 (카드를 돌릴 수 있어요)', chip)
  table.store.setState({ table: { ...away, deal: false } })
  await check('포커 한판', chip)
  root.unmount()
})
