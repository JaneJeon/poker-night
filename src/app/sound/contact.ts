// A sound belongs to the contact that can be seen, even if the browser has yet to unlock audio.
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
  play: () => void
): () => void {
  let frame: number | null = null
  let until: number | null = null

  function onFrame(now: number) {
    frame = null
    // A delayed first frame also delays the hand's visible movement.
    if (until === null) audioMark('first frame ' + Math.round(now))
    until ??= now + WAIT
    if (!current()) return audioMark('cancelled')
    if (now > until) return audioMark('expired ' + Math.round(now))
    if (ready()) play()
    else frame = requestAnimationFrame(onFrame)
  }

  if (current()) {
    if (ready()) play()
    else frame = requestAnimationFrame(onFrame)
  }

  return () => {
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
  }
}
