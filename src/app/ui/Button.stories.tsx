import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import { Button, type ButtonProps } from './Button.tsx'
import {
  expectCentred,
  expectEdgeLikeEnds,
  expectRoomForAFinger
} from '../../../.storybook/measure.ts'

const LOOKS: ButtonProps['look'][] = ['dark', 'goes on', 'light']

/** The three looks side by side, as they stand under the cloth. */
const Three = (props: Pick<ButtonProps, 'isDisabled' | 'onPress'>) => (
  <div style={{ display: 'grid', gap: 9, padding: 16, width: 180 }}>
    {LOOKS.map(look => (
      <div key={look} style={{ height: 56, fontSize: 20 }}>
        <Button {...props} look={look}>
          Raise to 12
        </Button>
      </div>
    ))}
  </div>
)

const meta = preview.meta({
  component: Three,
  args: { onPress: () => undefined }
})

export const Rest = meta.story({
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expectCentred(button)
      await expectEdgeLikeEnds(button)
      await expectRoomForAFinger(button)
    }
  }
})

export const Pressed = meta.story({
  play: async ({ canvas, userEvent }) => {
    const [dark, goesOn, light] = canvas.getAllByRole('button')
    await userEvent.pointer([
      { keys: '[TouchA>]', target: dark },
      { keys: '[TouchB>]', target: goesOn },
      { keys: '[TouchC>]', target: light }
    ])
    for (const button of [dark, goesOn, light])
      await expect(button).toHaveAttribute('data-pressed')
  }
})

/** It was pressed, and the table hasn't answered. */
export const Waiting = meta.story({
  args: { onPress: () => new Promise(() => undefined) },
  play: async ({ canvas, userEvent }) => {
    for (const button of canvas.getAllByRole('button')) {
      await userEvent.click(button)
      await expect(button).toHaveAttribute('data-pending')
    }
  }
})

export const Disabled = meta.story({ args: { isDisabled: true } })

/** Reached with the Tab key. */
export const Focused = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    const [first] = canvas.getAllByRole('button')
    await expect(first).toHaveAttribute('data-focus-visible')
  }
})
