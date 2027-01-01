// The state of one table, and the only ways it changes: the table says something, or your own hand does something. What the table says is
// played one step after the other: the next begins when everything has landed and everyone could take it in.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { trips } from '../pace/trips.ts'
import type { Exchange } from '../talk/talk.ts'
import type { Said } from '../things/said.ts'
import { happen, settle, type Settled } from '../things/settle.ts'
import { chipsIn, isCard, type Things } from '../things/thing.ts'
import { at, whose } from '../things/place.ts'
import { contactsFor } from './contacts.ts'
import { clothTurn, heldAt } from './grip.ts'
import { offerAt } from '../things/offers.ts'
import { EMPTY, type Reveal, type TableState } from './state.ts'

export interface PlayedTable {
  store: StoreApi<TableState>
  /** The table says how it is now. While nobody looks at the page, nothing is played back. */
  hear: (said: Said, looking?: boolean) => void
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
    store.setState(s => ({
      trips: new Map(),
      reveal: null,
      soundEpoch: s.soundEpoch + 1
    }))
  }

  function next() {
    const step = waiting.shift()
    contacts.start(step ?? null)
    playing = !!step
    if (!step) return
    const { things, released, hand } = store.getState()
    const answers = answersYours(step)
    const carried = answers ? released?.ids : undefined
    const returnCloth =
      hand?.grip.is === 'cloth' &&
      (!clothTurn(hand.grip, step.table) ||
        offerAt('cloth', step.table, things).does !== 'lay out')
    const settled = happen(things, step.table, step.act, carried, returnCloth)
    const turned =
      step.act === 'turn' ? turnedInPlace(things, settled.at(-1)!.things) : []
    begin(step, settled, answers, turned)
  }
  /** Whether this is the exchange you let go of chips for, or a jump to how things are now. */
  function answersYours({ act, table }: Step) {
    const { news, me } = table
    return act === 'look' || (act === 'exchange' && news?.who === me)
  }
  function begin(
    step: Step,
    [now, ...later]: Settled[],
    answers: boolean,
    turned: string[]
  ) {
    const snap = now.act === 'look'
    const { going, soundState } = contacts.forStep(step, now)
    const dropsHeld =
      now.act === 'home' && now.moved.some(m => m.from === 'fingers')
    const shown = step.table.hand?.over?.shown
    let handsReady = false
    let travelDone = false
    const read = () => {
      if (handsReady && travelDone) after(step.read, next)
    }
    function awaiting(stage: Reveal['stage'], cards: string[]): Reveal {
      const reveal: Reveal = {
        stage,
        cards,
        finish(as) {
          const state = store.getState()
          if (state.reveal !== reveal) return
          if (as === 'look away' && newest) {
            stop()
            waiting.push(...steps(null, newest))
            next()
            return
          }
          if (as === 'snap' && !state.snap) {
            // Even a snap needs to be drawn before the stage has settled.
            store.setState({ reveal: awaiting(stage, cards), snap: true })
            return
          }
          const contact =
            stage === 'turning' &&
            as === 'readable' &&
            turned.length > 0 &&
            soundState.soundAct === 'turn' &&
            state.soundEpoch === soundState.soundEpoch
              ? { kind: 'card turn' as const, ids: turned }
              : state.contact
          if (stage === 'turning' && shown?.length) {
            // The faces are open. Now lift and shade the cards and show the names.
            store.setState({ reveal: awaiting('marking', cards), contact })
            return
          }
          store.setState({ reveal: null, contact })
          handsReady = true
          read()
        }
      }
      return reveal
    }
    // The same presentation check that protects the reading interval
    // keeps the return pile and the rejoined deck visible on slow screens.
    const returning =
      !later.length && (now.act === 'tidy' || now.act === 'return')
        ? now.things
            .filter(isCard)
            .filter(c => going.get(c.id)?.returning)
            .map(c => c.id)
        : []
    const reveal = returning.length
      ? awaiting(now.act === 'tidy' ? 'gathered' : 'joined', returning)
      : !later.length && step.act === 'turn' && (shown?.length || turned.length)
        ? awaiting(
            'turning',
            shown?.length
              ? now.things
                  .filter(isCard)
                  .filter(c => shown.includes(whose(c.place)))
                  .map(c => c.id)
              : turned
          )
        : null
    const rest = contacts.send(now.things, going, {
      ...(answers && { released: null }),
      ...(dropsHeld && { hand: null, target: null, pointed: null }),
      ...soundState,
      table: step.table,
      quiet: step.quiet || later.length > 0 || waiting[0]?.act === 'deck',
      lifted: null,
      snap,
      reveal,
      ...(store.getState().contact?.kind === 'card turn' && { contact: null })
    })
    if (later.length) after(rest, () => begin(step, later, answers, turned))
    else if (reveal) {
      const landed = () => {
        travelDone = true
        read()
      }
      if (rest) after(rest, landed)
      else landed()
    } else if (rest || step.read || waiting.length)
      after(rest + step.read, next)
    else next()
  }

  return {
    store,
    stop,
    mute: () => contacts.mute(waiting),
    hear(said, looking = true) {
      const reset = newest?.hand && !said.hand
      if (!looking || reset) stop()
      waiting.push(...steps(looking && !reset ? newest : null, said))
      newest = said
      store.setState({ said: false })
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

/** A hidden card that changes its side while it lies in exactly the same place. */
function turnedInPlace(before: Things, after: Things): string[] {
  const old = new Map(before.filter(isCard).map(c => [c.id, c]))
  return after
    .filter(isCard)
    .filter(c => {
      const was = old.get(c.id)
      return (
        c.up &&
        at(c.place) === 'hidden' &&
        was &&
        !was.up &&
        was.place === c.place &&
        was.spot === c.spot
      )
    })
    .map(c => c.id)
}
