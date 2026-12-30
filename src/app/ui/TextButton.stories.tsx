import preview from '../../../.storybook/preview.tsx'
import {
  BothLanguages,
  idle,
  waiting,
  hover,
  hoverLanguage,
  focus,
  focusLanguage,
  press,
  pressLanguage,
  pending
} from '../../../.storybook/controls.tsx'
import { TextButton } from './TextButton.tsx'

import '../room/door.css'

const meta = preview.meta({
  title: 'Controls/TextButton',
  component: TextButton,
  args: { children: null, onPress: idle },
  render: props => (
    <BothLanguages>
      {({ room }) => (
        <div
          className="door-questions"
          style={{ margin: 'auto', paddingInline: 16 }}
        >
          <TextButton {...props}>{room.wasHereBefore}</TextButton>
        </div>
      )}
    </BothLanguages>
  )
})

export const Rest = meta.story({})
export const Hover = meta.story({ play: hover })
export const KeyboardFocus = meta.story({ play: focus })
export const Pressed = meta.story({ play: press })
export const KoreanHover = meta.story({ play: hoverLanguage('ko') })
export const KoreanKeyboardFocus = meta.story({ play: focusLanguage('ko') })
export const KoreanPressed = meta.story({ play: pressLanguage('ko') })
export const Pending = meta.story({ args: { onPress: waiting }, play: pending })
