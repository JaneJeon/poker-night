import { expect, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import {
  BothLanguages,
  idle,
  waiting,
  hover,
  focus,
  press,
  pending
} from '../../../.storybook/controls.tsx'
import { Buttons } from '../table/Buttons.tsx'
import { Button } from './Button.tsx'

import '../room/door.css'

const meta = preview.meta({
  title: 'Controls/Button',
  component: Button,
  args: { children: null, look: 'goes on', onPress: idle },
  render: props => (
    <BothLanguages>
      {({ room }) => (
        <div
          className="door-questions"
          style={{ margin: 'auto', paddingInline: 16 }}
        >
          <Button {...props}>{room.sitDown}</Button>
        </div>
      )}
    </BothLanguages>
  )
})

export const AtTheTable = meta.story({
  render: () => (
    <BothLanguages>
      {() => (
        <div className="bar">
          <Buttons
            isWaiting={false}
            buttons={[
              { side: 'left', says: { is: 'fold' }, onPress: idle },
              { side: 'middle', says: { is: 'call', n: 4 }, onPress: idle },
              { side: 'right', says: { is: 'all in', n: 295 }, onPress: idle }
            ]}
          />
        </div>
      )}
    </BothLanguages>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready
    for (const button of canvas.getAllByRole('button')) {
      await waitFor(() => expect(button).toBeEnabled())
      const style = getComputedStyle(button)
      await expect(
        new Set([
          style.borderTopColor,
          style.borderBottomColor,
          style.borderLeftColor,
          style.borderRightColor
        ]).size
      ).toBe(1)
      const { width, height } = button.getBoundingClientRect()
      await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
      await expect(parseFloat(style.borderTopWidth)).toBeGreaterThan(0)
    }
  }
})
export const Rest = meta.story({})
export const Hover = meta.story({ play: hover })
export const KeyboardFocus = meta.story({ play: focus })
export const Pressed = meta.story({ play: press })
export const Pending = meta.story({ args: { onPress: waiting }, play: pending })
export const Disabled = meta.story({
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button'))
      await expect(button).toBeDisabled()
  }
})
