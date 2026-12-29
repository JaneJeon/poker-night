import { plus, type Chips } from '../../engine.ts'
import {
  addStacks,
  checkedSource,
  chooseStacks,
  countAt,
  packed,
  removeStacks,
  sourceFor,
  stackLayout,
  type StackLayout,
  type StackSource,
  type StackTake
} from '../../stack-layout.ts'
import type { Glimpse } from '../../wire.ts'
import { newsMoment } from '../../glimpse.ts'
import type { Act } from './moves.ts'
import type { ChipPlace } from './place.ts'
import { personOf, wonBy, type Said } from './said.ts'
import {
  HIGH,
  KINDS,
  chipsIn,
  changed,
  isChip,
  type Chip,
  type Things
} from './thing.ts'

const KEYS = ['k', 'r', 'w'] as const
export const columnKey = (kind: Chip['kind'], spot: number) =>
  `${KEYS[KINDS.indexOf(kind)]}${Math.floor(spot / HIGH)}`

/** A generation is required to use a verified column. Older views have only denomination totals. */
export const stackEpoch = (table: Said | null) =>
  table?.stackSources && Number.isSafeInteger(table.stackGeneration)
    ? table.stackGeneration!
    : null
export const epochChanged = (old: Said | null, now: Said) =>
  !!old && stackEpoch(old) !== stackEpoch(now)

export function columnsFor(table: Said, who: string): StackLayout | null {
  const p = personOf(table, who)
  if (!p || stackEpoch(table) === null || !p.columns) return null
  return stackLayout(plus(p.has, wonBy(table, who), -1), p.columns)
}

/** A column contains its bottom n chip spots; an empty column remains empty. */
const occupied = (row: readonly number[]) =>
  row.flatMap((n, i) =>
    Array.from({ length: n }, (_, level) => i * HIGH + level)
  )

export function stackPlaces(table: Said, colour: number, act: Act) {
  const out = new Map<ChipPlace, readonly number[]>()
  for (const p of table.players) {
    const layout = columnsFor(table, p.id)
    if (layout)
      out.set(
        `stacks:${p.id}`,
        occupied((act === 'tidy' ? packed(p.has) : layout)[colour])
      )
  }
  return out
}

/** Source selection comes from the local chips' actual home spots. The server owns the rest of the allocation. */
export function stackSource(
  table: Said,
  selected: readonly Chip[],
  total: Chips,
  fromWon = false
): StackSource | undefined | null {
  const who = table.me
  if (!who || stackEpoch(table) === null) return undefined
  const original = columnsFor(table, who)
  const layout =
    fromWon && !table.hand?.over?.stacked?.includes(who)
      ? packed(personOf(table, who)!.has)
      : original
  if (!layout) return null
  const take: StackTake = {}
  for (const c of selected) {
    const home = c.from ?? (c.place === `stacks:${who}` ? c.spot : null)
    if (home === null) return null
    const col = columnKey(c.kind, home)
    if (home % HIGH >= countAt(layout, col)) return null
    take[col] = (take[col] ?? 0) + 1
  }
  const all = chooseStacks(layout, total, take)
  return all ? sourceFor(layout, all, stackEpoch(table)!) : null
}

/** On a capable table a source-free old glimpse is unknown, not permission to guess another stack. */
export function liftedFrom(
  table: Said,
  who: string,
  g: Extract<Glimpse, { held: Chips }>
): StackTake | null {
  if (stackEpoch(table) === null) return null
  const layout = columnsFor(table, who)
  if (
    !layout ||
    g.generation !== table.stackGeneration ||
    !g.source ||
    'take' in g.source ||
    !g.from ||
    !Number.isSafeInteger(g.atNews) ||
    g.atNews! > newsMoment(table)
  )
    return null
  return checkedSource(layout, g.held, { take: g.source, from: g.from })
}

export function columnChanges(
  was: Said | null,
  now: Said,
  who: string,
  col: string
) {
  const before = was && columnsFor(was, who)
  const after = columnsFor(now, who)
  return !!before && !!after && countAt(before, col) !== countAt(after, col)
}

/** During an intermediate paced act the layout follows the same stack allocations as the engine. */
export function changedColumns(
  table: Said,
  who: string,
  give: Chips,
  get: Chips,
  source?: StackTake
) {
  const layout = columnsFor(table, who)
  if (!layout) return {}
  const take = source ?? chooseStacks(layout, give)
  return take ? { columns: addStacks(removeStacks(layout, take), get) } : {}
}

export const unsaidChips = (things: Things) => [
  ...chipsIn(things, 'fingers'),
  ...chipsIn(things, 'cloth')
]

/** When a server no longer tells us the columns, reconstruct only the current denomination totals. */
export function packedThings(things: Things): Things {
  const moves = new Map<string, Chip>()
  const stacks = things
    .filter(isChip)
    .filter(c => c.place.startsWith('stacks:'))
  for (const place of new Set(stacks.map(c => c.place)))
    for (const kind of KINDS)
      stacks
        .filter(c => c.place === place && c.kind === kind)
        .sort((a, b) => a.spot - b.spot)
        .forEach((c, spot) => {
          if (c.spot !== spot) moves.set(c.id, { ...c, spot })
        })
  return changed(things, moves)
}

/** The visible chips lie at the bottom of their own column. A chip put back tops that pile,
 * while the still-unsaid chips keep their order above it. No column changes places. */
export function homePositions(things: Things, table: Said | null): Things {
  if (stackEpoch(table) === null || !table?.me) return things
  const stacks = chipsIn(things, `stacks:${table.me}`)
  const unsaid = unsaidChips(things).filter(c => c.from !== null)
  const next = new Map<string, Chip>()
  for (const kind of KINDS) {
    const visible = stacks.filter(c => c.kind === kind)
    const held = unsaid.filter(c => c.kind === kind)
    const columns = new Set([
      ...visible.map(c => Math.floor(c.spot / HIGH)),
      ...held.map(c => Math.floor(c.from! / HIGH))
    ])
    for (const col of columns) {
      const base = col * HIGH
      const on = visible
        .filter(c => Math.floor(c.spot / HIGH) === col)
        .sort((a, b) => a.spot - b.spot)
      const away = held
        .filter(c => Math.floor(c.from! / HIGH) === col)
        .sort((a, b) => a.from! - b.from!)
      on.forEach((c, i) => {
        if (c.spot !== base + i) next.set(c.id, { ...c, spot: base + i })
      })
      away.forEach((c, i) => {
        const from = base + on.length + i
        if (c.from !== from) next.set(c.id, { ...c, from })
      })
    }
  }
  return changed(things, next)
}
