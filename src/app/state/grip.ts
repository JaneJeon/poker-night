// What your hand holds, and where.
import type { Point } from '../layout/spot.ts'
import type { Kind } from '../things/thing.ts'
import { isYourTurn, type Said } from '../things/said.ts'

export type Grip =
  /** Chips off one stack. On the cloth it's everything that lies there. */
  | { is: 'chips'; kind: Kind; stack: number }
  | { is: 'cloth'; kind: Kind; no: number; n: number }
  /** A chip on your won heap. Taking it stacks the rest before it is carried. */
  | { is: 'won'; id: string; no: number }
  /** One of the four you choose from. */
  | { is: 'card'; id: string }
  /** Lift the near edges of your hidden cards together. */
  | { is: 'peek'; from: number; bent?: boolean }
  /** The top card of the deck. */
  | { is: 'deck'; id: string }
  /** All your cards, to throw them in. */
  | { is: 'hand'; ids: string[] }

export interface Hand {
  pointer: number
  by: 'finger' | 'mouse'
  grip: Grip
  start: Point
  at: Point
  /** Fixed when a grip starts so rotating cannot move it to a different offer. */
  above?: number
  /** Whether it has carried what it holds anywhere yet. Until then it may be a tap. */
  moved: boolean
}

/** A fingertip hides what it touches, so chips are held above it. In pixels. */
export const aboveFinger = (height: number) =>
  Math.min(54, Math.round(height * 0.05))
export function heldAt({ by, at, grip, above = 54 }: Hand): Point {
  const raised =
    by === 'finger' &&
    (grip.is === 'chips' || grip.is === 'cloth' || grip.is === 'won')
  return { x: at.x, y: at.y - (raised ? above : 0) }
}
/** How far a card has come from where it lay. */
export const carried = ({ start, at }: Hand): Point => {
  return { x: at.x - start.x, y: at.y - start.y }
}
export const carriesCard = ({ grip }: Hand, id: string) =>
  grip.is === 'hand'
    ? grip.ids.includes(id)
    : (grip.is === 'card' || grip.is === 'deck') && grip.id === id

/** The completed hand that a carried chip came from, when it was taken from a won heap. */
export const fromWon = (hand: Hand | null) =>
  hand?.grip.is === 'won' ? hand.grip.no : undefined

/** The same unsaid bet still lies in front of you only while this turn continues. */
export function clothTurn(
  grip: Extract<Grip, { is: 'cloth' }>,
  table: Said | null
) {
  return (
    !!table &&
    isYourTurn(table) &&
    table.hand?.no === grip.no &&
    table.hand.n === grip.n
  )
}
