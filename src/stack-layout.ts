import type { Chips } from './engine.ts'

export const STACK_HEIGHT = 10
const KEYS = ['k', 'r', 'w'] as const
export type StackLayout = [number[], number[], number[]]
type StackTake = Record<string, number>
function packed(has: Chips): StackLayout {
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
const taken = (take: StackTake): Chips =>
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

export function removeStacks(
  layout: StackLayout,
  take: StackTake
): StackLayout {
  return layout.map((row, j) =>
    row.map((n, i) => n - (take[`${KEYS[j]}${i}`] ?? 0))
  ) as StackLayout
}

/** Fill existing unreserved places first, starting with the last stack. */
export function addStacks(
  layout: StackLayout,
  chips: Chips,
  reserved: StackTake = {}
): StackLayout {
  return layout.map((row, j) => {
    let left = chips[j]
    const next = [...row]
    for (let i = next.length - 1; i >= 0 && left > 0; i--) {
      // Incoming change is set beside chips their owner has already taken up.
      if (reserved[`${KEYS[j]}${i}`]) continue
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
