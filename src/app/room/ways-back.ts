// The ways back to the title. The browser's own always leads there too, also for somebody who came straight through a link.

interface Step {
  /** You came here from the title. */
  via?: number
  /** You have a place at the table. That's one step further than the page it's on. */
  seat?: number
  /** A visitor opened an invite directly, with no title in their history. */
  door?: number
  /** Something lies over the page (back.ts), and that's a step of its own. */
  covered?: boolean
}
const step = () => (history.state ?? {}) as Step

/** What the title says for the page after it only (ways-on.ts). */
export function wasTold(name: 'via' | 'sit') {
  try {
    const told = sessionStorage.getItem(name)
    sessionStorage.removeItem(name)
    return !!told
  } catch {
    return false
  }
}

/** The title leaves a word when it leads somewhere. The page that opens next keeps it for as long as you're there. */
export function rememberTheWayHere() {
  if (wasTold('via') && !history.state) history.replaceState({ via: 1 }, '')
  if (step().covered) history.back() // the page was loaded anew with the menu open, and now it's closed
}

let isGoing = false

/** A direct invitation has one step for its door, just like an invitation reached through the title. */
export function stepUpToTheDoor(leave: () => void) {
  const { via, seat, covered, door } = step()
  if (!via && !seat && !covered && !door) history.pushState({ door: 1 }, '')
  addEventListener('popstate', () => {
    if (
      !isGoing &&
      !step().via &&
      !step().door &&
      !step().seat &&
      !step().covered
    )
      leave()
  })
}

/** From here on the browser's way back means that you're not at the table any more, and `leave` is called. */
export function stepUpToTheTable(leave: () => void) {
  if (!step().seat) history.pushState({ seat: 1 }, '')
  addEventListener('popstate', () => {
    if (!isGoing && !step().seat) leave()
  })
}

/** Whoever came from the title goes back there, so that the browser's own way back doesn't lead here again. */
export function goToTitle() {
  if (isGoing) return
  isGoing = true
  const { seat, door, covered } = step()
  const further = (seat ? 1 : 0) + (door ? 1 : 0) + (covered ? 1 : 0)
  if (!further) return leavePage()
  // Firefox is only there once the event is over.
  addEventListener('popstate', () => setTimeout(leavePage), { once: true })
  history.go(-further)
}
function leavePage() {
  const title = `/${location.search}`
  if (!step().via) return location.replace(title)
  history.back()
  setTimeout(() => location.replace(title), 600)
}
