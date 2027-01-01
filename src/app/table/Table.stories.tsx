import { useState } from 'react'
import { expect, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview.tsx'
import {
  sceneData,
  tableScenes,
  type TableMoment
} from '../../../.storybook/table-scenes.ts'
import { ControlledSoloMenu } from '../room/SoloMenu.tsx'
import { playPractice } from '../talk/practice.ts'
import type { Hears } from '../talk/talk.ts'
import { onButton } from '../words/button-words.ts'
import type { Language } from '../words/words.ts'
import type { Saying } from '../signs/buttons.ts'
import { PlayingTable } from './PlayingTable.tsx'
import { WordsContext, wordsIn } from './words.ts'

const scenes = tableScenes()

interface SceneProps {
  moment: TableMoment
  initial: Language
}

/** An actual practice table with its session and corner owned by this story. */
function Scene({ moment, initial }: SceneProps) {
  const [language, setLanguage] = useState(initial)
  const [isOpen, setOpen] = useState(false)
  const [here, setHere] = useState(true)
  const [join] = useState(
    () => (hears: Hears) =>
      playPractice(hears, structuredClone(scenes[moment]), () => undefined)
  )
  if (!here) return null
  return (
    <WordsContext value={wordsIn(language)}>
      <div id="over" />
      <PlayingTable join={join}>
        {say => (
          <ControlledSoloMenu
            say={say}
            language={language}
            onLanguage={setLanguage}
            isOpen={isOpen}
            setOpen={setOpen}
            onLeave={() => setHere(false)}
          />
        )}
      </PlayingTable>
    </WordsContext>
  )
}

const actions = {
  'before deal': { is: 'deal' },
  check: { is: 'check' },
  call: { is: 'call', n: 4 },
  'raised call': { is: 'call', n: 8 },
  result: { is: 'next hand' },
  'bot won': { is: 'next hand' }
} satisfies Record<Exclude<TableMoment, 'four to pick'>, Saying>

const meta = preview.meta({
  title: 'Screens/Table',
  component: Scene,
  args: { moment: 'before deal', initial: 'en' },
  render: props => (
    <Scene key={props.moment + ':' + props.initial} {...props} />
  ),
  play: async ({ canvas, canvasElement, args, id }) => {
    // Every table contains the whole case and deck. Wait until the first
    // view arrives, rather than capturing an empty canvas.
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('.thing')).toHaveLength(212)
    )
    const words = wordsIn(args.initial)
    if (args.moment === 'four to pick') {
      await expect(
        canvas.getByText(words.pickTwo({ say: 'pickTwo' }), { exact: true })
      ).toBeVisible()
      await expect(
        canvasElement.querySelectorAll('.thing[data-at="hand"]')
      ).toHaveLength(4)
    } else {
      const said = onButton(words.button, actions[args.moment])
      const name = typeof said === 'string' ? said : said.join('')
      await waitFor(() =>
        expect(canvas.getByRole('button', { name })).toBeEnabled()
      )
    }
    if (args.moment === 'result' || args.moment === 'bot won') {
      const over = scenes[args.moment].table.hand!.over!
      const hand = words.hand({ say: 'hand', best: over.best[over.win] })
      await expect(canvas.getAllByText(hand, { exact: true })[0]).toBeVisible()
      const won = words.won({ say: 'won', n: over.gain[over.win] })
      await expect(canvas.getByText(won, { exact: true })).toBeVisible()
    }
    if (import.meta.env.MODE === 'test') {
      const { commands } = await import('vitest/browser')
      await commands.writeFile(
        import.meta.env.GALLERY_SCREENSHOTS +
          '/' +
          innerWidth +
          '-' +
          id +
          '.fixture.json',
        sceneData(scenes[args.moment])
      )
    }
  }
})

export const BeforeTheDeal = meta.story()
export const FourCards = meta.story({ args: { moment: 'four to pick' } })
export const YourTurn = meta.story({ args: { moment: 'check' } })
export const BetToCall = meta.story({ args: { moment: 'call' } })
export const RaisedBetToCall = meta.story({ args: { moment: 'raised call' } })
export const NamedResult = meta.story({ args: { moment: 'result' } })
export const BotWon = meta.story({ args: { moment: 'bot won' } })

export const BeforeTheDealInKorean = meta.story({ args: { initial: 'ko' } })
export const FourCardsInKorean = meta.story({
  args: { moment: 'four to pick', initial: 'ko' }
})
export const YourTurnInKorean = meta.story({
  args: { moment: 'check', initial: 'ko' }
})
export const BetToCallInKorean = meta.story({
  args: { moment: 'call', initial: 'ko' }
})
export const RaisedBetToCallInKorean = meta.story({
  args: { moment: 'raised call', initial: 'ko' }
})
export const NamedResultInKorean = meta.story({
  args: { moment: 'result', initial: 'ko' }
})

export const BotWonInKorean = meta.story({
  args: { moment: 'bot won', initial: 'ko' }
})
