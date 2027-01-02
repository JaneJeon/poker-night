// What you could say right now with a button.
import type { Payment } from './wager.ts'
import type { Chips } from '../../engine.ts'

/** `n` counts chips, and `name` is somebody at the table. */
export type Saying =
  | { is: 'deal' }
  | { is: 'next hand' }
  | { is: 'start over' }
  | { is: 'show these two' }
  | { is: 'fold' }
  | { is: 'check' }
  | { is: 'call'; n: number }
  | { is: 'bet'; n: number; max?: true }
  /** The highest bet so far, and what yours comes to. */
  | { is: 'raise'; from: number; to: number; max?: true }
  | { is: 'all in'; n: number }
  /** Without a name it's with the pile. */
  | { is: 'exchange'; name?: string; give: Chips; get: Chips }
  | { is: 'lend'; n: number }
  | { is: 'go on without'; name: string }
  /** The second tap says what becomes of the hand of whoever is away. */
  | { is: 'check for'; name: string }
  | { is: 'fold for'; name: string }

export interface TableButton {
  says: Saying
  /** Folding at the left, what goes on in the middle, the legal cap at the right when exactly payable. A long sentence that stands alone takes the whole bar. */
  side: 'left' | 'middle' | 'right' | 'whole'
  /** If it takes a while it returns a promise, and the button stays down until that's kept. */
  onPress: () => void | Promise<void>
  payment?: Payment
  onPressChange?: (pressed: boolean) => void
}

/** Laying out chips changes what the main button says. It's still the button that stood there. */
const BETTING: Saying['is'][] = ['check', 'call', 'bet', 'raise', 'all in']

/** Two buttons with the same place are one that has changed its words. With another place, a new one has come. */
export const placeOf = ({ says, side }: TableButton) =>
  `${side} ${BETTING.includes(says.is) ? 'betting' : says.is}`
