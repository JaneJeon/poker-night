// One part of the table to try by hand: your chips, on your turn. `npm run dev`, then http://localhost:5173/part. It's the app's own
// page. Only the server isn't there: the rules and the others run in the page. With /part?quick the others don't take their time.
import { sit } from './scene.ts'

class Table extends EventTarget {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  readyState = 1
  onmessage: ((e: { data: string }) => void) | null = null
  send = sit(
    data => this.onmessage?.({ data }),
    new URLSearchParams(location.search).has('quick')
  )
  close() {}
}
window.WebSocket = Table as unknown as typeof WebSocket
