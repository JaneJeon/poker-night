import type { Chips } from './engine.ts'

export interface ExchangePlan {
  get: Chips
  by: number[]
}

// The same rules run in the engine and in the legacy page, which embeds this function as text.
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
  // Replay the same single swaps the room will take, using the chips left after each swap.
  function planExchange(
    c: Chips,
    has: Chips,
    own: Chips,
    wanted?: Chips
  ): ExchangePlan | null {
    if (c.filter(n => n).length !== 1 || !hasChips(own, c)) return null
    const [k, r, w] = c
    const left = plus(own, c, -1)
    const choices: ExchangePlan[] = []
    const times = (k: number, n: number) => Array(n).fill(k) as number[]
    const tryPlan = (by: number[]) => {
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
    const short = (get: Chips) =>
      Math.min(...get.map((n, i) => (n ? left[i] / [4, 8, 20][i] : 9)))
    // The player may already have chosen a return. Only offer that exact mix again.
    const matching = wanted
      ? choices.filter(p => p.get.every((n, i) => n === wanted[i]))
      : choices
    return matching.sort((a, b) => short(a.get) - short(b.get))[0] ?? null
  }

  return { SWAPS, gives, planExchange }
}

export const { SWAPS, gives, planExchange } = exchangeRules()
