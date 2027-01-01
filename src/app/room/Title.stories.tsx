import { useState } from 'react'
import { expect, within } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import { idle } from '../../../.storybook/controls.tsx'
import { WordsContext, wordsIn } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { Title } from './Title.tsx'
import '../table/table.css'

/** Exercise the real lists and language switch without reading or changing saved rooms. */
function Start({
  initial,
  visit
}: {
  initial: Language
  visit: 'first' | 'returning' | 'finished'
}) {
  const [language, choose] = useState(initial)
  const rooms = [
    {
      key: 'one',
      who: ['Casey', 'Sam', 'Robin'],
      at: Date.UTC(2026, 11, 31, 13)
    },
    {
      key: 'two',
      who: ['Alex', 'Jamie'],
      at: Date.UTC(2026, 11, 30, 13),
      over: true
    },
    {
      key: 'three',
      who: ['Alex', 'Jamie'],
      at: Date.UTC(2026, 11, 29, 13),
      over: true
    }
  ]
  return (
    <WordsContext value={wordsIn(language)}>
      <Title
        language={language}
        onLanguage={choose}
        rooms={
          visit === 'first' ? [] : visit === 'finished' ? rooms.slice(1) : rooms
        }
        played={visit === 'returning'}
        onOpen={idle}
        onMake={idle}
        onSinglePlayer={idle}
      />
    </WordsContext>
  )
}

const meta = preview.meta({
  title: 'Screens/Title',
  component: Start,
  args: { initial: 'en', visit: 'first' },
  play: async ({ canvasElement, args }) => {
    const words = wordsIn(args.initial).room
    // Catch incomplete drawings even when all seven pieces still respond.
    for (const shape of canvasElement.querySelectorAll(
      '.case-things [fill^="url(#"]'
    )) {
      const id = shape.getAttribute('fill')!.slice(5, -1)
      await expect(
        canvasElement.ownerDocument.getElementById(id),
        id
      ).not.toBeNull()
    }
    const page = within(canvasElement)
    const first = await page.findByRole('button', {
      name:
        args.visit === 'returning'
          ? new RegExp(words.resumeRoom)
          : words.makeRoom
    })
    await expect(first).toHaveAttribute('data-look', 'goes on')
    await expect(page.queryByText(/Alex/)).toBeNull()
    if (args.visit !== 'first')
      await expect(
        page.getByRole('button', { name: words.pastResults })
      ).toBeVisible()
  }
})

export const FirstVisit = meta.story()
export const OpenAndFinished = meta.story({ args: { visit: 'returning' } })
export const OnlyFinished = meta.story({ args: { visit: 'finished' } })
export const ReturningInKorean = meta.story({
  args: { visit: 'returning', initial: 'ko' }
})
