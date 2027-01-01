import preview from '../../../.storybook/preview.tsx'
import {
  BothLanguages,
  idle,
  hover,
  hoverLanguage,
  focus,
  focusLanguage,
  press,
  pressLanguage
} from '../../../.storybook/controls.tsx'
import { IconButton } from './IconButton.tsx'

const meta = preview.meta({
  title: 'Controls/IconButton',
  render: () => (
    <BothLanguages>
      {({ room }) => (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 32 }}>
          {(['menu', 'close', 'back'] as const).map(icon => (
            <IconButton
              key={icon}
              icon={icon}
              name={room[icon]}
              onPress={idle}
            />
          ))}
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
