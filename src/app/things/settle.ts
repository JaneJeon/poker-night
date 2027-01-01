// Moves things to where the table says they lie. This and your own hand (hand.ts) are the only two that can move anything.
import { flow } from './flow.ts'
import { beside, homeward, isBeside } from './home.ts'
import { listed, type Act } from './moves.ts'
import { at, type Place } from './place.ts'
import { chipsSaid, isYourTurn, type Said } from './said.ts'
import { settleCards } from './settle-cards.ts'
import {
  changed,
  chipsIn,
  isChip,
  KINDS,
  type Chip,
  type Thing,
  type Things
} from './thing.ts'

export interface Moved {
  id: string
  from: Place
  to: Place
}
export interface Settled {
  act: Act
  things: Things
  moved: Moved[]
  /** Moves the model doesn't know. The table is still put right, but it's a fault, and a test fails on it. */
  faults: Moved[]
}

export function settle(
  things: Things,
  table: Said,
  act: Act,
  carried?: ReadonlySet<string>
): Settled {
  const next = new Map<string, Thing>([
    ...settleChips(things, table, act, carried),
    ...settleCards(things, table, act)
  ])
  const moved = movedBetween(things, next)
  return {
    act,
    things: changed(things, next),
    moved,
    faults: moved.filter(m => !listed(m.from, m.to, act))
  }
}

/** What happens when the table changes: usually one thing. But if it needs chips that somebody holds or hasn't stacked yet, those go onto
 * their stacks first. And when your turn is over, what still lies on your cloth goes back. */
export function happen(
  things: Things,
  table: Said,
  act: Act,
  carried?: ReadonlySet<string>,
  returnCloth = false
): Settled[] {
  const before: Settled[] = []
  let done = settle(things, table, act, carried)
  // A move may be legal for chips already released, but a different act cannot spend coins still in your hand.
  const taken = done.moved.filter(
    m => m.from === 'fingers' && !carried?.has(m.id)
  )
  const needed = [...done.faults, ...taken].map(f => f.from).filter(isBeside)
  if (needed.length) {
    const home = goHome(things, beside(things, new Set(needed)), table)
    before.push(home)
    done = settle(home.things, table, act, carried)
  }
  const left =
    isYourTurn(table) && !returnCloth ? [] : chipsIn(done.things, 'cloth')
  if (returnCloth) left.push(...chipsIn(done.things, 'fingers'))
  const after = left.length ? [goHome(done.things, left, table)] : []
  return [...before, done, ...after]
}
function goHome(things: Things, chips: readonly Chip[], table: Said): Settled {
  const next = homeward(things, chips, table.me)
  const moved = movedBetween(things, new Map(next.map(t => [t.id, t])))
  return { act: 'home', things: next, moved, faults: [] }
}

/** What went from one place or spot to another. The top card of the deck is the first to leave it. */
export const movedBetween = (
  things: Things,
  next: ReadonlyMap<string, Thing>
): Moved[] =>
  [...things]
    .sort((a, b) => leaves(a) - leaves(b))
    .flatMap(t => {
      const now = next.get(t.id)
      return now && (now.place !== t.place || now.spot !== t.spot)
        ? [{ id: t.id, from: t.place, to: now.place }]
        : []
    })

const leaves = (t: Thing) => (t.place === 'deck' ? -t.spot : 1)

function settleChips(
  things: Things,
  table: Said,
  act: Act,
  carried?: ReadonlySet<string>
) {
  const next = new Map<string, Chip>()
  const said = chipsSaid(table, things, act)
  KINDS.forEach((kind, colour) => {
    const chips = things.filter(isChip).filter(c => c.kind === kind)
    const want = new Map([...said].map(([p, c]) => [p, c[colour]]))
    for (const c of flow(chips, want, act, table.me, carried)) next.set(c.id, c)
    if (act === 'tidy') level(chips, next)
  })
  return next
}

/** At the deal everyone's stacks are made level: full ones first, one short one last. */
function level(chips: Chip[], next: Map<string, Chip>) {
  const now = chips.map(c => next.get(c.id) ?? c)
  for (const p of new Set(now.map(c => c.place)))
    if (at(p) === 'stacks')
      now
        .filter(c => c.place === p)
        .sort((a, b) => a.spot - b.spot)
        .forEach((c, spot) => {
          if (c.spot !== spot) next.set(c.id, { ...c, spot })
        })
}
