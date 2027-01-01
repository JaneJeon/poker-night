// Making rooms, playing in them over several servers, and coming and going.
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { MOST_ROOMS, ROOMS_PER_HOUR } from '../src/store.ts'
import {
  askForRoom,
  chipsOnTable,
  closeEverything,
  newRoom,
  newToken,
  openRedis,
  Phone,
  playUntil,
  roomId,
  sitDown,
  startServer,
  TABLE_KEY,
  until,
  withNewsLost,
  type Redis,
  type Server
} from './table.ts'

vi.setConfig({ testTimeout: 20_000 })
const DAY = 86400
const ELSEWHERE = { origin: 'https://elsewhere.example' }

let redis: Redis
let one: Server
let two: Server

beforeAll(async () => {
  redis = (await openRedis()).redis
  one = await startServer()
  two = await startServer()
})
afterAll(closeEverything)

async function annAndBen() {
  const key = await newRoom(one)
  const ann = await sitDown(one, key, 'Ann')
  const ben = await sitDown(two, key, 'Ben')
  await until(() => ann.table.players.length === 2)
  return { key, ann, ben }
}

async function annBenAndCat() {
  const { key, ann, ben } = await annAndBen()
  const cat = await sitDown(one, key, 'Cat')
  await until(() => [ann, ben].every(p => p.table.players.length === 3))
  return { key, ann, ben, cat }
}

describe('making a room', () => {
  test('gives a long key, and its link opens an empty table', async () => {
    const key = await newRoom(one)
    expect(key).toMatch(/^[\w-]{22}$/)
    expect((await fetch(`${two.http}/t/${key}`)).status).toBe(200)
    const guest = await new Phone(key).open(two)
    expect(guest.table.players).toEqual([])
    expect(guest.me).toBe(null as never)
  })

  test('a link to no room: the page answers 404 and the connection 4404', async () => {
    expect((await fetch(`${one.http}/t/nothing-here`)).status).toBe(404)
    expect((await new Phone('nothing-here').open(one)).closedWith).toBe(4404)
  })

  test('one address can make ten in an hour', async () => {
    const from = { 'x-real-ip': '10.9.9.9' }
    for (let i = 0; i < ROOMS_PER_HOUR; i++) {
      const server = i % 2 ? one : two
      expect((await askForRoom(server, from)).status).toBe(201)
    }
    const refused = await askForRoom(one, from)
    expect(refused.status).toBe(429)
    expect(await refused.json()).toEqual({ no: 'many' })
  })

  test('all version 6 addresses of one house count together', async () => {
    for (let i = 0; i < ROOMS_PER_HOUR; i++) {
      const from = { 'x-real-ip': `2001:db8:1:2:${i}::1` }
      expect((await askForRoom(one, from)).status).toBe(201)
    }
    expect(
      (await askForRoom(one, { 'x-real-ip': '2001:db8:1:2:ffff::1' })).status
    ).toBe(429)
    expect(
      (await askForRoom(one, { 'x-real-ip': '2001:db8:1:3::1' })).status
    ).toBe(201)
  })

  test('there are never more than two hundred', async () => {
    const missing = MOST_ROOMS - (await redis.zCard('poker:rooms'))
    const names = Array.from({ length: missing }, (_, i) => `full${i}`)
    for (const name of names)
      await redis.zAdd('poker:rooms', { score: Date.now(), value: name })
    const refused = await askForRoom(one)
    expect(refused.status).toBe(429)
    expect(await refused.json()).toEqual({ no: 'full' })
    for (const name of names) await redis.zRem('poker:rooms', name)
    expect((await askForRoom(one)).status).toBe(201)
  })

  test('another site can’t make one or listen in', async () => {
    expect((await askForRoom(one, ELSEWHERE)).status).toBe(403)
    expect((await askForRoom(one, { origin: 'null' })).status).toBe(403)
    const listen = `${one.http}/ws/${TABLE_KEY}?me=${newToken()}`
    expect((await fetch(listen, { headers: ELSEWHERE })).status).toBe(403)
  })
})

describe('keeping rooms', () => {
  const lifeOf = (key: string) => redis.ttl(`poker:room:${roomId(key)}`)

  test('sixty days after its last use a room is gone', async () => {
    const key = await newRoom(one)
    expect(await lifeOf(key)).toBeGreaterThan(59 * DAY)
    await redis.expire(`poker:room:${roomId(key)}`, 100)
    await new Phone(key).open(one)
    expect(await lifeOf(key)).toBeGreaterThan(59 * DAY)
  })

  test('the room behind TABLE_KEY is made if it isn’t there, and never goes', async () => {
    await sitDown(one, TABLE_KEY, 'Ann')
    expect(await lifeOf(TABLE_KEY)).toBe(-1)
    expect((await fetch(`${two.http}/t/${TABLE_KEY}`)).status).toBe(200)
  })

  test('nobody can read a link in the store', async () => {
    const key = await newRoom(one)
    await sitDown(one, key, 'Ann')
    const names = await redis.keys('poker:*')
    expect(names.join()).toContain(roomId(key))
    expect(names.join()).not.toContain(key)
  })

  test('a server without Redis says that it isn’t well', async () => {
    const server = await startServer({ REDIS_URL: '' })
    const health = await fetch(`${server.http}/health`)
    expect(health.status).toBe(500)
    expect(await health.text()).toBe('REDIS_URL is not set')
  })
})

describe('sitting down', () => {
  test('two people can’t have the same name, and nobody can have none', async () => {
    const key = await newRoom(one)
    await sitDown(one, key, 'Ann')
    const guest = await new Phone(key).open(two)
    expect(await guest.ask({ t: 'sit', name: ' Ann ' })).toBe('taken')
    expect(await guest.ask({ t: 'sit', name: '  ' })).toBe('name')
  })

  test('for a fifth person it’s full', async () => {
    const key = await newRoom(one)
    for (const name of ['Ann', 'Ben', 'Cat', 'Dan'])
      await sitDown(one, key, name)
    const eve = await new Phone(key).open(two)
    expect(eve.names()).toEqual(['Ann', 'Ben', 'Cat', 'Dan'])
    expect(await eve.ask({ t: 'sit', name: 'Eve' })).toBe('full')
  })

  test('twenty people want the same two names at the same moment, and two of them get one', async () => {
    const key = await newRoom(one)
    const opening = Array.from({ length: 20 }, (_, i) =>
      new Phone(key).open(i % 2 ? one : two)
    )
    const people = await Promise.all(opening)
    const asking = people.map((p, i) =>
      p.ask({ t: 'sit', name: i < 10 ? 'Ann' : 'Ben' })
    )
    const answers = await Promise.all(asking)
    expect(answers.filter(a => a === 'done').length).toBe(2)
    await until(() => people[0].table.players.length === 2)
    expect(people[0].names().sort()).toEqual(['Ann', 'Ben'])
  })

  test('nothing said in one room reaches another', async () => {
    const ann = await sitDown(one, await newRoom(one), 'Ann')
    const received = ann.received.length
    const { ben } = await annAndBen()
    await ben.ask({ t: 'swap', k: 0, with: ben.player('Ann').id })
    await sleep(100)
    expect(ann.received.length).toBe(received)
  })
})

describe('one table over two servers', () => {
  test('the winner puts their heap in their stacks and both people see it', async () => {
    const { key, ann, ben } = await annAndBen()
    const people = [ann, ben]
    await playUntil(people, table => table.hand?.street === 2)
    const raiser = await until(() => people.find(p => p.table.options))
    const called = people.find(p => p !== raiser)!
    const to = raiser.table.options.max
    expect(
      await raiser.ask({ t: 'act', move: { k: 'raise', to }, ...raiser.moment })
    ).toBe('done')
    await until(() => called.table.options)
    expect(
      await called.ask({ t: 'act', move: { k: 'call' }, ...called.moment })
    ).toBe('done')
    await playUntil(people, table => !!table.hand?.over)
    const winner = people.find(p => p.table.all === p.me)!
    const loser = people.find(p => p !== winner)!
    const no = winner.moment.no
    const payout = structuredClone(winner.table.hand.over)
    expect(payout.gain[winner.me]).toBe(600)
    expect(await loser.ask({ t: 'stack', no })).toBe('late')
    expect(await winner.ask({ t: 'stack', no: no - 1 })).toBe('late')
    // The gesture's first message can be missed on a lost line. Lending directly from the heap still puts it away once.
    const chips = [1, 0, 0]
    expect(
      await winner.ask({ t: 'lend', to: loser.me, c: chips, fromWon: no })
    ).toBe('done')
    await until(() => loser.table.hand.over.stacked?.includes(winner.me))
    expect(loser.table.hand.over).toEqual({ ...payout, stacked: [winner.me] })
    expect(await winner.ask({ t: 'stack', no })).toBe('done')
    const reload = await new Phone(key, winner.token).open(
      winner === ann ? two : one
    )
    expect(reload.table.hand.over).toEqual({ ...payout, stacked: [winner.me] })
    expect(
      reload.table.players.find((p: any) => p.id === winner.me).chips
    ).toBe(550)
    expect(reload.table.players.find((p: any) => p.id === loser.me).chips).toBe(
      50
    )
    expect(reload.table.paper).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: winner.me, chips: 550, net: 300 }),
        expect.objectContaining({ id: loser.me, chips: 50, net: -300 })
      ])
    )
    expect(reload.table.loans).toEqual([
      {
        from: winner.table.players.find((p: any) => p.id === winner.me).name,
        to: loser.table.players.find((p: any) => p.id === loser.me).name,
        n: 50
      }
    ])
    expect(chipsOnTable(reload.table)).toBe(600)
  })
  test('whole hands: no chip is made or lost, and hidden cards stay hidden', async () => {
    const { ann, ben, cat } = await annBenAndCat()
    await playUntil(
      [ann, ben, cat],
      table => table.hand?.no === 3 && !!table.hand.over
    )
    expect(chipsOnTable(ann.table)).toBe(900)
    expect(ben.table.hand.no).toBe(3)
    for (const { hand } of ben.received) {
      if (!hand || hand.over || hand.faceUp) continue
      const others = hand.seats.filter((seat: any) => seat.id !== ben.me)
      expect(others.every((seat: any) => seat.down === null)).toBe(true)
    }
  })

  test('one server stops, the next is killed: the hand goes on, and nobody is ever shown as gone', async () => {
    const stops = await startServer()
    const dies = await startServer()
    const key = await newRoom(one)
    const ann = await sitDown(stops, key, 'Ann')
    const ben = await sitDown(two, key, 'Ben')
    await playUntil([ann, ben], table => table.hand?.street === 1)
    const { no } = ann.table.hand
    const received = ben.received.length

    stops.process.kill('SIGTERM')
    await until(() => ann.closedWith === 1012, 'not told to come back')
    await ann.open(dies)
    await until(() => stops.process.exitCode !== null, 'it didn’t go')
    expect(stops.process.exitCode).toBe(0)
    await playUntil([ann, ben], table => table.hand?.street === 2)

    dies.process.kill('SIGKILL')
    await until(() => ann.closedWith, 'the connection stayed open')
    await ann.open(one)
    expect(ann.table.hand.no).toBe(no)
    await playUntil([ann, ben], table => !!table.hand?.over)

    const since = ben.received.slice(received).filter(m => m.players)
    expect(since.every(m => m.players.every((p: any) => p.on))).toBe(true)
    expect(chipsOnTable(ann.table)).toBe(600)
  })

  test('the same act arriving twice counts once, also over another server', async () => {
    const { ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => table.hand?.street === 1)
    const actor = ann.table.options ? ann : ben
    const { n } = actor.moment
    const check = { t: 'act', move: { k: 'check' }, ...actor.moment, i: 'once' }
    actor.say(check)
    actor.say(check)
    await until(() => actor.moment.n > n)
    await actor.open(actor === ann ? two : one)
    actor.say(check)
    await sleep(150)
    expect(actor.moment.n).toBe(n + 1)
    expect(actor.refusals).toEqual([])
  })

  test('two people press “deal” at once, and one hand is dealt', async () => {
    const { key, ann, ben } = await annAndBen()
    const twin = await new Phone(key, ann.token).open(two)
    await until(() => ann.table.deal && twin.table.deal)
    ann.say({ t: 'deal', v: ann.table.v, i: 'x' })
    twin.say({ t: 'deal', v: twin.table.v, i: 'y' })
    await until(() => ben.table.hand)
    await sleep(150)
    expect(ben.table.hand).toMatchObject({ no: 1, street: 0 })
    expect(chipsOnTable(ben.table)).toBe(600)
  })

  test('news that gets lost is found out with the next hello', async () => {
    await withNewsLost(redis, async (other, hearTheNewsAgain) => {
      // Open the room after the listening connection is lost, so no earlier news can still be in flight.
      const key = await newRoom(one)
      const ann = await sitDown(one, key, 'Ann')
      const ben = await sitDown(other, key, 'Ben')
      await until(() => ann.table.players.length === 2)
      const redsOfAnn = () => ben.player('Ann').has[1]
      const storedVersion = () => redis.hGet(`poker:room:${roomId(key)}`, 'v')
      const version = Number(await storedVersion())
      expect(redsOfAnn()).toBe(8)
      expect(await ann.ask({ t: 'swap', k: 0, with: ben.me })).toBe('done')
      expect(ann.player('Ann').has[1]).toBe(13)
      expect(await storedVersion()).toBe(String(version + 1))
      expect(redsOfAnn()).toBe(8)
      ben.say({ t: 'hi' })
      await until(() => redsOfAnn() === 13)
      await hearTheNewsAgain()
      expect(await ann.ask({ t: 'swap', k: 3, with: ben.me })).toBe('done')
      await until(
        () => redsOfAnn() === 8,
        'the server never heard the news again'
      )
      expect(await storedVersion()).toBe(String(version + 2))
    })
  })

  test('glimpses of several people reach other players without changing the room', async () => {
    const { key, ann, ben, cat } = await annBenAndCat()
    const door = await new Phone(key).open(one)
    const held = () => cat.received.flatMap(m => (m.held ? [m.held] : []))
    const looks = () => cat.received.flatMap(m => (m.look ? [m.look] : []))
    const moment = (phone: Phone) => ({
      no: phone.table.hand?.no ?? 0,
      n: phone.table.hand?.n ?? 0,
      street: phone.table.hand?.street ?? 0,
      v: phone.table.v,
      atNews: phone.table.news?.n ?? 0
    })
    const version = () => redis.hGet(`poker:room:${roomId(key)}`, 'v')
    const before = await version()
    ann.say({ t: 'hold', x: [0, 1, 0], ...moment(ann) })
    ben.say({ t: 'hold', x: [0, 0, 2], ...moment(ben) })
    await until(() => held().length === 2)
    expect(held()).toEqual(
      expect.arrayContaining([
        { id: ann.me, x: [0, 1, 0], ...moment(ann) },
        { id: ben.me, x: [0, 0, 2], ...moment(ben) }
      ])
    )
    expect(ann.received.some(m => m.held?.id === ann.me)).toBe(false)
    expect(ben.received.some(m => m.held?.id === ben.me)).toBe(false)
    expect(door.received.some(m => m.held)).toBe(false)
    expect(await version()).toBe(before)

    await playUntil([ann, ben, cat], table => table.hand?.street === 1)
    expect(!ann.table.options || !ben.table.options).toBe(true)
    const handVersion = await version()
    const old = moment(ann)
    ann.say({ t: 'hold', x: [0, 1, 0], ...old })
    ben.say({ t: 'hold', x: [0, 0, 2], ...moment(ben) })
    ann.say({ t: 'look', i: [0, 1], ...old })
    ben.say({ t: 'look', i: [1] }) // a pre-update client
    await until(() => held().length === 4 && looks().length === 2)
    const expectedLook = (phone: Phone, i: number[]) => ({
      id: phone.me,
      i,
      no: phone.moment.no,
      n: phone.moment.n,
      street: phone.table.hand.street,
      v: phone.table.v
    })
    expect(looks()).toEqual(
      expect.arrayContaining([
        expectedLook(ann, [0, 1]),
        expectedLook(ben, [1])
      ])
    )
    expect(
      cat.table.hand.seats.find((s: any) => s.id === ann.me).down
    ).toBeNull()
    expect(
      cat.table.hand.seats.find((s: any) => s.id === ben.me).down
    ).toBeNull()
    expect(ann.received.some(m => m.look?.id === ann.me)).toBe(false)
    expect(ben.received.some(m => m.look?.id === ben.me)).toBe(false)
    expect(door.received.some(m => m.look)).toBe(false)
    expect(await version()).toBe(handVersion)

    ann.say({ t: 'hold', x: [0, 0, 0], ...old })
    ann.say({ t: 'look', i: [], ...old })
    await until(() => held().length === 5 && looks().length === 3)
    expect(held().at(-1)).toEqual({ id: ann.me, x: [0, 0, 0], ...old })
    expect(looks().at(-1)).toEqual(expectedLook(ann, []))

    const actor = [ann, ben, cat].find(p => p.table.options)!
    expect(
      await actor.ask({ t: 'act', move: { k: 'check' }, ...actor.moment })
    ).toBe('done')
    await until(() => [ann, ben, cat].every(p => p.moment.n > old.n))
    const current = moment(ann)
    ann.say({ t: 'hold', x: [0, 1, 0], ...old })
    ann.say({ t: 'hold', x: [0, 1, 0], ...current, atNews: current.atNews - 1 })
    ann.say({ t: 'hold', x: [999, 0, 0], ...current })
    ann.say({ t: 'look', i: [0, 1], ...old })
    ann.say({ t: 'look', i: [0, 0], ...current })
    ann.say({ t: 'look', i: [2], ...current })
    ann.say({ t: 'look', i: [], ...current })
    ann.say({ t: 'hold', x: [0, 0, 0], ...current })
    await until(() => held().length >= 6 && looks().length >= 4)
    expect(held().slice(5)).toEqual([{ id: ann.me, x: [0, 0, 0], ...current }])
    expect(looks().slice(3)).toEqual([expectedLook(ann, [])])

    const received = cat.received.length
    cat.close()
    await until(() => !ann.player('Cat').on)
    await cat.open(two)
    expect(cat.received.slice(received).some(m => m.held || m.look)).toBe(false)
  })
})

describe('going and coming back', () => {
  test('closing the page keeps the place and the chips', async () => {
    const { ann, ben } = await annAndBen()
    ann.close()
    await until(() => !ben.player('Ann').on)
    expect(ben.player('Ann')).toMatchObject({ chips: 300 })
    await ann.open(two)
    expect(ann.me).toBe(ann.player('Ann').id)
    await until(() => ben.player('Ann').on)
  })

  test('closing it during a hand folds nothing, and the cards are still there afterwards', async () => {
    const { ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => table.hand?.street === 1)
    const cards = ann.seat.down
    ann.close()
    await until(() => !ben.player('Ann').on)
    await ann.open(two)
    expect(ann.seat).toMatchObject({ down: cards, folded: false })
    expect(ben.table.hand.over).toBe(null)
  })

  test('“fold and leave” folds, whoever’s turn it is, and nobody has to wait', async () => {
    const { ann, ben, cat } = await annBenAndCat()
    const all = [ann, ben, cat]
    await playUntil(all, table => table.hand?.street === 1)
    const actor = all.find(p => p.table.options)!
    const [leaver, other] = all.filter(p => p !== actor)
    const { n } = actor.moment
    expect(leaver.table.needed).toBe(true)
    leaver.say({ t: 'leave' })
    leaver.close()
    const isFolded = () =>
      actor.table.hand.seats.find((s: any) => s.id === leaver.me).folded
    await until(isFolded)
    expect(actor.table.options).not.toBe(null)
    expect(actor.moment.n).toBe(n)
    await playUntil([actor, other], table => !!table.hand?.over)
    expect(chipsOnTable(actor.table)).toBe(900)
  })

  test('a deal pressed before somebody folded, left and ended the hand doesn’t start the next one', async () => {
    const { ann, ben, cat } = await annBenAndCat()
    const all = [ann, ben, cat]
    await playUntil(all, table => table.hand?.street === 1)
    const dealer = all.find(p => p.me === p.table.dealer)!
    const [folder, leaver] = all.filter(p => p !== dealer)
    while (!folder.table.options) {
      const actor = await until(() => all.find(p => p.table.options))
      if (actor !== folder)
        await actor.ask({ t: 'act', move: { k: 'check' }, ...actor.moment })
    }
    await folder.ask({ t: 'act', move: { k: 'fold' }, ...folder.moment })
    await playUntil(all, table => table.hand.due)
    const pressed = { t: 'deal', v: dealer.table.v }
    leaver.say({ t: 'leave' })
    await until(() => dealer.table.hand.over)
    expect(await dealer.ask(pressed)).toBe('late')
    expect(dealer.table.hand).toMatchObject({ no: 1, over: { win: dealer.me } })
  })

  test('the others can go on without somebody whose phone is gone, but not at once', async () => {
    const { ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => table.hand?.street === 1)
    const actor = ann.table.options ? ann : ben
    const other = actor === ann ? ben : ann
    const skip = { t: 'skip', id: actor.me, ...other.moment }
    actor.close()
    await until(() => Object.keys(other.table.skipIn).length)
    expect(await other.ask(skip)).toBe('wait')
    await sleep(4200)
    expect(await other.ask(skip)).toBe('done')
  })

  test('a phone that falls silent is seen as gone with the others’ next hello', async () => {
    const { key, ann, ben } = await annAndBen()
    const heard = `poker:here:${roomId(key)}`
    const lines = await redis.zRange(heard, 0, -1)
    const ofAnn = lines.filter(line => line.startsWith(ann.token))
    for (const line of ofAnn)
      await redis.zAdd(heard, { score: Date.now() - 11_000, value: line })
    ben.say({ t: 'hi' })
    await until(() => !ben.player('Ann').on)
    ann.say({ t: 'hi' })
    await until(() => {
      ben.say({ t: 'hi' })
      return ben.player('Ann').on
    })
  })
})

describe('whose place it is', () => {
  test('“that’s me” from another browser, and the first one can take it back', async () => {
    const { key, ann, ben } = await annAndBen()
    const id = ann.me
    const tablet = await new Phone(key).open(two)
    expect(await tablet.ask({ t: 'claim', id })).toBe('taken')
    ann.close()
    await until(() => !ben.player('Ann').on)
    expect(await tablet.ask({ t: 'claim', id })).toBe('done')
    expect(tablet.me).toBe(id)
    await ann.open(one)
    expect(ann.table).toMatchObject({ me: null, was: id })
    expect(await ann.ask({ t: 'claim', id })).toBe('done')
    await until(() => tablet.me === null)
  })

  // Ann's phone dies, and somebody says "that's me" in another browser.
  async function takeOver(key: string, ann: Phone, ben: Phone) {
    ann.close()
    await until(() => !ben.player('Ann').on)
    const tablet = await new Phone(key).open(two)
    expect(await tablet.ask({ t: 'claim', id: ann.me })).toBe('done')
    return tablet
  }

  test('hidden cards stay hidden from a browser they weren’t dealt to, until the hand is over', async () => {
    const { key, ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => table.hand?.street === 1)
    const cards = ann.seat.down
    const tablet = await takeOver(key, ann, ben)
    expect(tablet.seat.down).toEqual([null, null])
    tablet.say({ t: 'look', i: [0, 1] })
    tablet.say({ t: 'hold', x: [0, 0, 0] })
    await until(() => ben.received.some(m => m.held?.id === tablet.me))
    expect(ben.received.some(m => m.look?.id === tablet.me)).toBe(false)

    await playUntil([tablet, ben], table => table.hand?.street === 3)
    const [first, second, third] = tablet.seat.down
    expect([first, second]).toEqual([null, null])
    expect(third).toBeTypeOf('number')
    tablet.say({ t: 'look', i: [0, 2] })
    tablet.say({ t: 'look', i: [2] })
    await until(() => ben.received.some(m => m.look?.id === tablet.me))
    expect(ben.received.filter(m => m.look).map(m => m.look.i)).toEqual([[2]])

    await ann.open(one)
    expect(await ann.ask({ t: 'claim', id: tablet.me })).toBe('done')
    expect(ann.seat.down).toEqual([...cards, null])
    await playUntil([ann, ben], table => !!table.hand?.over)
    expect(ann.seat.down).toEqual([...cards, third])
  })

  test('whoever can’t see their four cards can’t choose, and the others can go on at once', async () => {
    const { key, ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => !!table.hand)
    const cards = ann.seat.down.slice(0, 2)
    const tablet = await takeOver(key, ann, ben)
    expect(tablet.seat.down).toEqual([null, null, null, null])
    const pick = { t: 'pick', cards, ...tablet.moment }
    expect(await tablet.ask(pick)).toBe('wait')
    await until(() => ben.table.skipIn[tablet.me] === 0)
    const skip = { t: 'skip', id: tablet.me, ...ben.moment }
    expect(await ben.ask(skip)).toBe('done')
    expect(ben.table.hand.over).toMatchObject({ win: ben.me })
  })

  test('“not me” right after sitting down leaves nothing behind', async () => {
    const { ann } = await annAndBen()
    expect(
      await ann.ask({
        t: 'notme',
        roomRevision: ann.table.roomRevision,
        from: ann.me
      })
    ).toBe('done')
    expect(ann.names()).toEqual(['Ben'])
    expect(await ann.ask({ t: 'sit', name: 'Anna' })).toBe('done')
    expect(ann.table.paper.length).toBe(2)
  })

  test('“not me” at a place that was played from leaves it to its owner', async () => {
    const { ann, ben } = await annAndBen()
    await playUntil([ann, ben], table => !!table.hand?.over)
    const id = ann.me
    expect(
      await ann.ask({
        t: 'notme',
        roomRevision: ann.table.roomRevision,
        from: ann.me
      })
    ).toBe('done')
    expect(ann.me).toBe(null as never)
    await until(() => !ben.player('Ann').on)
    expect(await ann.ask({ t: 'claim', id })).toBe('done')
  })

  const remove = (phone: Phone, id: string) =>
    phone.ask({
      t: 'remove',
      id,
      roomRevision: phone.table.roomRevision,
      from: phone.me,
      awaySince: phone.table.returnAway?.[id],
      awayMarker: phone.table.returnMarker?.[id],
      awayObservedAt: phone.table.returnObservedAt
    })

  test('a place is freed only when its person is away and no other is free', async () => {
    const { key, ann, ben } = await annBenAndCat()
    const id = ann.me
    ann.close()
    await until(() => !ben.player('Ann').on)
    expect(await remove(ben, id)).toBe('taken')
    const dan = await sitDown(two, key, 'Dan')
    await until(() => ben.table.players.length === 4)
    expect(await remove(ben, dan.me)).toBe('returnrefresh')
    expect(await remove(ben, id)).toBe('done')
    expect(ben.names()).toEqual(['Ben', 'Cat', 'Dan'])
  })

  test('nobody’s place is freed while they hold cards', async () => {
    const { key, ann, ben, cat } = await annBenAndCat()
    const dan = await sitDown(two, key, 'Dan')
    await until(() => ann.table.players.length === 4)
    await playUntil([ann, ben, cat, dan], table => !!table.hand)
    ann.close()
    await until(() => !ben.player('Ann').on)
    expect(await remove(ben, ann.me)).toBe('busy')
  })

  test('the line of somebody whose place was freed stays, and is theirs again when they come back', async () => {
    const { key, ann, ben } = await annBenAndCat()
    await sitDown(two, key, 'Dan')
    ann.close()
    await until(() => !ben.player('Ann').on)
    await remove(ben, ann.me)
    expect(ben.table.paper.length).toBe(4)
    await ann.open(one)
    expect(ann.me).toBe(null as never)
    expect(await ann.ask({ t: 'sit', name: 'Ann' })).toBe('done')
    expect(ann.table.paper.length).toBe(4)
    expect(ann.player('Ann').chips).toBe(300)
  })

  test('the page gives each browser a token, and keeps the one it has', async () => {
    const first = (await fetch(`${one.http}/`)).headers.get('set-cookie')!
    expect(first).toMatch(/^me=[0-9a-f]{32}; .*Max-Age=31536000/)
    const cookie = first.split(';')[0]
    const headers = { cookie, 'x-forwarded-proto': 'https' }
    const second = (await fetch(`${two.http}/`, { headers })).headers.get(
      'set-cookie'
    )!
    expect(second.split(';')[0]).toBe(cookie)
    expect(second).toContain('Secure')
  })
})

test('the old address of the practice game leads to single player', async () => {
  const response = await fetch(`${one.http}/t/${TABLE_KEY}/practice`, {
    redirect: 'manual'
  })
  expect(response.status).toBe(302)
  expect(response.headers.get('location')).toBe('/solo')
})
