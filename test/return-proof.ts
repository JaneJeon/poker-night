import type { Room } from '../src/room.ts'

export function returnRequest(r: Room, token: string, t: string, id: string) {
  const view = r.view(token)
  return {
    t,
    id,
    roomRevision: r.v,
    from: view.me,
    ...(t === 'remove'
      ? {
          awaySince: 'returnAway' in view ? (view.returnAway?.[id] ?? 0) : 0,
          awayMarker:
            'returnMarker' in view ? (view.returnMarker?.[id] ?? '') : '',
          awayObservedAt: r.now
        }
      : {})
  }
}
