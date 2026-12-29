// Real Socket.IO retries against Room.take, with a controllable old-protocol view and acknowledgement.
import { createServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { takeSeat } from '../../src/app/state/seat.ts'
import { offeredAt, targetAtPlace } from '../../src/app/state/target.ts'
import { enterRoom } from '../../src/app/talk/room.ts'
import { stackFromTop, take } from '../../src/app/things/hand.ts'
import { exchangeRequest } from '../../src/app/things/offers.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'
import type { ToBrowser, ToServer } from '../../src/wire.ts'
import { roomWith } from '../exchange-fixture.ts'

type Wire = Parameters<ToServer['say']>[0]
type Peer = Socket<ToServer, ToBrowser<Said>>
export const wait = (check: () => void) => vi.waitFor(check, { timeout: 8000 })
let clean: (() => Promise<unknown>) | undefined
beforeEach(() => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
})
afterEach(async () => {
  await clean?.()
  clean = undefined
  vi.unstubAllGlobals()
})

export async function fixture() {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const http = createServer()
  const server = new Server<ToServer, ToBrowser<Said>>(http, {
    transports: ['websocket']
  })
  let peer: Peer | undefined
  let old = false
  let dropAnswer: false | 'disconnect' | 'timeout' = false
  let skipDelivery = false
  let holdAnswer = false
  const heldAnswers: (() => void)[] = []
  let changeSourceBeforeDelivery = false
  let sendOnConnect = true
  let connections = 0
  const deliveries: Wire[] = []
  const refusals: string[] = []
  const show = () => {
    sendOnConnect = true
    const current = room.said('0')!
    const view = old
      ? {
          ...current,
          exchangeSeq: undefined,
          stackSources: undefined,
          stackGeneration: undefined
        }
      : current
    peer?.emit('said', view)
  }
  server.on('connection', socket => {
    peer = socket
    connections++
    if (sendOnConnect) show()
    socket.on('say', (message, answer) => {
      deliveries.push(message)
      if (skipDelivery) {
        skipDelivery = false
        socket.conn.close()
        return
      }
      if (message.t === 'exchange' && old) {
        refusals.push('bad')
        answer('bad')
        return
      }
      if (changeSourceBeforeDelivery) {
        changeSourceBeforeDelivery = false
        room.stackGeneration++
      }
      let refusal = null
      try {
        room.take('0', message)
      } catch (error) {
        if (!(error instanceof E.Nope)) throw error
        refusal = error.message
        refusals.push(refusal)
      }
      show()
      if (holdAnswer) {
        holdAnswer = false
        heldAnswers.push(() => answer(refusal))
      } else if (dropAnswer) {
        if (dropAnswer === 'disconnect') socket.conn.close()
        dropAnswer = false
      } else answer(refusal)
    })
  })
  await new Promise<void>(resolve => http.listen(0, '127.0.0.1', resolve))
  const address = http.address() as { address: string; port: number }
  expect(address.address).toBe('127.0.0.1')
  const port = address.port
  const client = enterRoom(
    { room: 'test-room', me: '0' },
    { now() {}, lost() {}, closed() {} },
    `http://127.0.0.1:${port}`
  )
  const seat = takeSeat(client.table)
  const leave = seat.arrive()
  clean = async () => {
    leave()
    client.leave()
    await server.close()
  }
  const state = seat.table.store.getState
  await wait(() => expect(state().table?.me).toBe('0'))
  const held = (column = 0) => {
    const me = state().table!.me!
    const chips = stackFromTop(state().things, me, 'white', column)
    expect(chips).toHaveLength(10)
    seat.table.move(take(state().things, chips), 0)
    seat.table.store.setState({ target: targetAtPlace(state(), 'stacks:1') })
    const offer = offeredAt(state(), 'stacks:1')
    if (offer.does !== 'exchange') throw Error('missing exchange')
    return exchangeRequest(offer, false)
  }
  const totals = () => {
    for (const p of room.t.players) {
      expect(count(chipsIn(state().things, `stacks:${p.id}`))).toEqual(p.has)
    }
  }
  return {
    ...seat,
    state,
    room,
    held,
    deliveries,
    refusals,
    totals,
    show,
    holdNextAnswer() {
      holdAnswer = true
    },
    answerHeld(index: number) {
      heldAnswers[index]()
    },
    withoutDelivery() {
      skipDelivery = true
    },
    changeSource() {
      changeSourceBeforeDelivery = true
    },
    withoutAnswer(mode: 'disconnect' | 'timeout' = 'disconnect') {
      dropAnswer = mode
    },
    legacy(value: boolean) {
      old = value
    },
    disconnect() {
      sendOnConnect = false
      peer?.conn.close()
    },
    get connections() {
      return connections
    }
  }
}
