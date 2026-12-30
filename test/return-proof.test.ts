import { setTimeout as sleep } from 'node:timers/promises'
import { expect, test, vi } from 'vitest'
import { Hub } from '../src/hub.ts'
import { Room } from '../src/room.ts'
import {
  HEARD_FOR,
  RETURN_PROOF_FOR,
  type AwayWitness
} from '../src/return-proof.ts'
import { Memory } from '../src/store.ts'
import { returnRequest } from './return-proof.ts'

async function start(store = new Memory()) {
  const hub = new Hub(store)
  const room = new Room()
  for (const name of ['A', 'B', 'C', 'D']) room.take(name, { t: 'sit', name })
  await store.save('table', 0, room.text())
  for (const name of ['A', 'B', 'C', 'D'])
    await store.hear('table', name + ' line')
  await store.hear('table', 'D line', true)
  return { store, hub, room: (await hub.look('table'))! }
}

test.each(['remove', 'notme'])(
  '%s rejects a delayed first old request and a stale revision after an ordinary swap',
  async route => {
    const { store, hub, room } = await start()
    const actor = route === 'remove' ? 'A' : 'D'
    const id = room.playerOf.D
    const initial = (await store.load('table'))!
    const old = { t: route, id, i: 'old' }
    const send = (message: object) =>
      hub.change('table', r => r.take(actor, message))
    await expect(send(old)).rejects.toThrow('returnrefresh')
    await expect(send(old)).rejects.toThrow('returnrefresh')
    expect(await store.load('table')).toEqual(initial)
    const original = { ...returnRequest(room, actor, route, id), i: 'new' }
    // Swaps change room revision and holdings even without changing hand version.
    const changed = (await hub.change('table', r =>
      r.take('A', { t: 'swap', with: r.playerOf.B, k: 0, i: 'swap' })
    ))!
    expect(changed.t.v).toEqual(room.t.v)
    expect(changed.v).toBe(room.v + 1)
    const swapped = (await store.load('table'))!
    await expect(send(original)).rejects.toThrow('returnstale')
    expect(await store.load('table')).toEqual(swapped)
    const fresh = { ...returnRequest(changed, actor, route, id), i: 'fresh' }
    // D never played, and this hand is not active.
    const accepted = (await send(fresh))!
    expect(accepted.v).toBe(changed.v + 1)
    expect(accepted.lastRequestOf[actor]).toBe('fresh')
    const after = (await store.load('table'))!
    // A lost acknowledgement can be replayed using its original proof.
    expect((await send(fresh))!.v).toBe(accepted.v)
    expect(await store.load('table')).toEqual(after)
  }
)

test('the same room revision does not authorize freeing a new absence', async () => {
  const { store, hub, room } = await start()
  const id = room.playerOf.D
  const proof = returnRequest(room, 'A', 'remove', id)
  const send = (message: object) =>
    hub.change('table', r => r.take('A', message))
  await sleep(2)
  await store.hear('table', 'D other')
  const present = (await hub.look('table'))!
  expect(present.v).toBe(room.v)
  expect(present.online(id)).toBe(true)
  await expect(send(proof)).rejects.toThrow('returnstale')
  await sleep(2)
  await store.hear('table', 'D other', true)
  const away = (await hub.look('table'))!
  expect(away.v).toBe(room.v)
  expect(away.online(id)).toBe(false)
  const before = (await store.load('table'))!
  await expect(send(proof)).rejects.toThrow('returnstale')
  expect(await store.load('table')).toEqual(before)
  const fresh = returnRequest(away, 'A', 'remove', id)
  expect((await send(fresh))!.t.players.some(p => p.id === id)).toBe(false)
})

test('a reclaimed seat invalidates an earlier return proof', async () => {
  const { store, hub, room } = await start()
  const old = {
    ...returnRequest(room, 'D', 'notme', room.playerOf.D),
    i: 'old'
  }
  const taken = (await hub.change('table', r =>
    r.take('new', { t: 'claim', id: r.playerOf.D })
  ))!
  expect(taken.playerOf.new).toBe(room.playerOf.D)
  const saved = (await store.load('table'))!
  await expect(hub.change('table', r => r.take('D', old))).rejects.toThrow(
    'returnstale'
  )
  expect(await store.load('table')).toEqual(saved)
})

test('the compare-and-save rejects a target reconnect racing the return', async () => {
  class ReconnectingStore extends Memory {
    async save(id: string, v: number, body: string, away?: AwayWitness) {
      if (away) await this.hear(id, 'D new-line')
      return super.save(id, v, body, away)
    }
  }
  const { store, hub, room } = await start(new ReconnectingStore())
  const id = room.playerOf.D
  const proof = { ...returnRequest(room, 'A', 'remove', id), i: 'attempt' }
  const before = (await store.load('table'))!
  await expect(hub.change('table', r => r.take('A', proof))).rejects.toThrow(
    /returnstale|taken/
  )
  const after = (await store.load('table'))!
  expect(after.text).toBe(before.text)
  expect(after.v).toBe(before.v)
  expect((await hub.look('table'))!.online(id)).toBe(true)
})

test('a proof expires before the presence history that distinguishes an absence', () => {
  const room = new Room(undefined, 1000)
  for (const name of ['A', 'B', 'C', 'D']) room.take(name, { t: 'sit', name })
  const id = room.playerOf.D
  const proof = returnRequest(room, 'A', 'remove', id)
  expect(proof.awaySince).toBe(0)
  const original = room.text()
  // The proof ages out before the presence history can be pruned.
  room.now += RETURN_PROOF_FOR
  expect(() => room.take('A', proof)).toThrow('returnstale')
  expect(room.text()).toBe(original)
  expect(room.take('A', returnRequest(room, 'A', 'remove', id))).toBe(true)
})

test('the current revision alone does not authorize a different actor or target', async () => {
  const { store, hub, room } = await start()
  const id = room.playerOf.D
  const proof = returnRequest(room, 'A', 'remove', id)
  const before = (await store.load('table'))!
  await expect(hub.change('table', r => r.take('B', proof))).rejects.toThrow(
    'returnstale'
  )
  await expect(
    hub.change('table', r => r.take('A', { ...proof, id: 'gone' }))
  ).rejects.toThrow('returnstale')
  expect(await store.load('table')).toEqual(before)
})

test('free proof is stale after the target is claimed and comes back to the same seat', async () => {
  const { store, hub, room } = await start()
  const id = room.playerOf.D
  const old = { ...returnRequest(room, 'A', 'remove', id), i: 'before-claim' }
  const claimed = (await hub.change('table', r =>
    r.take('new', { t: 'claim', id, i: 'claim' })
  ))!
  expect(claimed.t.v).toBe(room.t.v)
  const reclaimed = (await hub.change('table', r =>
    r.take('D', { t: 'claim', id, i: 'reclaim' })
  ))!
  expect(reclaimed.playerOf.D).toBe(id)
  expect(reclaimed.t.v).toBe(room.t.v)
  const before = (await store.load('table'))!
  await expect(hub.change('table', r => r.take('A', old))).rejects.toThrow(
    'returnstale'
  )
  expect(await store.load('table')).toEqual(before)
  const fresh = returnRequest(reclaimed, 'A', 'remove', id)
  expect(
    (await hub.change('table', r => r.take('A', fresh)))!.t.players.some(
      p => p.id === id
    )
  ).toBe(false)
})

test('free.current-place: a Not me receipt survives another player acting before a reconnect', async () => {
  const { store, hub, room } = await start()
  const old = {
    ...returnRequest(room, 'D', 'notme', room.playerOf.D),
    i: 'accepted'
  }
  const returned = (await hub.change('table', r => r.take('D', old)))!
  expect(returned.playerOf.D).toBeUndefined()
  const next = (await hub.change('table', r =>
    r.take('A', { t: 'swap', with: r.playerOf.B, k: 0, i: 'later' })
  ))!
  expect(next.lastRequestOf.D).toBe('accepted')
  const saved = await store.load('table')
  expect((await hub.change('table', r => r.take('D', old)))!.v).toBe(next.v)
  expect(await store.load('table')).toEqual(saved)
})

test('free.current-place: a refused request cannot become eligible under a later clock', async () => {
  const { store, hub, room } = await start()
  const id = room.playerOf.D
  const old = {
    ...returnRequest(room, 'A', 'remove', id),
    i: 'future-proof',
    awayObservedAt: room.now + 60_000
  }
  const messages: object[] = []
  const connection = {
    room: 'table',
    token: 'A',
    name: 'test',
    send: (raw: string) => messages.push(JSON.parse(raw) as object),
    close() {}
  }
  const before = (await store.load('table'))!
  await hub.receive(connection, JSON.stringify(old))
  expect(messages).toContainEqual({ no: 'returnstale' })
  const retired = (await store.load('table'))!
  expect(retired.text).toBe(before.text)
  expect(retired.v).toBe(before.v + 1)
  // This is the same request, arriving at a server whose clock now permits it.
  const later = new Room(retired, old.awayObservedAt + 1)
  expect(() => later.take('A', old)).toThrow('returnstale')
  expect((await store.load('table'))!.text).toBe(before.text)
  const fresh = returnRequest((await hub.look('table'))!, 'A', 'remove', id)
  expect(
    (await hub.change('table', r => r.take('A', fresh)))!.t.players.some(
      p => p.id === id
    )
  ).toBe(false)
})

test.each(['remove', 'notme'])(
  'an abandoned room seals before an obsolete %s request',
  async route => {
    const now = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const { store, hub } = await start()
      const dealt = (await hub.change('table', r =>
        r.take('A', { t: 'deal', v: r.t.v })
      ))!
      const proof = returnRequest(dealt, 'A', route, dealt.playerOf.D)
      clock.mockReturnValue(now + 3600_001)
      const messages: object[] = []
      const connection = {
        room: 'table',
        token: 'A',
        name: 'test',
        send: (raw: string) => messages.push(JSON.parse(raw) as object),
        close() {}
      }
      await hub.receive(connection, JSON.stringify(proof))
      expect(messages).toContainEqual({ no: 'sealed' })
      const sealed = (await hub.look('table'))!
      expect(sealed.sealed).toHaveLength(4)
      const saved = await store.load('table')
      await hub.receive(connection, JSON.stringify(proof))
      expect(await store.load('table')).toEqual(saved)
    } finally {
      clock.mockRestore()
    }
  }
)

test('free.current-place: pruning after a contact on a slightly slower clock cannot revive an old proof', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const room = new Room()
    for (const name of ['A', 'B', 'C', 'D']) room.take(name, { t: 'sit', name })
    const store = new Memory()
    await store.save('table', 0, room.text())
    const hub = new Hub(store)
    const initial = (await hub.look('table'))!
    const old = returnRequest(initial, 'A', 'remove', initial.playerOf.D)
    clock.mockReturnValue(999)
    await store.hear('table', 'D line')
    await store.hear('table', 'D line', true)
    clock.mockReturnValue(999 + HEARD_FOR)
    await store.hear('table', 'A line')
    const before = (await store.load('table'))!
    expect(before.heard.D).toBeUndefined()
    expect(before.presenceMarks?.D).toBeUndefined()
    await expect(hub.change('table', r => r.take('A', old))).rejects.toThrow(
      'returnstale'
    )
    expect(await store.load('table')).toEqual(before)
  } finally {
    clock.mockRestore()
  }
})

test('free.current-place: the view refreshes its proof without changing presence time or room revision', () => {
  const room = new Room(undefined, 1000)
  for (const name of ['A', 'B', 'C', 'D']) room.take(name, { t: 'sit', name })
  const before = room.presence()
  const lastSeen = room.lastSeen(room.playerOf.D)
  const revision = room.v
  room.now += RETURN_PROOF_FOR / 2
  expect(room.presence()).not.toBe(before)
  expect(room.lastSeen(room.playerOf.D)).toBe(lastSeen)
  expect(room.v).toBe(revision)
})
