import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import {
  BothLanguages,
  hover,
  focus,
  press
} from '../../../.storybook/controls.tsx'
import { LanguageSwitch } from './Language.tsx'

const meta = preview.meta({
  title: 'Controls/LanguageSwitch',
  render: () => (
    <BothLanguages>
      {({ language }, change) => (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <LanguageSwitch language={language} onLanguage={change} />
        </div>
      )}
    </BothLanguages>
  )
})

export const Rest = meta.story({})
export const Hover = meta.story({ play: hover })
export const KeyboardFocus = meta.story({ play: focus })
export const Pressed = meta.story({ play: press })
export const ChangeLanguage = meta.story({
  play: async ({ canvas, userEvent }) => {
    const [korean, english] = canvas.getAllByRole('radio')
    await expect(english).toHaveAttribute('aria-checked', 'true')
    await userEvent.tab()
    await expect(korean).toHaveFocus()
    await userEvent.keyboard('[Space]')
    await expect(korean).toHaveAttribute('aria-checked', 'true')
    await expect(english).toHaveAttribute('aria-checked', 'false')
  }
})
