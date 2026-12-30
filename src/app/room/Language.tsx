import { ToggleButton } from 'react-aria-components/ToggleButton'
import { ToggleButtonGroup } from 'react-aria-components/ToggleButtonGroup'
import type { Language } from '../words/words.ts'
import './language.css'

/** Each language is called what its own readers call it, whatever the page is in. */
const NAMES: Record<Language, string> = { ko: '한국어', en: 'English' }

/** Which language you read in. It changes your screen and nobody else's. */
export function LanguageSwitch({
  language,
  onLanguage
}: {
  language: Language
  onLanguage: (language: Language) => void
}) {
  return (
    <ToggleButtonGroup
      className="languages"
      aria-label="한국어 / English"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[language]}
      onSelectionChange={keys => onLanguage([...keys][0] as Language)}
    >
      {(['ko', 'en'] as const).map(id => (
        <ToggleButton key={id} id={id} className="language" lang={id}>
          {NAMES[id]}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
