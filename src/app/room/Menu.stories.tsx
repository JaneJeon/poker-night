import { useState } from 'react'
import { expect, within } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import { idle } from '../../../.storybook/controls.tsx'
import { WordsContext, wordsIn } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { ControlledMenu } from './Menu.tsx'
import type { PaperLine } from './Paper.tsx'
import '../table/table.css'

/** The sheet in isolation. The surrounding table normally owns the actions and the space above your place. */
function Sheet({
  initial,
  situation
}: {
  initial: Language
  situation: 'even' | 'after' | 'loans'
}) {
  const [language, choose] = useState(initial)
  const [open, setOpen] = useState(true)
  const words = wordsIn(language)
  const practice = situation !== 'loans'
  const scores = situation === 'even' ? [0, 0, 0, 0] : [105, 11, -49, -67]
  const names = practice
    ? [words.you, ...['1', '2', '3'].map(words.bot)]
    : ['Alex', 'Player Two', 'Player Three', 'Player Four']
  const lines: PaperLine[] = names.map((name, i) => ({
    name,
    chips: 300 + scores[i],
    net: scores[i],
    place: 'here',
    lent: [],
    borrowed: []
  }))
  if (!practice) {
    lines[0].chips -= 50
    lines[0].lent.push({ to: names[2], n: 50 })
    lines[2].chips += 50
    lines[2].borrowed.push({ from: names[0], n: 50 })
    lines[3].place = 'away'
  }

  return (
    <WordsContext value={words}>
      <div id="over" />
      <main className="cloth" lang={language} style={{ height: '100dvh' }}>
        <div
          style={{
            position: 'absolute',
            top: 'var(--corner-top, 12px)',
            right: 'var(--corner-right, 16px)'
          }}
        >
          <ControlledMenu
            lines={lines}
            language={language}
            onLanguage={choose}
            isOpen={open}
            setOpen={setOpen}
            onStartOver={practice ? () => setOpen(false) : undefined}
            yourName={practice ? undefined : names[0]}
            onNotMe={practice ? undefined : idle}
            onSendLink={practice ? undefined : idle}
            holdsCards={!practice}
            linkCopied={false}
            onLeave={() => setOpen(false)}
          />
        </div>
      </main>
    </WordsContext>
  )
}

const meta = preview.meta({
  title: 'Screens/Menu',
  component: Sheet,
  args: { initial: 'en', situation: 'even' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body)
    const paper = await page.findByRole('table', {
      name: wordsIn(args.initial).room.scores
    })
    await expect(within(paper).getAllByRole('rowheader')).toHaveLength(4)
  }
})

export const BeforeTheDeal = meta.story()
export const AfterAHand = meta.story({ args: { situation: 'after' } })
export const WithLoans = meta.story({ args: { situation: 'loans' } })
export const BeforeTheDealInKorean = meta.story({ args: { initial: 'ko' } })
export const AfterAHandInKorean = meta.story({
  args: { initial: 'ko', situation: 'after' }
})
export const WithLoansInKorean = meta.story({
  args: { initial: 'ko', situation: 'loans' }
})
