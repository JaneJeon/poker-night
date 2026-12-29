// The end of a room: when it is sealed, what is left of it, and the one next room it leads to.
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { Nope } from '../src/engine.ts'
import { Hub, type Connection } from '../src/hub.ts'
import { randomBelow, Room } from '../src/room.ts'
import { Memory } from '../src/store.ts'
import { enterRoom } from '../src/app/talk/room.ts'
import type { RoomNow } from '../src/wire.ts'
import {
  closeEverything,
  newRoom,
  openRedis,
  Phone,
  playUntil,
  roomId,
  sitDown,
  startServer,
  until,
  type Redis,
  type Server
} from './table.ts'

vi.setConfig({ testTimeout: 20_000 })
const SEVEN_HOURS = 7 * 3600_000

let redis: Redis
let one: Server
let two: Server

beforeAll(async () => {
  redis = (await openRedis()).redis
  one = await startServer()
  two = await startServer()
})
afterAll(closeEverything)

const roomKey = (key: string) => `poker:room:${roomId(key)}`
const textOf = (key: string) =>
  redis.hGet(roomKey(key), 'text') as Promise<string>

// Changes a room behind the servers' back.
async function rewrite(key: string, edit: (table: any) => void) {
  const room = JSON.parse(await textOf(key))
  edit(room.t)
  await redis.hSet(roomKey(key), { text: JSON.stringify(room) })
  await redis.hIncrBy(roomKey(key), 'v', 1)
}

// For this room it is seven hours later.
async function sevenHoursPass(key: string) {
  const heard = `poker:here:${roomId(key)}`
  await rewrite(key, table => {
    table.at -= SEVEN_HOURS
  })
  for (const line of await redis.zRange(heard, 0, -1))
    await redis.zIncrBy(heard, -SEVEN_HOURS, line)
}

async function giveEverythingTo(name: string, key: string) {
  await rewrite(key, table => {
    const winner = table.players.find((p: any) => p.name === name)
    for (const loser of table.players.filter((p: any) => p !== winner)) {
      winner.chips += loser.chips
      winner.has = winner.has.map((n: number, i: number) => n + loser.has[i])
      loser.chips = 0
      loser.has = [0, 0, 0]
    }
  })
}

// Ann and Ben have played one hand.
async function playedRoom() {
  const key = await newRoom(one)
  const ann = await sitDown(one, key, 'Ann')
  const ben = await sitDown(two, key, 'Ben')
  await until(() => ann.table.players.length === 2)
  await playUntil([ann, ben], table => !!table.hand?.over)
  return { key, ann, ben }
}

async function leaveAndLetHoursPass(key: string, ...phones: Phone[]) {
  for (const phone of phones) phone.close()
  await sleep(100)
  await sevenHoursPass(key)
}

async function stateOf(...keys: string[]) {
  const response = await fetch(`${one.http}/rooms/known`, {
    method: 'POST',
    body: JSON.stringify(keys)
  })
  return response.json()
}

async function playAgain(phone: Phone): Promise<string> {
  phone.say({ t: 'again' })
  const answer = await until(() => phone.received.find(m => m.go))
  return answer.go
}

const netOf = (phone: Phone) => phone.table.sealed.map((line: any) => line.net)

describe('when a room is sealed', () => {
  test('after six hours with nobody there', async () => {
    const { key, ann, ben } = await playedRoom()
    expect(await stateOf(key, 'nothing-here')).toEqual(['open', 'gone'])
    await leaveAndLetHoursPass(key, ann, ben)
    expect(await stateOf(key)).toEqual(['over'])
    await ann.open(two)
    expect(ann.me).toBe(null as never)
    expect(netOf(ann).sort()).toEqual([-1, 1])
  })

  test('not while somebody is still there', async () => {
    const { key, ann, ben } = await playedRoom()
    await sevenHoursPass(key)
    ann.say({ t: 'hi' })
    ben.close()
    await sleep(100)
    await ben.open(two)
    expect(ben.table.sealed).toBeUndefined()
    expect(ben.names()).toEqual(['Ann', 'Ben'])
  })

  test('not if nobody has played in it', async () => {
    const key = await newRoom(one)
    const ann = await sitDown(one, key, 'Ann')
    await leaveAndLetHoursPass(key, ann)
    expect(await stateOf(key)).toEqual(['open'])
  })

  test('with “start over”, but only while one person has every chip', async () => {
    const { key, ann, ben } = await playedRoom()
    expect(await ben.ask({ t: 'reset' })).toBe('wait')
    await giveEverythingTo('Ann', key)
    ben.say({ t: 'reset' })
    await until(() => ann.table.sealed && ben.table.sealed)
    expect(netOf(ann)).toEqual([300, -300])
    expect(netOf(ben)).toEqual([300, -300])
  })
})

describe('after a sealed room', () => {
  test('“play again” pressed by two people at once leads both to the same new room', async () => {
    const { key, ann, ben } = await playedRoom()
    await leaveAndLetHoursPass(key, ann, ben)
    await ann.open(one)
    await ben.open(two)
    const before = await textOf(key)
    const [next, nextOfBen] = await Promise.all([
      playAgain(ann),
      playAgain(ben)
    ])
    expect(nextOfBen).toBe(next)
    expect(next).not.toBe(key)
    expect(next).toMatch(/^[\w-]{22}$/)
    expect(await textOf(key)).toBe(before)
    expect(before).not.toContain(next)
  })

  test('both routes read the same sealed paper and follow the same next room with the same token', async () => {
    const { key, ann, ben } = await playedRoom()
    await leaveAndLetHoursPass(key, ann, ben)
    await ann.open(one)
    await ben.open(two)
    const before = await textOf(key)
    const pages = await Promise.all(
      ['/', '/solo', `/t/${key}`, '/new', '/new/solo', `/new/t/${key}`].map(
        async path => {
          const response = await fetch(one.http + path)
          expect(response.status).toBe(200)
          return response.text()
        }
      )
    )
    expect(pages.slice(0, 3)).toEqual([pages[0], pages[0], pages[0]])
    expect(pages.slice(3)).toEqual([pages[3], pages[3], pages[3]])
    expect(pages[0]).not.toBe(pages[3])
    const oldPractice = await fetch(`${one.http}/t/${key}/practice?lang=ko`, {
      redirect: 'manual'
    })
    expect(oldPractice.headers.get('location')).toBe('/solo?lang=ko')

    const heard: RoomNow[] = []
    const modern = enterRoom(
      { room: key, me: ann.token },
      {
        now: state => heard.push(state),
        lost: () => {},
        closed: () => {}
      },
      two.http
    )
    try {
      const sealed = await until(() =>
        heard.find(state => state.is === 'sealed')
      )
      expect(sealed.lines.map(({ name, net }) => ({ name, net }))).toEqual(
        ann.table.sealed
      )
      const [next, oldNext] = await Promise.all([
        modern.playAgain(),
        playAgain(ben)
      ])
      expect(next).toBe(oldNext)
      expect(next).not.toBe(key)
      expect(await textOf(key)).toBe(before)
      expect(await stateOf(key, next)).toEqual(['over', 'open'])

      const returned = await new Phone(next, ann.token).open(one)
      expect(returned.player('Ann')).toMatchObject({
        id: returned.me,
        chips: 300
      })
      expect(
        returned.table.paper.map((line: { name: string }) => line.name).sort()
      ).toEqual(['Ann', 'Ben'])
    } finally {
      modern.leave()
    }
  })

  test('whoever had a place has one in the next room, with 300; a stranger is asked who they are', async () => {
    const { key, ann, ben } = await playedRoom()
    await leaveAndLetHoursPass(key, ann, ben)
    await ann.open(one)
    const stranger = await new Phone(key).open(two)
    const next = await playAgain(ann)
    expect(await playAgain(stranger)).toBe(next)
    const annThere = await new Phone(next, ann.token).open(two)
    const strangerThere = await new Phone(next, stranger.token).open(one)
    expect(annThere.player('Ann')).toMatchObject({
      id: annThere.me,
      chips: 300
    })
    expect(strangerThere.table).toMatchObject({ me: null, hands: 0 })
    expect(strangerThere.names()).toEqual(['Ann'])
  })

  test('an old link leads past every room that is over to the one where people play now', async () => {
    const { key, ann, ben } = await playedRoom()
    await leaveAndLetHoursPass(key, ann, ben)
    await ann.open(one)
    await ben.open(two)
    const second = await playAgain(ann)
    await playAgain(ben)
    const annThere = await new Phone(second, ann.token).open(one)
    const benThere = await new Phone(second, ben.token).open(two)
    await until(() => annThere.table.players.length === 2)
    await playUntil([annThere, benThere], table => !!table.hand?.over)
    await leaveAndLetHoursPass(second, annThere, benThere)

    const late = await new Phone(key).open(one)
    const third = await playAgain(late)
    expect([key, second]).not.toContain(third)
    expect(await stateOf(second, third)).toEqual(['over', 'open'])
  })
})

describe('no message changes a sealed room', () => {
  const EVERY_ACT = [
    'sit',
    'claim',
    'deal',
    'pick',
    'act',
    'skip',
    'swap',
    'lend',
    'leave',
    'notme',
    'remove',
    'reset',
    'nonsense'
  ]

  // Deals, chooses, checks and calls, whoever is asked, and stops anywhere, also in the middle of a hand.
  function playSomeHands(room: Room, tokens: string[]) {
    for (let moves = randomBelow(60); moves > 0; moves--) {
      const token = tokens[randomBelow(tokens.length)]
      const { hand, v } = room.t
      const seat = hand?.seats.find(s => s.id === room.playerOf[token])
      const moment = { no: hand?.no, n: hand?.n }
      const possible = [
        { t: 'deal', v },
        { t: 'pick', ...moment, cards: seat?.down.slice(0, 2) },
        { t: 'act', ...moment, move: { k: 'check' } },
        { t: 'act', ...moment, move: { k: 'call' } }
      ]
      for (const message of possible) attempt(() => room.take(token, message))
    }
  }

  function attempt(act: () => void) {
    try {
      act()
    } catch (e) {
      if (!(e instanceof Nope)) throw e
    }
  }

  function randomSession() {
    const tokens = Array.from(
      { length: 2 + randomBelow(3) },
      (_, i) => `token${i}`
    )
    const room = new Room()
    room.heard = Object.fromEntries(
      tokens.map(token => [`${token} 1`, Date.now()])
    )
    tokens.forEach((token, i) => room.take(token, { t: 'sit', name: `P${i}` }))
    playSomeHands(room, tokens)
    room.seal()
    return { room, tokens }
  }

  test('in two hundred random sessions, from people with and without a place', async () => {
    const store = new Memory()
    const hub = new Hub(store)
    for (let session = 0; session < 200; session++) {
      const id = `room${session}`
      const { room, tokens } = randomSession()
      const sum = room.sealed!.reduce((sum, line) => sum + line.net, 0)
      expect(sum).toBe(0)
      expect(room.sealed!.length).toBe(tokens.length)

      const text = room.text()
      expect(room.welcome('stranger', 'New')).toBe(false)
      expect(room.text()).toBe(text)
      await store.save(id, 0, text)
      for (const token of [tokens[0], 'stranger']) {
        const refusals: string[] = []
        const connection: Connection = {
          room: id,
          token,
          name: token,
          send(answer) {
            const { no } = JSON.parse(answer)
            if (no) refusals.push(no)
          },
          close() {}
        }
        await hub.enter(connection)
        for (const t of EVERY_ACT)
          await hub.receive(
            connection,
            JSON.stringify(anyMessage(t, room, tokens[1]))
          )
        expect(refusals).toEqual(EVERY_ACT.map(() => 'sealed'))
        await hub.exit(connection)
      }
      expect((await store.load(id))!.text).toBe(text)
    }
  })

  function anyMessage(t: string, room: Room, otherToken: string) {
    const other = room.playerOf[otherToken]
    const { no, v } = room.t
    return {
      t,
      i: t,
      no,
      n: 0,
      v,
      name: 'New',
      id: other,
      to: other,
      with: 'pot',
      k: randomBelow(4),
      c: [0, 0, 1],
      cards: [1, 2],
      move: { k: 'fold' }
    }
  }
})
