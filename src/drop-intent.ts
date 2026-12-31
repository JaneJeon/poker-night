// The table can withdraw an offer under carried chips, but cannot enter a place for their owner.
export interface DropAim {
  place: string | null
  /** The actual act and chips offered at this place, independent of its words. */
  quote: string | null
}

interface Point {
  x: number
  y: number
}

export interface DropEntry {
  aim: DropAim
  withdrawn: { place: string | null; at: Point } | null
}

const sameAim = (a: DropAim, b: DropAim) =>
  a.place === b.place && a.quote === b.quote

/** The first aim comes from carrying. Subsequent table changes may only preserve or withdraw it. */
export function observeDrop(
  entry: DropEntry,
  aim: DropAim,
  at: Point
): DropEntry {
  if (sameAim(entry.aim, aim)) return entry
  if (entry.withdrawn && entry.aim.place === aim.place) return { ...entry, aim }
  return { aim, withdrawn: { place: aim.place, at } }
}

/** After withdrawal, the hand must itself move to a new place. A wobble across its edge cannot arm it. */
export function enterDrop(
  entry: DropEntry | undefined,
  aim: DropAim,
  at: Point,
  wobble: number
): DropEntry {
  const withdrawn = entry?.withdrawn
  if (
    withdrawn &&
    (aim.place === withdrawn.place ||
      Math.hypot(at.x - withdrawn.at.x, at.y - withdrawn.at.y) < wobble)
  )
    return { aim, withdrawn }
  return { aim, withdrawn: null }
}

export const canDrop = ({ aim, withdrawn }: DropEntry) =>
  !withdrawn && aim.quote !== null
