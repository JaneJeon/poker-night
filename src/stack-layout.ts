import type { Chips } from './engine.ts'

export const STACK_HEIGHT = 10
const KEYS = ['k', 'r', 'w'] as const
export type StackLayout = [number[], number[], number[]]
export type StackTake = Record<string, number>
/** The selected top chips and the counts at the time they were selected. */
export interface StackSource {
  take: StackTake
  from: StackTake
  generation?: number
}

export function packed(has: Chips): StackLayout {
  return has.map(n =>
    Array.from({ length: Math.ceil(n / STACK_HEIGHT) }, (_, i) =>
      Math.min(STACK_HEIGHT, n - i * STACK_HEIGHT)
    )
  ) as StackLayout
}

/** Older records know only totals. A writer that did not update the layout may also leave stale counts. */
export function stackLayout(has: Chips, known?: StackLayout): StackLayout {
  if (!Array.isArray(known) || known.length !== 3) return packed(has)
  return known.map((row, j) => {
    const cap = Math.max(256, Math.ceil(has[j] / STACK_HEIGHT))
    if (
      !Array.isArray(row) ||
      row.length > cap ||
      row.some(n => !Number.isInteger(n) || n < 0 || n > STACK_HEIGHT) ||
      row.reduce((n, m) => n + m, 0) !== has[j]
    )
      return packed(has)[j]
    return [...row]
  }) as StackLayout
}

/** Which colours cannot be recovered from an older writer's stale layout. */
export function unknownColumns(has: Chips, known?: StackLayout): number[] {
  const current = stackLayout(has, known)
  return current.flatMap((row, j) =>
    JSON.stringify(row) === JSON.stringify(known?.[j]) ? [] : [j]
  )
}

const column = (key: string) => {
  const match = /^([krw])(0|[1-9]\d*)$/.exec(key)
  return match
    ? [KEYS.indexOf(match[1] as (typeof KEYS)[number]), Number(match[2])]
    : [-1, -1]
}
export const countAt = (layout: StackLayout, key: string) => {
  const [j, i] = column(key)
  return layout[j]?.[i] ?? 0
}
export const taken = (take: StackTake): Chips =>
  KEYS.map(k =>
    Object.entries(take).reduce(
      (n, [key, count]) => n + (key[0] === k ? count : 0),
      0
    )
  ) as Chips

/** Validates selections, then takes any remainder from the last stacks first. */
export function chooseStacks(
  layout: StackLayout,
  chips: Chips,
  prefer: StackTake = {}
): StackTake | null {
  const reserved = taken(prefer)
  if (
    Object.entries(prefer).some(
      ([key, n]) => !Number.isInteger(n) || n < 1 || n > countAt(layout, key)
    ) ||
    reserved.some((n, j) => n > chips[j])
  )
    return null
  const take = { ...prefer }
  for (let j = 0; j < 3; j++) {
    let left = chips[j] - reserved[j]
    for (let i = layout[j].length - 1; i >= 0 && left > 0; i--) {
      const key = `${KEYS[j]}${i}`
      const n = Math.min(left, layout[j][i] - (take[key] ?? 0))
      if (n) take[key] = (take[key] ?? 0) + n
      left -= n
    }
    if (left) return null
  }
  return take
}

const selection = (input: unknown): input is StackTake =>
  !!input &&
  typeof input === 'object' &&
  !Array.isArray(input) &&
  Object.entries(input).every(
    ([key, n]) =>
      column(key)[0] >= 0 &&
      Number.isSafeInteger(column(key)[1]) &&
      Number.isInteger(n) &&
      n > 0 &&
      n <= STACK_HEIGHT
  )

export function sourceFor(
  layout: StackLayout,
  take: StackTake,
  generation?: number
): StackSource {
  return {
    take,
    from: Object.fromEntries(
      Object.keys(take).map(key => [key, countAt(layout, key)])
    ),
    ...(generation === undefined ? {} : { generation })
  }
}

/** An explicit source means these stacks as they stood when the player took the chips. */
export function checkedSource(
  layout: StackLayout,
  chips: Chips,
  source: unknown
): StackTake | null {
  if (source === undefined) return chooseStacks(layout, chips)
  if (!source || typeof source !== 'object') return null
  const { take, from } = source as Partial<StackSource>
  if (
    !selection(take) ||
    !selection(from) ||
    Object.keys(take).length !== Object.keys(from).length ||
    taken(take).some((n, j) => n !== chips[j]) ||
    Object.keys(take).some(key => from[key] !== countAt(layout, key))
  )
    return null
  return chooseStacks(layout, chips, take)
}

export function removeStacks(
  layout: StackLayout,
  take: StackTake
): StackLayout {
  return layout.map((row, j) =>
    row.map((n, i) => n - (take[`${KEYS[j]}${i}`] ?? 0))
  ) as StackLayout
}

/** Fill existing places first, starting with the last stack; open a new place only if none has room. */
export function addStacks(layout: StackLayout, chips: Chips): StackLayout {
  return layout.map((row, j) => {
    let left = chips[j]
    const next = [...row]
    for (let i = next.length - 1; i >= 0 && left > 0; i--) {
      const n = Math.min(left, STACK_HEIGHT - next[i])
      next[i] += n
      left -= n
    }
    while (left > 0) {
      const n = Math.min(left, STACK_HEIGHT)
      next.push(n)
      left -= n
    }
    return next
  }) as StackLayout
}

/** Keep existing places while an automatic change adds or removes some chips. */
export function resizeStacks(layout: StackLayout, has: Chips): StackLayout {
  const before = layout.map(row => row.reduce((n, m) => n + m, 0))
  const remove = has.map((n, j) => Math.max(0, before[j] - n)) as Chips
  const add = has.map((n, j) => Math.max(0, n - before[j])) as Chips
  return addStacks(removeStacks(layout, chooseStacks(layout, remove)!), add)
}

/** A visible recipient's gesture is only a preference for choosing equally valid chip places. */
export interface RecipientHold extends StackSource {
  no: number
  n: number
  v?: number
  atNews: number
}

/** An unverified or obsolete hint must not affect the placement of an exchange. */
export function recipientAvoid(
  layout: StackLayout,
  hint: unknown,
  generation: number | undefined,
  no: number,
  n: number,
  v: number,
  news: number
): StackTake | undefined {
  if (!hint || typeof hint !== 'object') return
  const seen = hint as Partial<RecipientHold>
  if (
    generation === undefined ||
    seen.generation !== generation ||
    seen.no !== no ||
    seen.n !== n ||
    seen.atNews !== news ||
    (seen.v !== undefined && seen.v !== v) ||
    !selection(seen.take)
  )
    return
  return checkedSource(layout, taken(seen.take), seen) ?? undefined
}

/** Prefer completely untouched supply for each colour; otherwise count that colour as usual. */
export function chooseExchangeStacks(
  layout: StackLayout,
  chips: Chips,
  avoid?: StackTake
): StackTake | null {
  if (!avoid || !Object.keys(avoid).length) return chooseStacks(layout, chips)
  const prefer: StackTake = {}
  for (let j = 0; j < 3; j++) {
    let left = chips[j]
    const untouched: StackTake = {}
    for (let i = layout[j].length - 1; i >= 0 && left > 0; i--) {
      const key = `${KEYS[j]}${i}`
      if (avoid[key]) continue
      const count = Math.min(left, layout[j][i])
      if (count) untouched[key] = count
      left -= count
    }
    if (!left) Object.assign(prefer, untouched)
  }
  return chooseStacks(layout, chips, prefer)
}
