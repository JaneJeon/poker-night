import { useMemo } from 'react'
import preview from '../../../.storybook/preview.tsx'
import type { Screen } from '../layout/layout.ts'
import { moments, type MomentName } from '../situations/moments.ts'
import { createTable } from '../state/play.ts'
import { Table } from '../table/Table.tsx'

const found = moments()

/** The whole table as it lies still at one moment. */
function Still({ moment, screen }: { moment: MomentName; screen: Screen }) {
  const table = useMemo(() => {
    const still = createTable()
    still.hear(found.get(moment)!)
    return still
  }, [moment])
  return <Table table={table} screen={screen} />
}

// An iPhone 17 and a MacBook Air, without what the browser takes for itself.
const PHONE = { width: 402, height: 681 }
const LAPTOP = { width: 1470, height: 800 }

const meta = preview.meta({
  component: Still,
  args: { moment: 'before the first hand', screen: PHONE },
  globals: { viewport: { value: 'phone' } }
})
const onLaptop = (moment: MomentName) => ({
  args: { moment, screen: LAPTOP },
  globals: { viewport: { value: 'laptop' } }
})

export const BeforeTheFirstHand = meta.story()
export const FourDealt = meta.story({ args: { moment: 'four dealt' } })
export const YourTurn = meta.story({
  args: { moment: 'your turn, nothing bet' }
})
export const ABetToCall = meta.story({
  args: { moment: 'your turn, a bet to call' }
})
export const HandsCompared = meta.story({ args: { moment: 'hands compared' } })
export const EverybodyElseFolded = meta.story({
  args: { moment: 'everybody else folded' }
})
export const FourDealtOnALaptop = meta.story(onLaptop('four dealt'))
export const ABetToCallOnALaptop = meta.story(
  onLaptop('your turn, a bet to call')
)
export const HandsComparedOnALaptop = meta.story(onLaptop('hands compared'))
