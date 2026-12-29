// The chips of one colour: places that have too many give to places that have too few, along the listed moves.
import { CHIP_MOVES, listed, type Act } from './moves.ts'
import { at, type ChipPlace } from './place.ts'
import { free, type Chip } from './thing.ts'

/** Yours and not said yet. The table counts these as lying in your stacks, because that's what the others know. */
export const UNSAID: ChipPlace[] = ['fingers', 'cloth']
const topFirst = (l: Chip[]) => [...l].sort((a, b) => b.spot - a.spot)

/** The chips that have to go somewhere, already lying there. `want` says how many of this colour each place should have. */
export function flow(
  chips: Chip[],
  want: Map<ChipPlace, number>,
  act: Act,
  mine: ChipPlace
): Chip[] {
  const has = (p: ChipPlace) => chips.filter(c => c.place === p)
  const spare = new Map<ChipPlace, Chip[]>([['case', topFirst(has('case'))]])
  const short = new Map<ChipPlace, number>()
  for (const p of new Set([...want.keys(), ...chips.map(c => c.place)])) {
    if (p === 'case' || UNSAID.includes(p)) continue
    // A bet is paid with what you had laid out. For anything else what you hold is left alone as long as it can be.
    const from: ChipPlace[] =
      p !== mine ? [p] : act === 'bet' ? [...UNSAID, p] : [p, ...UNSAID]
    let over = from.flatMap(has).length - (want.get(p) ?? 0)
    if (over < 0) short.set(p, -over)
    for (const q of from) {
      const l = topFirst(has(q)).slice(0, Math.max(0, over))
      if (l.length) spare.set(q, l)
      over -= l.length
    }
  }
  return pour(spare, short, chips, act)
}

function pour(
  spare: Map<ChipPlace, Chip[]>,
  short: Map<ChipPlace, number>,
  chips: Chip[],
  act: Act
) {
  const out: Chip[] = []
  const full = new Map<ChipPlace, Set<number>>()
  for (const c of chips)
    full.set(c.place, (full.get(c.place) ?? new Set()).add(c.spot))
  const move = (from: ChipPlace, to: ChipPlace, most: number) => {
    const going = spare.get(from)!.splice(0, most)
    if (!going.length) return
    for (const c of going) full.get(from)!.delete(c.spot)
    const there = full.get(to) ?? new Set<number>()
    const spots = free(there, going.length)
    full.set(to, there)
    short.set(to, (short.get(to) ?? 0) - going.length)
    // The top one goes on top again.
    going.reverse().forEach((c, i) => {
      there.add(spots[i])
      out.push({ ...c, place: to, spot: spots[i], from: null })
    })
  }
  const pairs = (ok: (from: ChipPlace, to: ChipPlace) => boolean) => {
    for (const from of [...spare.keys()].sort(caseLast))
      for (const [to, n] of [...short])
        if (n > 0 && from !== to && ok(from, to)) move(from, to, n)
  }
  for (const m of CHIP_MOVES)
    pairs((a, b) => at(a) === m.from && at(b) === m.to && listed(a, b, act))
  pairs(() => true) // no move for it: a fault, but the table has to be right
  for (const from of spare.keys())
    if (from !== 'case') move(from, 'case', Infinity)
  return out
}
const caseLast = (a: ChipPlace, b: ChipPlace) =>
  +(a === 'case') - +(b === 'case')
