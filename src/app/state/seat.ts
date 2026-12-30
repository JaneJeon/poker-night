// Your seat at a table: you hear what's said there, and what you say goes back.
import type { Hears, Say, Talk } from '../talk/talk.ts'
import type { Said } from '../things/said.ts'
import { seatOf } from '../things/said.ts'
import { lowerPeek } from './peek.ts'
import { createTable, type PlayedTable } from './play.ts'

export interface Seat {
  table: PlayedTable
  /** Begins to listen. What it returns ends that. */
  arrive: () => () => void
  /** The promise is kept when the table has answered, whichever way. */
  say: (say: Say) => Promise<void>
}

/** `join` is where the table is. */
export function takeSeat(join: (hears: Hears) => Talk): Seat {
  const table = createTable(true)
  const { store } = table
  let talk: Talk | null = null
  return {
    table,
    arrive() {
      let before: Said | null = null
      function lookAway() {
        if (document.hidden) table.mute()
      }
      document.addEventListener('visibilitychange', lookAway)
      const joined = join({
        said: said => {
          if (before && !sameMoment(before, said)) lowerPeek(store)
          before = said
          table.hear(said, !document.hidden)
        },
        refused: table.refuse,
        lifted: (who, chips) => store.setState({ lifted: { who, chips } })
      })
      talk = joined
      return () => {
        document.removeEventListener('visibilitychange', lookAway)
        lowerPeek(store)
        joined.leave()
        table.stop()
        talk = null
      }
    },
    say(say) {
      const { released } = store.getState()
      if (!talk || (released && released.says !== say)) return Promise.resolve()
      store.setState({ said: true, why: null })
      return new Promise(answered => {
        const stop = store.subscribe(s => {
          if (s.said || s.quiet || s.trips.size) return
          stop()
          answered()
        })
        talk?.say(say)
      })
    }
  }
}

/** You can go on looking at your cards while nobody bets, folds or gets a card. */
const sameMoment = (a: Said, b: Said) =>
  a.hand?.no === b.hand?.no &&
  a.hand?.n === b.hand?.n &&
  a.hand?.street === b.hand?.street &&
  !b.hand?.over &&
  !b.hand?.faceUp &&
  !seatOf(b, b.me)?.folded
