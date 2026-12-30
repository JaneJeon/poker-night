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

export async function hover({ canvas, userEvent }: Play) {
  for (const button of controls(canvas).reverse()) {
    await userEvent.hover(button)
    await expect(button).toHaveAttribute('data-hovered')
  }
}
export async function focus({ canvas, userEvent }: Play) {
  await userEvent.tab()
  const first = controls(canvas)[0]
  await expect(first).toHaveFocus()
  await expect(first).toHaveAttribute('data-focus-visible')
}
export async function press({ canvas, userEvent }: Play) {
  const button = controls(canvas)[0]
  await userEvent.pointer({ keys: '[MouseLeft>]', target: button })
  await expect(button).toHaveAttribute('data-pressed')
}
export async function pending({ canvas, userEvent }: Play) {
  for (const button of controls(canvas)) {
    await userEvent.click(button)
    await expect(button).toHaveAttribute('data-pending')
  }
}
