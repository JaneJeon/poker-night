// Your seat at a table: you hear what's said there, and what you say goes back.
import type { Hears, Say, Talk } from '../talk/talk.ts'
import { lowerPeek } from './peek.ts'
import { gestures } from './glimpses.ts'
import { createTable, type PlayedTable } from './play.ts'
import { quoteWithRecipient } from '../things/exchange-stacks.ts'

export interface Seat {
  table: PlayedTable
  /** Begins to listen. What it returns ends that. */
  arrive: () => () => void
  /** The promise is kept when the table has answered, whichever way. */
  say: (say: Say) => Promise<void>
}

/** `join` is where the table is: a room on the server, or the practice table in the page. */
export function takeSeat(join: (hears: Hears) => Talk): Seat {
  const table = createTable()
  const { store } = table
  let talk: Talk | null = null
  return {
    table,
    arrive() {
      const seen = gestures(store)
      let recovering = false
      function lookAway() {
        if (document.hidden) table.muteQueued()
      }
      document.addEventListener('visibilitychange', lookAway)
      const joined = join({
        said: said => {
          seen.hear(said)
          table.hear(said, !document.hidden && !recovering)
          if (recovering) store.setState({ soundPaused: false })
          recovering = false
        },
        refused: (why, say) => {
          table.refuse(
            say?.t === 'exchange',
            why,
            say?.t === 'exchange' ? say : undefined
          )
        },
        accepted: say => {
          if (say.t === 'exchange') table.confirmExchange(say)
        },
        glimpse: seen.glimpse,
        forgetGlimpses: () => {
          recovering = true
          table.muteQueued()
          store.setState({ soundPaused: true })
          seen.clear()
          lowerPeek(store)
        }
      })
      const stop = seen.publish(joined)
      talk = joined
      return () => {
        document.removeEventListener('visibilitychange', lookAway)
        stop()
        seen.clear()
        lowerPeek(store)
        joined.leave()
        table.stop()
        talk = null
      }
    },
    say(say) {
      if (!talk) return Promise.resolve()
      if (say.t === 'exchange') {
        if (!store.getState().pendingExchange)
          say = quoteWithRecipient(store.getState(), say)
        if (!table.sendExchange(say)) return Promise.resolve()
      } else if (store.getState().pendingExchange) return Promise.resolve()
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
