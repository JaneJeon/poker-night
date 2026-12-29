// The room records are shared by both clients in the same browser.
export interface KnownRoom {
  key: string
  who: string[]
  at: number
  over?: boolean
}

/** A title refresh describes the records sent with the request. */
export function reconcileRoomHistory(
  asked: KnownRoom[],
  current: KnownRoom[],
  states: unknown
): KnownRoom[] | null {
  if (
    !Array.isArray(states) ||
    states.length !== asked.length ||
    !states.every(
      state => state === 'gone' || state === 'over' || state === 'open'
    )
  )
    return null
  return current.flatMap(room => {
    const i = asked.findIndex(previous => previous.key === room.key)
    // Another tab may have entered or seen the end of a room while we waited.
    if (i < 0 || room.at !== asked[i].at || room.over !== asked[i].over)
      return [room]
    if (states[i] === 'gone') return []
    return [{ ...room, over: states[i] === 'over' }]
  })
}
