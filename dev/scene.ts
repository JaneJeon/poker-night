// A table where it's your turn and somebody has bet, with three simple others. It stands in for the server: `sit` is told what to do
// with every message to the page, and what it returns takes everything the page says.
import { carry, choose, decide, STYLES } from '../src/bot.ts'
import * as E from '../src/engine.ts'

type Act =
  | { t: 'hi' | 'hold' | 'look' | 'reset' | 'deal' }
  | { t: 'act'; move: E.Move }
  | { t: 'pick'; cards: number[] }
  | { t: 'swap'; k: number; with?: string; fromWon?: number }
  | { t: 'lend'; to: string; c: E.Chips; fromWon?: number }
  | { t: 'stack'; no: number }

type Message = Act & { i?: string }

const ME = 'me'
const PEOPLE: { id: string; name: string; has: E.Chips }[] = [
  { id: ME, name: '~me', has: [4, 8, 11] },
  { id: '~0', name: 'Mom', has: [3, 9, 16] },
  { id: '~1', name: 'Dad', has: [5, 9, 3] },
  { id: '~2', name: 'Sis', has: [4, 6, 34] }
]
const seats = PEOPLE.map(p => p.id)
const everyoneIsHere = () => true
const rng: E.Rng = n => Math.floor(Math.random() * n)

function deal(t: E.Table, dealer: string) {
  E.deal(t, rng, Date.now(), dealer, seats)
}

// Plays into the second round until somebody has bet and it's your turn.
function yourTurn(): E.Table {
  const t = E.newTable()
  for (const { id, name, has } of PEOPLE) {
    E.sit(t, id, name)
    const player = E.player(t, id)
    player.has = [...has]
    player.chips = E.worth(has)
  }
  deal(t, '~1')
  const hand = t.hand!
  const next = () => hand.seats[hand.turn]?.id
  for (const seat of hand.seats) E.pick(t, seat.id, choose(seat.down))
  E.nextCard(t)
  while (!hand.due) E.act(t, next(), { k: 'check' })
  E.nextCard(t)
  let bet = false
  while (next() && next() !== ME) {
    E.act(t, next(), bet ? { k: 'call' } : { k: 'raise', to: 11 })
    bet = true
  }
  return bet && next() ? t : yourTurn()
}

// One visible act: pick two, exchange a chip, or make the bet. Like practice,
// keep the original decision while a bot makes the exchanges it needs.
function otherMoves(
  t: E.Table,
  who: string,
  want: E.Move | null
): E.Move | null {
  const seat = t.hand!.seats.find(s => s.id === who)!
  if (!t.hand!.street) {
    E.pick(t, who, choose(seat.down))
    return null
  }
  want ??= decide(
    E.view(t, who, everyoneIsHere),
    who,
    STYLES[Number(who[1])],
    rng
  )
  const { move, change } = carry(t, who, want)
  if (change) {
    E.swap(t, who, change.k, change.who)
    return want
  }
  E.act(t, who, move)
  return null
}

function youDo(t: E.Table, m: Message): E.Table {
  if (m.t === 'act') E.act(t, ME, m.move)
  if (m.t === 'pick') E.pick(t, ME, m.cards)
  if (m.t === 'stack') {
    if (m.no !== t.hand?.no) throw new E.Nope('late')
    E.stackWinnings(t, ME)
  }
  if (m.t === 'swap' || m.t === 'lend') {
    const fromWon = m.fromWon !== undefined
    if (fromWon && m.fromWon !== t.hand?.no) throw new E.Nope('late')
    if (m.t === 'swap') E.swap(t, ME, m.k, m.with, fromWon)
    else E.lend(t, ME, m.to, m.c, fromWon)
  }
  if (m.t === 'deal' && E.playing(t)) E.nextCard(t)
  else if (m.t === 'deal') deal(t, ME)
  return m.t === 'reset' ? yourTurn() : t
}

// `quick`: the others don't take their time.
export function sit(tell: (text: string) => void, quick = false) {
  let t = yourTurn()
  let timer: ReturnType<typeof setTimeout> | undefined
  let got: string | null = null
  let wants: E.Move | null = null

  function show() {
    const more = {
      me: ME,
      got,
      practice: true,
      was: null,
      skipIn: {},
      deal: E.playing(t) ? !!t.hand!.due : true
    }
    tell(JSON.stringify({ ...E.view(t, ME, everyoneIsHere), ...more }))
    clearTimeout(timer)
    const hand = t.hand
    if (!hand || hand.over || hand.due) return
    const who = hand.street
      ? hand.seats[hand.turn]?.id
      : hand.seats.find(s => s.id !== ME && !s.pick)?.id
    if (!who || who === ME) return
    timer = setTimeout(
      () => {
        wants = otherMoves(t, who, wants)
        show()
      },
      quick ? 60 : hand.street ? 1500 : 700
    )
  }

  setTimeout(show, 30)
  return (said: string) => {
    const m = JSON.parse(said) as Message
    if (m.t === 'hold' || m.t === 'look') return
    if (m.t === 'hi') {
      setTimeout(() => tell('{"hi":1}'))
      return
    }
    try {
      t = youDo(t, m)
      if (m.t === 'reset') {
        clearTimeout(timer)
        wants = null
      }
      if (m.i) got = m.i
    } catch (e) {
      tell(JSON.stringify({ no: (e as Error).message }))
    }
    setTimeout(show, 60)
  }
}
