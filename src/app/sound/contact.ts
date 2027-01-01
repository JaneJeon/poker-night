// Start a contact while it still belongs to a visible movement.
const WAIT = 400

// Keep the PerformanceObserver trace available to a browser test without
// accumulating entries over a long evening. No room or player data is used.
export function audioMark(step: string) {
  const name = 'table-audio ' + step
  performance.mark(name)
  performance.clearMarks(name)
}

export function soundAtContact(
  current: () => boolean,
  ready: () => boolean,
  play: (remaining: number) => void,
  delay = 0,
  onReady?: (check: () => void) => () => void
): () => void {
  let frame: number | null = null
  let origin: number | null = null
  let active = true
  let unwatch: (() => void) | undefined
  function finish() {
    active = false
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
    unwatch?.()
    unwatch = undefined
  }
  // A frame may arrive too late even though both the recording and the
  // speaker were ready in time. Either can wake the same contact once.
  function attempt(now: number) {
    if (!active) return
    if (!current()) {
      finish()
      return
    }
    if (origin === null) return // first visible frame sets the movement clock
    const due = origin + delay
    if (now > due + WAIT) {
      audioMark('expired ' + Math.round(now))
      finish()
      return
    }
    if (ready()) {
      finish()
      play(Math.max(0, due - now))
    }
  }
  function onFrame(now: number) {
    frame = null
    if (!active) return
    if (origin === null) audioMark('first frame ' + Math.round(now))
    origin ??= now
    attempt(now)
    if (active) frame = requestAnimationFrame(onFrame)
  }
  if (!current()) return finish
  if (ready()) {
    play(delay)
    return finish
  }
  unwatch = onReady?.(() => attempt(performance.now()))
  frame = requestAnimationFrame(onFrame)
  return finish
}
