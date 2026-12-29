// The practice table: the real rules and three bots, all inside the page.
import { carry, choose, decide, STYLES } from '../../bot.ts'
import * as E from '../../engine.ts'
import {
  currentStackSource,
  restoreStackGeneration,
  storedStackLayout,
  transferAtGeneration
} from '../../room-stacks.ts'
import type { Said } from '../things/said.ts'
import type { Hears, Say, Talk } from './talk.ts'
import { localExchange } from './local-exchange.ts'

const YOU = 'you'
const BOTS = ['1', '2', '3']
const STORAGE = 'react-practice-v1'
interface PracticeSave {
  table: E.Table
  stackGeneration: number
  stackBasis?: string
  /** What the bot whose turn it is wants. It doesn't rethink after making change. */
  wants: { turn: string; move: E.Move } | null
}
let onlyHere: string | null = null
let generation = 0

// Older practice pages preserve unknown save fields. A marker is evidence of the
// columns only while the saved decision and holdings still describe that write.
function stackBasis(t: E.Table) {
  return JSON.stringify([
    t.hand?.no,
    t.hand?.n,
    t.hand?.street,
    t.hand?.over?.stacked,
    t.news?.n,
    t.players.map(p => [p.id, p.has, p.columns])
  ])
}
function nextGeneration(previous?: number) {
  const now = Date.now()
  return previous !== undefined &&
    Number.isSafeInteger(previous) &&
    previous < Number.MAX_SAFE_INTEGER
    ? Math.max(now, previous + 1)
    : now
}
function fresh(stackGeneration = nextGeneration()): PracticeSave {
  const table = E.newTable()
  E.sit(table, YOU, '~me')
  for (const id of BOTS) E.sit(table, id, `~${id}`)
  return { table, wants: null, stackGeneration }
}
function load(): PracticeSave {
  try {
    const saved = JSON.parse(
      onlyHere ?? localStorage.getItem(STORAGE) ?? 'null'
    ) as PracticeSave | null
    if (
      saved &&
      saved.table.players.map(p => p.id).join() === [YOU, ...BOTS].join()
    ) {
      // Reject an unreadable table from an incomplete or invalid saved value.
      const marker =
        saved.stackBasis === stackBasis(saved.table)
          ? saved.stackGeneration
          : undefined
      saved.stackGeneration = restoreStackGeneration(
        saved.table,
        marker,
        nextGeneration(saved.stackGeneration)
      )
      saved.table = storedStackLayout(saved.table)
      seen(saved.table, saved.stackGeneration)
      return saved
    }
  } catch {
    // Storage may be blocked, or its contents may no longer be readable.
  }
  return fresh()
}
function save(session: PracticeSave) {
  const table = storedStackLayout(session.table)
  const text = JSON.stringify({
    ...session,
    table,
    stackBasis: stackBasis(table)
  })
  try {
    localStorage.setItem(STORAGE, text)
    onlyHere = null
  } catch {
    onlyHere = text
  }
}

/** Start over is a new set of chips and cards. Pending acts at the old table cannot write it back. */
export function resetPractice() {
  generation++
  save(fresh(nextGeneration(load().stackGeneration)))
}

/** The explicit way out folds your cards when you are still needed, just as in a room. */
export function leavePractice() {
  generation++
  const session = load()
  E.quit(session.table, YOU)
  save(session)
}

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
  const session = load()
  const { table } = session
  const joined = ++generation
  let left = false
  let timer: ReturnType<typeof setTimeout>
  const active = () => !left && joined === generation

  const tell = () => {
    if (!active()) return
    clearTimeout(timer)
    const bot = nextBot()
    save(session)
    hears.said(seen(table, session.stackGeneration))
    if (bot) timer = setTimeout(() => attempt(bot.does), bot.takes)
  }
  const attempt = (act: () => void, refused?: (why: string) => void) => {
    if (!active()) return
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
    if (session.wants?.turn !== turn) {
      const view = E.view(table, id, () => true)
      const style = STYLES[BOTS.indexOf(id)]
      session.wants = { turn, move: decide(view, id, style, dice) }
    }
    const { move, change } = carry(table, id, session.wants.move)
    return change
      ? {
          takes: TAKES.change,
          does: () => void E.swap(table, id, change.k, change.who)
        }
      : { takes: TAKES.act + dice(1200), does: () => E.act(table, id, move) }
  }

  timer = setTimeout(tell)
  return {
    say: say => {
      let accepted = true
      attempt(
        () => take(session, say),
        why => {
          accepted = false
          hears.refused(why, say)
        }
      )
      if (active() && accepted) hears.accepted?.(say)
    },
    show: () => {}, // nobody else is looking
    leave() {
      left = true
      clearTimeout(timer)
    }
  }
}

function take({ table, stackGeneration }: PracticeSave, say: Say) {
  switch (say.t) {
    case 'deal':
      return E.playing(table) ? E.nextCard(table) : deal(table)
    case 'pick':
      return E.pick(table, YOU, say.cards)
    case 'act':
      if (
        !currentStackSource(
          'source' in say.move ? say.move.source : undefined,
          stackGeneration
        ) ||
        say.no !== table.hand?.no ||
        say.n !== table.hand?.n
      )
        throw new E.Nope('late')
      return E.act(table, YOU, say.move)
    case 'stack':
      if (say.no !== table.hand?.no) throw new E.Nope('late')
      return E.stackWinnings(table, YOU)
    case 'exchange':
      return localExchange(table, YOU, say, undefined, stackGeneration)
    case 'swap':
    case 'lend':
      return transferAtGeneration(table, YOU, say, stackGeneration)
  }
}
/** Here you can always start the next hand, so that nobody waits for a bot. */
const deal = (table: E.Table) => E.deal(table, dice, 0, keeper(table))
const keeper = (table: E.Table) => table.dealer ?? YOU

function seen(table: E.Table, stackGeneration: number): Said {
  const deals = E.playing(table)
    ? !!table.hand!.due && table.dealer === YOU
    : table.players.filter(p => p.chips).length > 1
  return structuredClone({
    ...E.view(table, YOU, () => true),
    stackGeneration,
    dealer: keeper(table),
    me: YOU,
    exchangeSeq: table.exchanges?.[YOU]?.seq ?? 0,
    deal: deals,
    skipIn: {}
  })
}
