import { useState, type ReactNode } from 'react'
import { expect } from 'storybook/test'
import type { StoryContext } from '@storybook/react-vite'
import { WordsContext, wordsIn } from '../src/app/table/words.ts'
import type { Language, Words } from '../src/app/words/words.ts'

type ExampleContent = (
  words: Words,
  change: (language: Language) => void
) => ReactNode

export function BothLanguages({ children }: { children: ExampleContent }) {
  return (['en', 'ko'] as const).map(language => (
    <Example key={language} initial={language}>
      {children}
    </Example>
  ))
}

function Example({
  initial,
  children
}: {
  initial: Language
  children: ExampleContent
}) {
  const [language, change] = useState(initial)
  const words = wordsIn(language)
  return (
    <WordsContext value={words}>
      <section style={{ paddingBlock: 16 }} lang={language}>
        {children(words, change)}
      </section>
    </WordsContext>
  )
}

export const idle = () => undefined
export const waiting = () => new Promise<void>(() => undefined)

type Play = Pick<StoryContext, 'canvas' | 'userEvent'>

// The language switch uses radio buttons.
function controls(canvas: Play['canvas']) {
  const radios = canvas.queryAllByRole('radio')
  return radios.length ? radios : canvas.getAllByRole('button')
}

function inLanguage(canvas: Play['canvas'], language: Language) {
  return controls(canvas).filter(
    button => button.closest('section')?.lang === language
  )
}

export function hoverLanguage(language: Language) {
  return async ({ canvas, userEvent }: Play) => {
    // End on the first control in this language for the saved picture.
    for (const button of inLanguage(canvas, language).reverse()) {
      await userEvent.hover(button)
      await expect(button).toHaveAttribute('data-hovered')
    }
  }
}

export function focusLanguage(language: Language) {
  return async ({ canvas, userEvent }: Play) => {
    const localized = inLanguage(canvas, language)
    const button =
      localized.find(
        button => button.getAttribute('aria-checked') === 'true'
      ) ?? localized[0]
    await userEvent.tab()
    // Keep keyboard modality and focus the selected radio or first button.
    button.focus()
    await expect(button).toHaveFocus()
    await expect(button).toHaveAttribute('data-focus-visible')
    await expect(getComputedStyle(button).outlineStyle).toBe('solid')
  }
}

export function pressLanguage(language: Language) {
  return async ({ canvas, userEvent }: Play) => {
    const button = inLanguage(canvas, language)[0]
    await userEvent.pointer({ keys: '[MouseLeft>]', target: button })
    await expect(button).toHaveAttribute('data-pressed')
  }
}

export const hover = hoverLanguage('en')
export const focus = focusLanguage('en')
export const press = pressLanguage('en')

export async function pending({ canvas, userEvent }: Play) {
  for (const button of controls(canvas)) {
    await userEvent.click(button)
    await expect(button).toHaveAttribute('data-pending')
  }
}
