// Your seat at a table: you hear what's said there, and what you say goes back.
import type { StoreApi } from 'zustand/vanilla'
import { NONE } from '../../engine.ts'
import type { Gesture, Hears, Say, Talk } from '../talk/talk.ts'
import type { Said } from '../things/said.ts'
import { seatOf } from '../things/said.ts'
import { lowerPeek, peekCards } from './peek.ts'
import { chipsIn, count } from '../things/thing.ts'
import { createTable, type PlayedTable } from './play.ts'
import type { TableState } from './state.ts'

export interface Seat {
  table: PlayedTable
  /** Begins to listen. What it returns ends that. */
  arrive: () => () => void
  /** The promise is kept when the table has answered, whichever way. */
  say: (say: Say) => Promise<void>
}

/** `join` is where the table is. */
export function takeSeat(join: (hears: Hears) => Talk): Seat {
  const table = createTable()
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
        said: (said, isAnswer, looking = true) => {
          if (before && !sameMoment(before, said)) lowerPeek(store)
          before = said
          table.hear(said, looking && !document.hidden, isAnswer)
        },
        refused(why) {
          table.refuse()
          if (why) store.setState({ why })
        },
        lifted: (who, chips) => store.setState({ lifted: { who, chips } }),
        looks: (who, spots) =>
          store.setState(s => ({ looks: new Map(s.looks).set(who, spots) }))
      })
      talk = joined
      const stopShowing = joined.show && showHands(store, joined.show)
      return () => {
        document.removeEventListener('visibilitychange', lookAway)
        lowerPeek(store)
        stopShowing?.()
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
        const shown = store.getState().table
        if (say.t === 'deal') talk?.say({ ...say, v: shown?.v })
        else if (say.t === 'pick') talk?.say({ ...say, no: shown?.hand?.no })
        else talk?.say(say)
      })
    }
  }
}

/** Lets the others see what you take up and look at, each time that changes. What you've just said is no longer in your hand. */
function showHands(
  store: StoreApi<TableState>,
  show: (gesture: Gesture) => void
) {
  const shown = new Map<Gesture['is'], string>()
  function tell(gesture: Gesture) {
    const now = JSON.stringify(gesture)
    const isNew = (shown.get(gesture.is) ?? NOTHING[gesture.is]) !== now
    shown.set(gesture.is, now)
    if (isNew) show(gesture)
  }
  return store.subscribe(s => {
    if (s.said) return
    if (s.table?.options) {
      const unsaid = [
        ...chipsIn(s.things, 'fingers'),
        ...chipsIn(s.things, 'cloth')
      ]
      tell({ is: 'holding', chips: count(unsaid) })
    }
    const spots = s.peek ? peekCards(s).map(card => card.spot) : []
    tell({ is: 'looking', spots })
  })
}
const NOTHING = {
  holding: JSON.stringify({ is: 'holding', chips: NONE }),
  looking: JSON.stringify({ is: 'looking', spots: [] })
}

/** You can go on looking at your cards while nobody bets, folds or gets a card. */
const sameMoment = (a: Said, b: Said) =>
  a.hand?.no === b.hand?.no &&
  a.hand?.n === b.hand?.n &&
  a.hand?.street === b.hand?.street &&
  !b.hand?.over &&
  !b.hand?.faceUp &&
  !seatOf(b, b.me)?.folded
