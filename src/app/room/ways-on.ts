// The ways on from the title. Each answers with what went wrong, or with nothing.
import { keepRooms, yourName, yourRooms } from './remembered.ts'
import { rememberTitleDeparture } from './back.ts'

export type Failure =
  'roomIsGone' | 'tooManyRooms' | 'roomRateLimit' | 'noConnection'

const PATIENCE = 8000

/** For the next page only (src/client.ts reads it there). */
function tell(name: 'sit') {
  try {
    sessionStorage.setItem(name, '1')
  } catch {
    // It does without.
  }
}

/** To a table. This page stays as it is until that one is there, or until it takes too long. */
function goTo(path: string) {
  const to = path + location.search
  const focused = document.activeElement
  rememberTitleDeparture(to)
  location.assign(to)
  return new Promise<Failure | undefined>(done => {
    const late = setTimeout(() => done('noConnection'), PATIENCE)
    // The browser's way back can bring this page out again just as it was left.
    const back = (e: PageTransitionEvent) => {
      clearTimeout(late)
      done(undefined)
      if (e.persisted && focused instanceof HTMLElement && focused.isConnected)
        focused.focus({ preventScroll: true })
    }
    addEventListener('pageshow', back, { once: true })
  })
}

export const openRoom = (key: string) => goTo(`/t/${key}`)
export const playAlone = () => goTo('/solo')

export async function makeRoom(): Promise<Failure | undefined> {
  const answer = await fetch('/rooms', {
    method: 'POST',
    signal: AbortSignal.timeout(PATIENCE)
  })
    .then(reply => reply.json() as Promise<{ key?: string; no?: string }>)
    .catch(() => null)
  if (answer?.key) {
    if (yourName()) tell('sit') // they know you by now, so you sit there at once
    return openRoom(answer.key)
  }
  if (answer?.no === 'many') return 'roomRateLimit'
  if (answer?.no === 'full') return 'tooManyRooms'
  return 'noConnection'
}

/** What has become of the rooms this browser knows. Without an answer they stay as they are. */
export async function askAboutRooms() {
  const asked = yourRooms()
  if (!asked.length) return
  const states: unknown = await fetch('/rooms/known', {
    method: 'POST',
    body: JSON.stringify(asked.map(room => room.key))
  })
    .then(reply => (reply.ok ? reply.json() : null))
    .catch(() => null)
  if (
    !Array.isArray(states) ||
    states.length !== asked.length ||
    !states.every(
      state => state === 'open' || state === 'over' || state === 'gone'
    )
  )
    return

  // A reply describes the records sent with its request. Another tab may have
  // seen a sealed paper or entered a room while that reply was on its way.
  const rooms = yourRooms().flatMap(room => {
    const i = asked.findIndex(sent => sent.key === room.key)
    const sent = asked[i]
    if (
      !sent ||
      room.at !== sent.at ||
      room.over !== sent.over ||
      room.who.length !== sent.who.length ||
      room.who.some((name, n) => name !== sent.who[n])
    )
      return [room]
    if (states[i] === 'gone') return []
    // A room that was sealed cannot become an open room again.
    if (room.over) return [room]
    return [{ ...room, over: states[i] === 'over' }]
  })
  keepRooms(rooms)
}
