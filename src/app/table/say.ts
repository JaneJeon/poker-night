import type { Say, Talk } from '../talk/talk.ts'
import type { PlayedTable } from './play.ts'

/** Says something to the table. The promise is kept when the table has answered, whichever way. */
export const sayTo =
  ({ store }: PlayedTable, talk: Talk) =>
  (say: Say) => {
    store.setState({ said: true })
    talk.say(say)
    return new Promise<void>(answered => {
      const stop = store.subscribe(s => {
        if (s.said) return
        stop()
        answered()
      })
    })
  }
