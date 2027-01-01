// Representative practice states reached through real acts at one table.
import { choose } from '../src/bot.ts'
import * as E from '../src/engine.ts'
import {
  newPracticeSession,
  type PracticeSession
} from '../src/app/talk/practice.ts'

const YOU = 'me'

export type TableMoment =
  | 'before deal'
  | 'four to pick'
  | 'check'
  | 'call'
  | 'raised call'
  | 'result'
  | 'bot won'

// A fixed shuffle for this synthetic hand. Once a player acts in the story,
// practice continues with its normal bots and randomness.
function seeded(seed: number): E.Rng {
  return below => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed % below
  }
}

function turn(table: E.Table) {
  const hand = table.hand!
  const seat = hand.seats[hand.turn]
  if (!seat || hand.due || hand.over)
    throw Error('Table scene expected another betting turn.')
  return seat.id
}

function act(table: E.Table, move: E.Move) {
  E.act(table, turn(table), move)
}

function untilMyTurn(table: E.Table, move: E.Move) {
  while (turn(table) !== YOU) act(table, move)
}

function checkRound(table: E.Table) {
  while (!table.hand!.due && !table.hand!.over) act(table, { k: 'check' })
}

/** A bot wins a showdown, with the old result left on the table to read. */
function botWon(): PracticeSession {
  const session = newPracticeSession()
  const { table } = session
  E.deal(table, seeded(45), 0, YOU)
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, choose(seat.down))
  for (let round = 0; round < 3; round++) {
    E.nextCard(table)
    checkRound(table)
  }
  const over = table.hand?.over
  if (!over?.showdown || over.win === YOU)
    throw Error('The bot won scene needs a bot to win at showdown.')
  return session
}

export function tableScenes(): Record<TableMoment, PracticeSession> {
  const session = newPracticeSession()
  const table = session.table
  const beforeDeal = structuredClone(session)
  E.deal(table, seeded(42), 0, YOU)
  for (const seat of table.hand!.seats)
    if (seat.id !== YOU) E.pick(table, seat.id, choose(seat.down))
  const fourToPick = structuredClone(session)

  const mine = table.hand!.seats.find(seat => seat.id === YOU)!
  E.pick(table, YOU, mine.down.slice(0, 2))
  E.nextCard(table)
  checkRound(table)
  E.nextCard(table)

  // The second round begins with a bot ahead of us. On one branch they
  // all check. On the other, the first opens at four and the last raises.
  const roundTwo = structuredClone(session)
  untilMyTurn(table, { k: 'check' })
  const check = structuredClone(session)

  const betting = roundTwo.table
  if (turn(betting) === YOU)
    throw Error('The call scene needs a bot to open before the player.')
  act(betting, { k: 'raise', to: 4 })
  untilMyTurn(betting, { k: 'call' })
  const call = structuredClone(roundTwo)
  act(betting, { k: 'call' })
  act(betting, { k: 'raise', to: 12 })
  untilMyTurn(betting, { k: 'call' })
  const raisedCall = structuredClone(roundTwo)

  act(betting, { k: 'call' })
  E.nextCard(betting)
  checkRound(betting)
  if (!betting.hand?.over?.showdown)
    throw Error('The result scene needs the hands to have been compared.')
  const result = structuredClone(roundTwo)

  return {
    'before deal': beforeDeal,
    'four to pick': fourToPick,
    check,
    call,
    'raised call': raisedCall,
    result,
    'bot won': botWon()
  }
}

/** Stable property order, so identical starting game data compares byte for byte. */
export function sceneData(session: PracticeSession): string {
  return JSON.stringify(
    session,
    (_key, value: unknown) => {
      if (!value || typeof value !== 'object' || Array.isArray(value))
        return value
      const record = value as Record<string, unknown>
      return Object.fromEntries(
        Object.keys(record)
          .sort()
          .map(key => [key, record[key]])
      )
    },
    2
  )
}
