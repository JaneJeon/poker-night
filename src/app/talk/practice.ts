// Single player: the real rules and three bots, all in the page. It needs no server, works with the network off, and is still there
// after a reload.
import { carry, choose, decide, STYLES } from '../../bot.ts'
import * as E from '../../engine.ts'
import { planExchange } from '../../exchange.ts'
import type { Said } from '../things/said.ts'
import type { Exchange, Hears, Say, Talk } from './talk.ts'

const YOU = 'me'
const BOTS = ['~0', '~1', '~2']
// The old client can write any key starting with "solo", even from an open tab.
const slot = () => new URLSearchParams(location.search).get('as') ?? ''
const keptAs = () => `react-solo${slot()}`

export interface PracticeSession {
  table: E.Table
  /** What the bot whose turn it is wants. It stays with that, also after changing a chip for it. */
  wants: { when: string; move: E.Move } | null
}

/** How long a bot takes, in milliseconds: long enough for you to see what happened last. */
const TAKES = {
  dealFirst: 1600,
  deal: 1900,
  dealFaceUp: 3200,
  chooseFirst: 4000,
  chooseNext: 400,
  change: 1300,
  act: 1300,
  liftsFor: 750
}
const MORE = 1200

export function newPracticeSession(): PracticeSession {
  const table = E.newTable()
  E.sit(table, YOU, '~me')
  BOTS.forEach((bot, i) => E.sit(table, bot, `~${i + 1}`))
  return { table, wants: null }
}

// Where the browser won't keep anything, the game lasts as long as the page.
function load(): PracticeSession {
  try {
    const kept = JSON.parse(
      localStorage.getItem(keptAs()) ?? 'null'
    ) as Partial<PracticeSession> | null
    if (kept?.table) return { table: kept.table, wants: kept.wants ?? null }
    // The old single player used Room.text() inside Memory's stored record.
    const old = JSON.parse(localStorage.getItem(`solo${slot()}`) ?? 'null') as
      (Partial<PracticeSession> & { text?: string }) | null
    // The first React build also used the old storage key.
    if (old?.table) return { table: old.table, wants: old.wants ?? null }
    if (old && typeof old.text === 'string') {
      const room = JSON.parse(old.text) as { t?: E.Table }
      if (room.t) return { table: { ...E.newTable(), ...room.t }, wants: null }
    }
  } catch {
    // It isn't there to read.
  }
  return newPracticeSession()
}
function save(session: PracticeSession) {
  try {
    localStorage.setItem(keptAs(), JSON.stringify(session))
  } catch {
    // It lasts as long as the page.
  }
}

const dice: E.Rng = below => {
  const limit = Math.floor(2 ** 32 / below) * below
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return box[0] % below
}

export function practice(hears: Hears): Talk {
  return playPractice(hears, load(), save)
}

/** Plays a session owned by the caller, reporting it to the caller for storage if needed. */
export function playPractice(
  hears: Hears,
  session: PracticeSession,
  saveSession: (session: PracticeSession) => void
): Talk {
  let timer: ReturnType<typeof setTimeout>

  function tell() {
    saveSession(session)
    hears.said(seen(session.table))
    clearTimeout(timer)
    const next = nextBot(session)
    if (next) timer = setTimeout(() => begin(next), next.takes)
  }
  function begin({ lifts, does }: BotMove) {
    if (!lifts) return finish(does)
    hears.lifted(lifts.who, lifts.chips)
    timer = setTimeout(() => finish(does), TAKES.liftsFor)
  }
  function finish(does: () => void) {
    does()
    tell()
  }

  timer = setTimeout(tell)
  return {
    say(say) {
      try {
        take(session, say)
      } catch (e) {
        if (!(e instanceof E.Nope)) throw e
        return hears.refused()
      }
      tell()
    },
    leave: () => clearTimeout(timer)
  }
}

interface BotMove {
  takes: number
  does: () => void
  /** What it takes up first, for you to see. */
  lifts?: { who: string; chips: E.Chips }
}

/** What a bot does next, if it's up to one. */
function nextBot(session: PracticeSession): BotMove | undefined {
  const { table } = session
  const { hand } = table
  if (!hand || hand.over) return
  if (hand.due) {
    if (table.dealer === YOU) return
    const first = hand.street === 0
    const takes = hand.faceUp ? TAKES.dealFaceUp : TAKES.deal
    return {
      takes: first ? TAKES.dealFirst : takes,
      does: () => E.nextCard(table)
    }
  }
  if (hand.street === 0) {
    const seat = hand.seats.find(s => s.id !== YOU && !s.pick)
    const isFirst = hand.seats.every(s => s.id === YOU || !s.pick)
    return (
      seat && {
        takes: (isFirst ? TAKES.chooseFirst : TAKES.chooseNext) + dice(MORE),
        does: () => E.pick(table, seat.id, choose(seat.down))
      }
    )
  }
  const { id } = hand.seats[hand.turn]
  return id === YOU ? undefined : bets(session, id, hand)
}

function bets(session: PracticeSession, id: string, hand: E.Hand): BotMove {
  const { table } = session
  const when = `${hand.no} ${hand.n}`
  if (session.wants?.when !== when) {
    // It gets the same view as a person, so it can't see what's hidden.
    const view = E.view(table, id, () => true)
    const move = decide(view, id, STYLES[BOTS.indexOf(id)], dice)
    session.wants = { when, move }
  }
  const { move, change } = carry(table, id, session.wants.move)
  if (change)
    return {
      takes: TAKES.change,
      does: () => E.swap(table, id, change.k, change.who)
    }
  return {
    takes: TAKES.act + dice(MORE),
    does: () => E.act(table, id, move),
    lifts: move.k === 'raise' ? { who: id, chips: move.c! } : undefined
  }
}

function take(session: PracticeSession, say: Say) {
  const { table } = session
  const { hand } = table
  switch (say.t) {
    case 'deal':
      return E.playing(table)
        ? E.nextCard(table)
        : E.deal(table, dice, 0, table.dealer ?? YOU)
    case 'pick':
      return E.pick(table, YOU, say.cards)
    case 'act':
      if (say.no !== hand?.no || say.n !== hand.n) throw new E.Nope('late')
      return E.act(table, YOU, say.move)
    case 'stack':
      return E.stackWinnings(table, YOU)
    case 'exchange':
      session.table = exchange(table, say)
      return
    case 'lend':
      return E.lend(table, YOU, say.to, say.c, say.fromWon !== undefined)
    case 'start over':
      Object.assign(session, newPracticeSession())
  }
}

/** A quote is for these chips with this holder. All its single swaps count together, or none do. */
function exchange(table: E.Table, say: Exchange): E.Table {
  const fromWon = say.fromWon
  const won = fromWon !== undefined
  if (fromWon !== undefined && (table.hand?.no !== fromWon || !table.hand.over))
    throw new E.Nope('late')
  const own = won ? E.player(table, YOU).has : E.stacks(table, YOU)
  const pile = say.with === 'pot'
  if (pile && !E.playing(table)) throw new E.Nope('late')
  const has = pile ? E.loosePile(table.hand!) : E.stacks(table, say.with)
  // The engine may allow the paid chips as a last resort when nobody can make the change.
  const plan =
    planExchange(say.c, has, own, say.back) ??
    (pile ? planExchange(say.c, table.hand!.pot, own, say.back) : null)
  if (!plan) throw new E.Nope('late')

  const next = structuredClone(table)
  const left = E.plus(E.player(next, YOU).has, say.c, -1)
  for (const k of plan.by) E.swap(next, YOU, k, say.with, won, true)
  const back = E.plus(E.player(next, YOU).has, left, -1)
  if (!back.every((n, i) => n === say.back[i])) throw new E.Nope('late')
  next.news = { ...next.news!, n: (table.news?.n ?? 0) + 1, c: say.c, back }
  return next
}

/** The next hand is always yours to start, so you can look at the cards as long as you like. */
function seen(table: E.Table): Said {
  const deals = E.playing(table)
    ? !!table.hand!.due && table.dealer === YOU
    : table.players.filter(p => p.chips).length > 1
  return structuredClone({
    ...E.view(table, YOU, () => true),
    dealer: table.dealer ?? YOU,
    me: YOU,
    deal: deals
  })
}
