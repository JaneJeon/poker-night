import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import {
  BothLanguages,
  hover,
  hoverLanguage,
  focus,
  focusLanguage,
  press,
  pressLanguage
} from '../../../.storybook/controls.tsx'
import { LanguageSwitch } from './Language.tsx'
import './title.css'

function LanguageExamples({ onCase = false }: { onCase?: boolean }) {
  return (
    <BothLanguages>
      {({ language }, change) => (
        <div
          className={onCase ? 'case' : undefined}
          style={{
            display: 'flex',
            justifyContent: 'center',
            padding: 16,
            margin: 'auto'
          }}
        >
          <LanguageSwitch language={language} onLanguage={change} />
        </div>
      )}
    </BothLanguages>
  )
}

const meta = preview.meta({
  title: 'Controls/LanguageSwitch',
  render: () => <LanguageExamples />
})

export const Rest = meta.story({})
export const Hover = meta.story({ play: hover })
export const KeyboardFocus = meta.story({ play: focus })
export const Pressed = meta.story({ play: press })
export const KoreanHover = meta.story({ play: hoverLanguage('ko') })
export const KoreanKeyboardFocus = meta.story({ play: focusLanguage('ko') })
export const KoreanPressed = meta.story({ play: pressLanguage('ko') })
export const CaseKeyboardFocus = meta.story({
  render: () => <LanguageExamples onCase />,
  play: focus
})
export const KoreanCaseKeyboardFocus = meta.story({
  render: () => <LanguageExamples onCase />,
  play: focusLanguage('ko')
})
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
