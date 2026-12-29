import type { Change, Chips } from './engine.ts'
import type { RecipientHold, StackSource } from './stack-layout.ts'

export interface ExchangePlan {
  get: Chips
  by: number[]
}

export interface ExchangeQuote {
  with: string
  c: Chips
  back: Chips
  no: number | null
  fromWon?: true
  fromBets?: true
  source?: StackSource
  recipientHold?: RecipientHold
}

// The actor and their accepted exchange count are captured with the offer.
export interface ExchangeIntent extends ExchangeQuote {
  from: string
  seq: number
}

// Present a safe change for an amount that cannot yet be paid with the right chips.
export function nextQuotedChange(
  has: Chips,
  preferred: Change | null | undefined,
  changes: readonly (Change | null)[] = []
): Change | null {
  const usable = (c: Change | null | undefined) =>
    c?.canQuote === false ? null : (c ?? null)
  return (
    usable(preferred) ??
    usable(changes[has[1] ? 1 : 0]) ??
    usable(changes[1]) ??
    usable(changes[0])
  )
}

// The same exchange rules run in the engine and both browser clients.
export function exchangeRules() {
  const SWAPS: [Chips, Chips][] = [
    [
      [1, 0, 0],
      [0, 5, 0]
    ],
    [
      [0, 1, 0],
      [0, 0, 10]
    ],
    [
      [0, 0, 10],
      [0, 1, 0]
    ],
    [
      [0, 5, 0],
      [1, 0, 0]
    ]
  ]
  const plus = (a: Chips, b: Chips, k = 1): Chips => [
    a[0] + k * b[0],
    a[1] + k * b[1],
    a[2] + k * b[2]
  ]
  const hasChips = (has: Chips, c: Chips) =>
    c.every((n, i) => Number.isInteger(n) && n >= 0 && n <= has[i])

  // A black gets as many as five reds, with the rest in whites.
  function gives(from: Chips, k: number): Chips | null {
    const r = Math.min(5, from[1])
    const get: Chips = k ? SWAPS[k][1] : [0, r, 50 - r * 10]
    return hasChips(from, get) ? get : null
  }

  // own includes the carried chips; has is the other holder's available chips.
  // Enumerate the legal exchanges before preferring the one that fills the shortest stack.
  function exchangeChoices(c: Chips, has: Chips, own: Chips): ExchangePlan[] {
    if (c.filter(n => n).length !== 1 || !hasChips(own, c)) return []
    const [k, r, w] = c
    const left = plus(own, c, -1)
    const choices: ExchangePlan[] = []
    // A carried stack is at most ten chips. Bound even a malformed request before allocating.
    const times = (k: number, n: number) =>
      n <= 10 ? (Array(n).fill(k) as number[]) : []
    const tryPlan = (by: number[]) => {
      if (!by.length) return
      let sender = own
      let holder = has
      for (const step of by) {
        const [give] = SWAPS[step]
        const get = gives(holder, step)
        if (!get || !hasChips(sender, give)) return
        sender = plus(plus(sender, give, -1), get)
        holder = plus(plus(holder, give), get, -1)
      }
      const get = plus(sender, left, -1)
      if (hasChips(has, get)) choices.push({ get, by })
    }
    if (k) {
      tryPlan(times(0, k))
      // Only a black that returned five reds can be followed by swapping one of them for whites.
      if (k === 1 && has[1] >= 5) tryPlan([0, 1])
    }
    if (r) {
      tryPlan(times(1, r))
      if (r % 5 === 0) tryPlan(times(3, r / 5))
    }
    if (w && w % 10 === 0) tryPlan(times(2, w / 10))
    return choices
  }

  function planExchange(c: Chips, has: Chips, own: Chips): ExchangePlan | null {
    const choices = exchangeChoices(c, has, own)
    const left = plus(own, c, -1)
    const short = (get: Chips) =>
      Math.min(...get.map((n, i) => (n ? left[i] / [4, 8, 20][i] : 9)))
    return choices.sort((a, b) => short(a.get) - short(b.get))[0] ?? null
  }

  return { SWAPS, gives, exchangeChoices, planExchange }
}

export const { SWAPS, gives, exchangeChoices, planExchange } = exchangeRules()
