import { io, type Socket } from 'socket.io-client'

type Messages = { message: (data: string) => void }

// The current room speaks JSON messages. Socket.IO carries those same messages
// over ordinary HTTP requests when the browser cannot open a WebSocket.
export class Polling {
  readyState = 0
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  private socket: Socket<Messages, Messages>

  constructor(origin: string, room: string, me: string) {
    this.socket = io(origin, {
      transports: ['polling'],
      auth: { room, me },
      reconnection: false,
      requestTimeout: 8000,
      autoConnect: false
    })
    this.socket.on('connect', () => {
      this.readyState = 1
    })
    this.socket.on('message', (data: string) => this.onmessage?.({ data }))
    this.socket.on('connect_error', error =>
      this.end(error.message === 'gone' ? 4404 : 1006)
    )
    this.socket.on('disconnect', () => {
      if (this.readyState !== 2) this.end(1006)
    })
    this.socket.connect()
  }

  send(data: string) {
    if (this.readyState === 1) this.socket.send(data)
  }

  close() {
    if (this.readyState >= 2) return
    if (this.readyState === 0) return this.end(1000)
    this.readyState = 2
    const engine = this.socket.io.engine
    if (!engine) return this.end(1000)
    // Let the final HTTP request leave before the page follows the close event.
    engine.once('close', () => this.end(1000))
    this.socket.disconnect()
  }

  private end(code: number) {
    if (this.readyState === 3) return
    this.readyState = 3
    this.socket.disconnect()
    this.onclose?.({ code })
  }
}
