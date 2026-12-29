import { createRoot } from 'react-dom/client'
import '../src/fonts.css'
import '../src/app/base.css'
import * as E from '../src/engine.ts'
import { Symbols } from '../src/app/draw/Symbols.tsx'
import { saidTo } from '../src/app/situations/evening.ts'
import { PlayingTable } from '../src/app/table/PlayingTable.tsx'
import type { Hears, Say } from '../src/app/talk/talk.ts'
import { localExchange } from '../src/app/talk/local-exchange.ts'
import { ME, roundTwo, exchangeBeforeTurn } from '../test/app/betting.ts'

const query = new URLSearchParams(location.search)
const scene = query.get('scene')
const exchange = scene === 'exchange' ? exchangeBeforeTurn() : null
const table =
  exchange?.table ??
  roundTwo(scene === 'raise' ? 6 : scene === 'ten' ? 12 : 13).table
const view = () => saidTo(ME, table)
const current = () => table.hand!.seats[table.hand!.turn].id
const join = (hears: Hears) => {
  const tell = () => hears.said(view())
  const advance = () => {
    const o = E.options(table, current())
    if (o && current() !== ME) {
      E.act(table, current(), o.check ? { k: 'check' } : { k: 'call' })
      tell()
    }
  }
  Object.assign(window, { scene: { view, advanceOther: advance } })
  tell()
  return {
    say(s: Say) {
      try {
        if (s.t === 'act') E.act(table, ME, s.move)
        else if (s.t === 'exchange') localExchange(table, ME, s)
        else if (s.t === 'swap') E.swap(table, ME, s.k, s.with)
        else if (s.t === 'deal') E.nextCard(table)
        else if (s.t === 'pick') E.pick(table, ME, s.cards)
        tell()
        hears.accepted?.(s)
      } catch (e) {
        hears.refused(e instanceof Error ? e.message : String(e), s)
      }
    },
    show() {},
    leave() {}
  }
}
createRoot(document.getElementById('app')!).render(
  <>
    <Symbols />
    <PlayingTable
      join={join}
      screen={{ width: innerWidth, height: innerHeight }}
    />
  </>
)
