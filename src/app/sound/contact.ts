// A sound belongs to the contact that can be seen, even if the browser has yet to unlock audio.
const WAIT = 400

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
    until ??= now + WAIT
    if (!current() || now > until) return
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
