import { validHold } from '../../protocol.ts'
// The state of one table, and the only ways it changes: the table says something, or your own hand does something. What the table says is
// played one step after the other: the next begins when everything has landed and everyone could take it in.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { trips } from '../pace/trips.ts'
import type { Exchange } from '../talk/talk.ts'
import type { Said } from '../things/said.ts'
import { happen, settle, type Settled } from '../things/settle.ts'
import { chipsIn, type Things } from '../things/thing.ts'
import { contactsFor } from './contacts.ts'
import { heldAt } from './grip.ts'
import { EMPTY, type TableState } from './state.ts'

export interface PlayedTable {
  store: StoreApi<TableState>
  /** The table says how it is now. While nobody looks at the page, nothing is played back. It may not have heard what you said last. */
  hear: (said: Said, looking?: boolean, isAnswer?: boolean) => void
  /** What you said doesn't count, so everything goes back to where the table says it lies. */
  refuse: () => void
  /** You let go of the chips you hold, for this exchange. */
  release: (says: Exchange) => void
  /** Your hand moved things. They take so many milliseconds to get there, and so do those it lets go of without having moved them. */
  move: (
    things: Things,
    ms: number,
    more?: Partial<TableState>,
    released?: string[],
    silent?: boolean
  ) => void
  /** Forgets everything that was still to come. */
  stop: () => void
  /** Nothing that has begun or is still to come will be heard. */
  mute: () => void
}

export function createTable(): PlayedTable {
  const store = createStore<TableState>(() => EMPTY)
  const waiting: Step[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let newest: Said | null = null
  let playing = false
  const contacts = contactsFor(store, after)

  function after(ms: number, then: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      then()
    }, ms)
    timers.add(timer)
  }
  function stop() {
    timers.forEach(clearTimeout)
    timers.clear()
    waiting.length = 0
    playing = false
    contacts.start(null)
    store.setState(s => ({ trips: new Map(), soundEpoch: s.soundEpoch + 1 }))
  }

  function next() {
    const step = waiting.shift()
    contacts.start(step ?? null)
    playing = !!step
    if (!step) return
    const { things, released } = store.getState()
    const answers = answersYours(step)
    const carried = answers ? released?.ids : undefined
    begin(step, happen(things, step.table, step.act, carried), answers)
  }
  /** What the others' hands do counts until the next decision, and a look at hidden cards for the whole hand. */
  function gestures(next: Said): Partial<TableState> {
    const { table, lifted } = store.getState()
    const hand = table?.hand
    const isSameHand = hand?.no === next.hand?.no && !next.hand?.over
    const was = table?.players.find(p => p.id === lifted?.who)
    const now = next.players.find(p => p.id === lifted?.who)
    const stillHeld =
      lifted &&
      hand &&
      was &&
      now &&
      validHold(next, {
        id: lifted.who,
        x: lifted.chips,
        no: hand.no,
        n: hand.n
      }) &&
      lifted.chips.every((n, i) => n === 0 || was.has[i] === now.has[i])
    return {
      ...(!stillHeld && { lifted: null }),
      ...(!isSameHand && { looks: new Map() })
    }
  }
  /** Whether this is the exchange you let go of chips for, or a jump to how things are now. */
  function answersYours({ act, table }: Step) {
    const { news, me } = table
    return act === 'look' || (act === 'exchange' && news?.who === me)
  }
  function begin(step: Step, [now, ...later]: Settled[], answers: boolean) {
    const snap = now.act === 'look'
    const { going, soundState } = contacts.forStep(step, now)
    const dropsHeld =
      now.act === 'home' && now.moved.some(m => m.from === 'fingers')
    const rest = contacts.send(now.things, going, {
      ...(answers && { released: null }),
      ...(dropsHeld && { hand: null, target: null, pointed: null }),
      ...soundState,
      table: step.table,
      quiet: step.quiet || later.length > 0 || waiting[0]?.act === 'deck',
      ...gestures(step.table),
      snap
    })
    if (later.length) after(rest, () => begin(step, later, answers))
    else if (rest || step.read || waiting.length) after(rest + step.read, next)
    else next()
  }

  return {
    store,
    stop,
    mute: () => contacts.mute(waiting),
    hear(said, looking = true, isAnswer = true) {
      if (!looking) {
        stop()
        store.setState({ lifted: null, looks: new Map() })
      }
      waiting.push(...steps(looking ? newest : null, said))
      newest = said
      if (isAnswer) store.setState({ said: false })
      if (!playing) next()
    },
    refuse() {
      const { things, table } = store.getState()
      if (!table) return
      const back = settle(things, table, 'refused')
      const more = { said: false, released: null }
      contacts.send(back.things, trips(back, 'refused'), more)
    },
    release(says) {
      const { hand, things } = store.getState()
      const ids = new Set(chipsIn(things, 'fingers').map(c => c.id))
      const at = hand && heldAt(hand)
      store.setState({
        released: { says, at, ids },
        hand: null,
        target: null,
        pointed: null
      })
    },
    move(things, ms, more = {}, released = [], silent = false) {
      const going = contacts.forHand(things, ms, more, released, silent)
      contacts.send(things, going, { snap: false, ...more })
    }
  }
}
