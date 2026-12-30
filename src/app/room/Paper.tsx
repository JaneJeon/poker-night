import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'

export interface PaperLine {
  name: string
  isYou: boolean
  /** How far they are up or down. */
  net: number
  /** What they have, or got up with. */
  chips: number
  /** They get cards from the next hand on, aren't here, or gave up their place. */
  place: 'here' | 'next hand' | 'away' | 'got up'
  borrowed: { from: string; n: number }[]
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`

/** Who sat down in the room and how each of them stands, the best first. */
export function Paper({
  lines,
  onNotMe
}: {
  lines: PaperLine[]
  /** Only somebody who has a place can say it isn't theirs. */
  onNotMe?: () => void | Promise<void>
}) {
  const words = useWords().room
  const isEven = lines.every(line => !line.net)
  const note = {
    here: () => '',
    'next hand': () => words.nextHand,
    away: () => words.away,
    'got up': (line: PaperLine) => words.gotUpWith(line.chips)
  }
  return (
    <>
      {!isEven && <p className="won-so-far">{words.wonSoFar}</p>}
      <ul className="paper">
        {[...lines]
          .sort((a, b) => b.net - a.net)
          .map(line => (
            <li key={line.name} data-place={line.place}>
              <span>
                {line.name}
                {[
                  ...line.borrowed.map(({ from, n }) =>
                    words.borrowed(from, n)
                  ),
                  note[line.place](line)
                ]
                  .filter(Boolean)
                  .map(text => (
                    <small key={text}>{text}</small>
                  ))}
                {line.isYou && onNotMe && (
                  <Button look="plain" onPress={onNotMe}>
                    {words.notMe}
                  </Button>
                )}
              </span>
              {!isEven && <b>{signed(line.net)}</b>}
            </li>
          ))}
      </ul>
    </>
  )
}
