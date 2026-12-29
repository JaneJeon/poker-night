import type { Act } from '../things/moves.ts'
import type { Said } from '../things/said.ts'

/** One thing that happens at the table. */
export interface Step {
  act: Act
  explicitExchange?: boolean
  /** How the table is once it has happened. */
  table: Said
  /** Something is still going on, so nobody is asked for anything. */
  quiet: boolean
  /** How long everyone gets to take it in once everything has landed, in milliseconds. */
  read: number
}
export const step = (act: Act, table: Said, read: number): Step => ({
  act,
  read,
  quiet: true,
  table: { ...table, options: null, pay: null, deal: false, skipIn: {} }
})
