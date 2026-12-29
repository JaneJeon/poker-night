// What people see over many random evenings, for tests that check something at every moment.
import { evening } from '../../src/app/situations/evening.ts'
import type { Said } from '../../src/app/things/said.ts'

/** Every moment of forty evenings with two, three and four people, as each of them sees it. */
export const SEEN: Said[] = Array.from(
  { length: 40 },
  (_, seed) => seed
).flatMap(seed => {
  const people = 2 + (seed % 3)
  const ids = Array.from({ length: people }, (_, i) => `p${i}`)
  const moments = [...evening({ seed, people, hands: 5 })]
  return moments.flatMap(moment => ids.map(me => moment(me)))
})
