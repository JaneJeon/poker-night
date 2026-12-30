import { useWords } from '../table/words.ts'
import './trouble.css'

export interface TroubleProps {
  /** The connection is gone, so nothing can be asked for now. */
  isLost: boolean
  /** Why the last request failed. */
  refusal?: 'name' | 'taken' | 'case' | 'net'
}

/** Why it isn't going on, for as long as that's so. */
export function Trouble({ isLost, refusal }: TroubleProps) {
  const words = useWords().room
  const refusals = {
    name: words.typeAName,
    taken: words.nameIsTaken,
    case: words.notEnoughChips,
    net: words.noConnection
  }
  const text = isLost ? words.connectionLost : refusal && refusals[refusal]
  return (
    text && (
      <p className="trouble" role="alert">
        {text}
      </p>
    )
  )
}
