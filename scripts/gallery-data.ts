/** Compare the canonical starting data emitted by the two captured stories. */
export function requireSameStartingData(
  picture: string,
  before: string | undefined,
  after: string | undefined
) {
  if (before === after) return
  if (before === undefined || after === undefined)
    throw Error('Only one revision captured starting game data for ' + picture)
  // The story writes sorted, indented JSON. Show the first differing line.
  const a = before.split('\n')
  const b = after.split('\n')
  const differing = a.findIndex((value, i) => value !== b[i])
  const line = differing === -1 ? Math.min(a.length, b.length) : differing
  throw Error(
    `Starting game data differs for ${picture} at line ${line + 1}.\nBefore: ${a[line] ?? '(end)'}\nAfter: ${b[line] ?? '(end)'}`
  )
}
