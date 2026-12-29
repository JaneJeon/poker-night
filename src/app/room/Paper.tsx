import type { Line } from '../../wire.ts'
import { signed, type RoomWords } from '../words/room-words.ts'

export type PaperLine = Line
export interface Loan {
  from: string
  to: string
  n: number
}

/** The paper: one line each, the best first. It writes itself; nothing on it can be pressed. */
export function Paper({
  words,
  lines,
  loans = [],
  me = null,
  heading
}: {
  words: RoomWords
  lines: PaperLine[]
  loans?: Loan[]
  me?: string | null
  heading: string
}) {
  const nameOf = (id: string) => lines.find(l => l.id === id)?.name ?? ''
  const best = [...lines].sort((a, b) => b.net - a.net)
  return (
    <section className="paper">
      <h3>{heading}</h3>
      <ul>
        {best.map(line => (
          <li key={line.id}>
            <div className="paper-person">
              <span className="name">
                {line.id === me ? words.you : line.name}
              </span>
              {!line.here && !line.putAway && line.chips !== undefined && (
                <span className="tag">{words.away}</span>
              )}
              {line.chips !== undefined && (
                <span className="holding">
                  {line.putAway
                    ? words.gotUpWith(line.chips)
                    : words.hasNow(line.chips)}
                </span>
              )}
            </div>
            <b>{signed(line.net)}</b>
          </li>
        ))}
      </ul>
      {loans.map(loan => (
        <p key={`${loan.from} ${loan.to}`} className="loan">
          {words.borrowed(nameOf(loan.from), nameOf(loan.to), loan.n)}
        </p>
      ))}
    </section>
  )
}
