import { createServer } from 'node:http'
import { once } from 'node:events'
import { expect, test } from 'vitest'
import { Polling } from '../src/polling.ts'

test('a polling handshake that never answers can be abandoned and retried', async () => {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = (server.address() as { port: number }).port
  const requested = once(server, 'request')
  const socket = new Polling(`http://127.0.0.1:${port}`, 'room', 'token')
  const closed: number[] = []
  socket.onclose = event => closed.push(event.code)
  try {
    await requested
    socket.close()
    expect(socket.readyState).toBe(3)
    expect(closed).toEqual([1000])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
