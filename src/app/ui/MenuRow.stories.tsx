import type { CSSProperties } from 'react'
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
import { MenuRow } from './MenuRow.tsx'
import '../room/menu.css'

const meta = preview.meta({
  title: 'Controls/MenuRow',
  component: MenuRow,
  args: { children: null, onPress: idle },
  render: ({ onPress }) => (
    <BothLanguages>
      {({ room, you }) => (
        <div
          className="menu-sheet"
          style={{ '--sheet-padding': '10px', margin: 'auto' } as CSSProperties}
        >
          <div className="group" style={{ width: '100%' }}>
            <MenuRow onPress={onPress}>{room.sendLink}</MenuRow>
            <MenuRow onPress={onPress} about={you}>
              {room.notMe}
            </MenuRow>
            <MenuRow onPress={onPress} costs>
              {room.foldAndLeave}
            </MenuRow>
          </div>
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
