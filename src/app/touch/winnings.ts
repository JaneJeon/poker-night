import { homeward } from '../things/home.ts'
import { chipsIn, isChip } from '../things/thing.ts'
import { take } from '../things/hand.ts'
import type { Hand } from '../state/grip.ts'
import type { Hands } from './touch.ts'

const GOES_TO_STACKS = 260

/** A tap collects the heap. A pull carries the touched chip itself and stacks the rest. */
export function collect(
  { table, say }: Pick<Hands, 'table' | 'say'>,
  grip: Extract<Hand['grip'], { is: 'won' }>,
  carry = false
) {
  const { store } = table
  const { things, table: said } = store.getState()
  const me = said!.me!
  const heap = chipsIn(things, `won:${me}`)
  const chip = heap.find(c => c.id === grip.id)
  if (!chip || said?.hand?.no !== grip.no)
    return store.setState({ hand: null, target: null })
  if (carry) {
    const others = homeward(
      things,
      heap.filter(c => c.id !== chip.id),
      me
    )
    table.move(others, GOES_TO_STACKS)
    // Give the carried chip a home on the top of its new stack, but it travels straight from the heap into the hand.
    const stacked = homeward(others, [chip], me)
    const raised = stacked.filter(isChip).find(c => c.id === chip.id)!
    table.move(take(stacked, [raised]), 0)
  } else {
    table.move(homeward(things, heap, me), GOES_TO_STACKS, {
      hand: null,
      target: null
    })
  }
  say({ t: 'stack', no: grip.no })
}
