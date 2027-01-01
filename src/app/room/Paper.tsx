import { useWords } from '../table/words.ts'
import { signed } from '../words/room-words.ts'
import './paper.css'

export interface PaperLine {
  name: string
  /** How far they are up or down. */
  net: number
  /** What they have, or got up with. */
  chips: number
  /** They get cards from the next hand on, aren't here, or gave up their place. */
  place: 'here' | 'next hand' | 'away' | 'got up'
  borrowed: { from: string; n: number }[]
  lent: { to: string; n: number }[]
}

/** Who sat down in the room and how each of them stands, the best first. Nothing on it can be pressed. */
export function Paper({ lines }: { lines: PaperLine[] }) {
  const words = useWords().room
  const notes = ({ borrowed, lent, place, chips }: PaperLine) => [
    ...lent.map(({ to, n }) => words.lent(to, n)),
    ...borrowed.map(({ from, n }) => words.borrowed(from, n)),
    ...(place === 'next hand' ? [words.nextHand] : []),
    ...(place === 'away' ? [words.away] : []),
    ...(place === 'got up' ? [words.gotUpWith(chips)] : [])
  ]
  return (
    <table className="paper" aria-label={words.scores}>
      <thead>
        <tr>
          <th scope="col">{words.player}</th>
          <th scope="col">{words.chipsNow}</th>
          <th scope="col">{words.wonOrLost}</th>
        </tr>
      </thead>
      <tbody>
        {[...lines]
          .sort((a, b) => b.net - a.net)
          .map(line => (
            <tr key={line.name} data-place={line.place}>
              <th scope="row">
                {line.name}
                {notes(line).map(note => (
                  <small key={note}> {note}</small>
                ))}
              </th>
              <td>{line.place === 'got up' ? '—' : line.chips}</td>
              <td>{signed(line.net)}</td>
            </tr>
          ))}
      </tbody>
    </table>
  )
}
