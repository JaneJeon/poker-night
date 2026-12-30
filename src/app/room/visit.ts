// Your visit to a room, for as long as the page is open. What it has to remember and where you go from it is seen to here.
import { createStore } from 'zustand/vanilla'
import {
  enterRoom,
  type Ask,
  type OpenNow,
  type Room,
  type RoomNow
} from '../talk/room.ts'
import {
  forgetRoom,
  keepName,
  rememberItIsOver,
  rememberRoom,
  yourName,
  yourToken
} from './remembered.ts'
import {
  goToTitle,
  stepUpToTheDoor,
  stepUpToTheTable,
  wasTold
} from './ways-back.ts'

export interface VisitState {
  /** The room, or null until it's known. */
  now: RoomNow | null
  isLost: boolean
  /** The link leads to no room, or not any more. */
  isNowhere: boolean
  /** Why what you asked for last didn't happen. */
  refusal: string | undefined
}
export type Visit = ReturnType<typeof visit>

export function visit(key: string) {
  const store = createStore<VisitState>(() => {
    return { now: null, isLost: false, isNowhere: false, refusal: undefined }
  })
  // Whoever has just made this room and gave a name before sits there at once.
  let sitsDown = wasTold('sit')
  let hasPlace = false
  stepUpToTheDoor(() => void leave())

  const scheme = location.protocol === 'http:' ? 'ws' : 'wss'
  const address = `${scheme}://${location.host}/ws/${key}?me=${yourToken()}`
  const room: Room = enterRoom(address, {
    now(now) {
      if (now.is === 'sealed') rememberItIsOver(key)
      else if (now.me) sit(now)
      else forgetRoom(key)
      const isEmpty = now.is === 'open' && !now.players.length
      if (sitsDown && isEmpty) void ask({ t: 'sit', name: yourName() })
      else store.setState({ now })
      sitsDown = false
    },
    lost: isLost => store.setState({ isLost }),
    nowhere() {
      forgetRoom(key)
      history.replaceState(null, '', `/${location.search}`)
      store.setState({ isNowhere: true })
    },
    next: next => location.replace(`/t/${next}${location.search}`)
  })
  function sit({ me, players }: OpenNow) {
    const others = players.filter(p => p.id !== me)
    rememberRoom(
      key,
      others.map(p => p.name)
    )
    if (!hasPlace) stepUpToTheTable(() => void leave())
    hasPlace = true
  }
  async function ask(ask: Ask) {
    if (ask.t === 'sit') keepName(ask.name)
    store.setState({ refusal: undefined })
    store.setState({ refusal: await room.ask(ask) })
  }
  /** The table hears it first. If it can't, it finds out by itself. */
  async function leave(folds = false) {
    await room.leave(folds)
    goToTitle()
  }
  // The browser may bring this page out again just as it was left, and its line is closed by then.
  addEventListener('pageshow', e => {
    if (e.persisted) location.reload()
  })
  return { key, store, ask, leave, join: room.join }
}
