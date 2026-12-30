import { expect, test, vi } from 'vitest'
import { deal, pair, KEY, ownCards, TIME } from './live-room-fixture.ts'

test('a glance before the first reconnect view does not prevent recovery', async () => {
  const { ann, ben, hub, frames, replies, broken, cut } = await pair()
  await deal(ann, ben)
  const room = (await hub.look(KEY))!
  const glance = room.glance(ben.token, { t: 'look', i: [0] })!
  expect(glance).toBeTruthy()
  const enter = hub.enter.bind(hub)
  vi.spyOn(hub, 'enter').mockImplementation(connection => {
    const entered = enter(connection)
    // Hub registers the newcomer before its first view is loaded.
    if (connection.token === ann.token) hub.pass(KEY, ben.me!, glance)
    return entered
  })
  const before = replies.length
  const beforeTables = ann.tables.length
  cut(ann.token, 'pick', 'before')
  ann.talk.say({ t: 'pick', cards: ownCards(ann).slice(0, 2) as number[] })
  await vi.waitFor(() => {
    expect(ann.table!.hand!.seats.find(s => s.id === ann.me)?.ready).toBe(true)
  }, TIME)
  expect(broken).toEqual([ann.token])
  const received = replies.slice(before).filter(r => r.token === ann.token)
  const firstGlance = received.find(
    r => 'look' in (JSON.parse(r.text) as object)
  )
  const firstView = received.find(r => 'got' in (JSON.parse(r.text) as object))
  expect(firstGlance!.order).toBeLessThan(firstView!.order)
  expect(ann.looks).not.toHaveBeenCalled()
  const requests = frames.filter(
    r => r.token === ann.token && r.message.t === 'pick'
  )
  expect(requests).toHaveLength(2)
  expect(requests[0].message.i).toBe(requests[1].message.i)
  expect(ann.tables[beforeTables].looking).toBe(false)
  expect(ann.refused).not.toHaveBeenCalled()
})
