// The practice table: the real rules and three bots, all inside the page.
import { carry, choose, decide, STYLES } from '../../bot.ts'
import * as E from '../../engine.ts'
import type { Said } from '../things/said.ts'
import type { Hears, Say, Talk } from './talk.ts'

const YOU = 'you'
const BOTS = ['1', '2', '3']
/** How long a bot takes, in milliseconds: long enough to see what the last one did. */
const TAKES = { choose: 4000, change: 1300, act: 1300, deal: 1900 }

const dice: E.Rng = below => {
  const limit = Math.floor(2 ** 32 / below) * below
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return box[0] % below
}

export function practice(hears: Hears): Talk {
  const table = E.newTable()
  E.sit(table, YOU, '~me')
  for (const id of BOTS) E.sit(table, id, `~${id}`)
  let timer: ReturnType<typeof setTimeout>
  /** What the bot whose turn it is wants. It doesn't think again after changing a chip for it. */
  let wants: { turn: string; move: E.Move } | null = null

  const tell = () => {
    hears.said(seen(table))
    clearTimeout(timer)
    const bot = nextBot()
    if (bot) timer = setTimeout(() => attempt(bot.does), bot.takes)
  }
  const attempt = (act: () => void, refused?: (why: string) => void) => {
    try {
      act()
    } catch (e) {
      if (!(e instanceof E.Nope)) throw e
      return refused?.(e.message)
    }
    tell()
  }

  /** What a bot does next, if it's up to one. */
  function nextBot(): { takes: number; does: () => void } | null {
    const hand = table.hand
    if (!hand || hand.over) return null
    if (hand.due)
      return BOTS.includes(table.dealer!)
        ? { takes: TAKES.deal, does: () => E.nextCard(table) }
        : null
    if (!hand.street) {
      const seat = hand.seats.find(s => BOTS.includes(s.id) && !s.pick)
      if (!seat) return null
      const first = hand.seats.every(s => !s.pick)
      return {
        takes: first ? TAKES.choose : 1000 + dice(1500),
        does: () => E.pick(table, seat.id, choose(seat.down))
      }
    }
    const { id } = hand.seats[hand.turn]
    return BOTS.includes(id) ? botActs(id, hand) : null
  }
  function botActs(id: string, hand: E.Hand) {
    const turn = `${hand.no} ${hand.n}`
    if (wants?.turn !== turn) {
      const view = E.view(table, id, () => true)
      const style = STYLES[BOTS.indexOf(id)]
      wants = { turn, move: decide(view, id, style, dice) }
    }
    const { move, change } = carry(table, id, wants.move)
    return change
      ? {
          takes: TAKES.change,
          does: () => void E.swap(table, id, change.k, change.who)
        }
      : { takes: TAKES.act + dice(1200), does: () => E.act(table, id, move) }
  }

  timer = setTimeout(tell)
  return {
    say: say => attempt(() => take(table, say), hears.refused),
    show: () => {}, // nobody else is looking
    leave: () => clearTimeout(timer)
  }
}

function take(table: E.Table, say: Say) {
  switch (say.t) {
    case 'deal':
      return E.playing(table) ? E.nextCard(table) : deal(table)
    case 'pick':
      return E.pick(table, YOU, say.cards)
    case 'act':
      return E.act(table, YOU, say.move)
    case 'swap':
      return void E.swap(table, YOU, say.k, say.with)
    case 'lend':
      return E.lend(table, YOU, say.to, say.c)
  }
}
/** Here you can always start the next hand, so that nobody waits for a bot. */
const deal = (table: E.Table) => E.deal(table, dice, 0, keeper(table))
const keeper = (table: E.Table) => table.dealer ?? YOU

function seen(table: E.Table): Said {
  const deals = E.playing(table)
    ? !!table.hand!.due && table.dealer === YOU
    : table.players.filter(p => p.chips).length > 1
  return structuredClone({
    ...E.view(table, YOU, () => true),
    dealer: keeper(table),
    me: YOU,
    deal: deals,
    skipIn: {}
  })
}
