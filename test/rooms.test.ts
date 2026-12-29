// Rooms, the way they run live: several servers at once, on one real Redis. TEST_REDIS_URL says which, and every room in it is deleted.
// Without it a `redis-server` is started here. With neither there is nothing to test, so this fails instead of looking fine.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { createClient } from '@redis/client'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { Room } from '../src/room.ts'
import { openRedis } from '../src/redis.ts'
import { Memory, PER_HOUR, ROOMS, type Store } from '../src/store.ts'

vi.setConfig({ testTimeout: 20000 })
const FAMILY = 'family-link-for-tests'
const ROOT = `${import.meta.dirname}/..`
let url = process.env.TEST_REDIS_URL ?? ''
let redis: ChildProcess | null = null
let db: ReturnType<typeof createClient>
const ask = <T>(command: string, args: string[]) =>
  db.sendCommand<T>([command, ...args])
const servers: ChildProcess[] = []
const ends: (() => void)[] = []
let port = 4200 + Math.floor(Math.random() * 300)
async function until<T>(
  f: () => T | Promise<T>,
  why = 'it never happened',
  ms = 6000
): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(15)) {
    const x = await f()
    if (x) return x
  }
  throw new Error(why)
}
function start(at: number, REDIS_URL: string) {
  const env = {
    ...process.env,
    TABLE_KEY: FAMILY,
    REDIS_URL,
    PORT: String(at)
  }
  const p = spawn('node', [`${ROOT}/src/server.ts`], {
    env,
    stdio: ['ignore', 'ignore', 'inherit']
  })
  servers.push(p)
  return p
}
async function serve() {
  const at = port++
  const p = start(at, url)
  await until(
    () =>
      fetch(`http://localhost:${at}/health`).then(
        r => r.ok,
        () => false
      ),
    'the server never came up'
  )
  return { at, p, http: `http://localhost:${at}` }
}
type Server = Awaited<ReturnType<typeof serve>>
const token = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
let ip = 1
const create = async (
  s: Server,
  from = `10.0.0.${ip++}`,
  headers: Record<string, string> = {}
) => {
  const r = await fetch(`${s.http}/rooms`, {
    method: 'POST',
    headers: { 'x-real-ip': from, ...headers }
  })
  return {
    status: r.status,
    ...((await r.json().catch(() => ({}))) as { key?: string; no?: string })
  }
}
// Somebody with a phone. `see` is what's on their screen now.
class Phone {
  ws!: WebSocket
  see: any = null
  no: string[] = []
  code = 0
  all: any[] = []
  n = 0
  me: string
  key: string
  constructor(key: string, me = token()) {
    this.key = key
    this.me = me
  }
  async open(s: Server) {
    this.see = null
    this.code = 0
    const ws = (this.ws = new WebSocket(
      `ws://localhost:${s.at}/ws/${this.key}?me=${this.me}`
    ))
    ws.onmessage = e => {
      const m = JSON.parse(String(e.data))
      if (m.hi) return
      this.all.push(m)
      if (m.no) this.no.push(m.no)
      else if (m.players) this.see = m
    }
    ws.onclose = e => {
      if (ws === this.ws) this.code = e.code
    }
    ends.push(() => ws.close())
    await until(() => this.see || this.code, 'nothing came back')
    return this
  }
  say(m: object) {
    this.ws.send(JSON.stringify(m))
  }
  // Says it and waits for the answer to it.
  async do(m: object) {
    const i = `i${++this.n}`
    const no = this.no.length
    this.say({ ...m, i })
    await until(
      () => this.see.got === i || this.no.length > no,
      `no answer to ${JSON.stringify(m)}`
    )
    return this.no.length > no ? this.no.at(-1) : 'done'
  }
  hi() {
    this.say({ t: 'hi' })
  }
  at() {
    return { no: this.see.hand?.no, n: this.see.hand?.n }
  }
  seat(name: string) {
    return this.see.players.find((p: any) => p.name === name)
  }
}
const sit = async (s: Server, key: string, name: string) => {
  const p = await new Phone(key).open(s)
  expect(await p.do({ t: 'sit', name })).toBe('done')
  return p
}
const chips = (v: any) =>
  v.players.reduce((n: number, p: any) => n + p.chips, 0) +
  (v.hand && !v.hand.over
    ? v.hand.pot[0] * 50 + v.hand.pot[1] * 10 + v.hand.pot[2]
    : 0)
// Everyone plays on, checking or calling, until `stop` says so.
async function play(all: Phone[], stop: (v: any) => boolean) {
  for (let i = 0; i < 80 && !stop(all[0].see); i++) {
    const v = all[0].see.v
    const h = all[0].see.hand
    if (!h || h.over || h.due) {
      const d = await until(() => all.find(p => p.see.deal), 'nobody can deal')
      await d.do({ t: 'deal' })
    } else if (h.street === 0)
      for (const p of all) {
        const mine = p.see.hand.seats.find((x: any) => x.id === p.see.me)
        if (mine && !mine.ready && !mine.folded)
          await p.do({ t: 'pick', cards: mine.down.slice(0, 2), ...p.at() })
      }
    else {
      const p = await until(
        () => all.find(p => p.see.options),
        'it’s nobody’s turn'
      )
      await p.do({
        t: 'act',
        move: { k: p.see.options.check ? 'check' : 'call' },
        ...p.at()
      })
    }
    await until(() => all.every(p => p.see.v > v), 'not everyone saw it')
    await until(() => new Set(all.map(p => p.see.v)).size === 1)
  }
}

let a: Server
let b: Server
beforeAll(async () => {
  // The page the servers hand out. Vitest sets NODE_ENV to test, and a build for that still has the parts page in it.
  const env = { ...process.env, NODE_ENV: 'production' }
  execFileSync('npm', ['run', 'build'], { cwd: ROOT, env })
  if (!url) {
    const at = 4600 + Math.floor(Math.random() * 300)
    redis = spawn(
      'redis-server',
      ['--port', String(at), '--save', '', '--appendonly', 'no'],
      { stdio: 'ignore' }
    )
    url = `redis://localhost:${at}`
  }
  db = createClient({ url })
  db.on('error', () => {}) // it isn't up yet
  await Promise.race([
    db.connect(),
    sleep(6000).then(() => {
      throw new Error('no Redis: install redis-server or set TEST_REDIS_URL')
    })
  ])
  for (const k of await ask<string[]>('KEYS', ['poker:*']))
    await ask('DEL', [k])
  ;[a, b] = await Promise.all([serve(), serve()])
}, 30000)
afterAll(() => {
  for (const f of ends) f()
  for (const s of servers) s.kill('SIGKILL')
  redis?.kill()
})

describe('rooms', () => {
  test('making one gives a long key, and its link opens an empty table', async () => {
    const r = await create(a)
    expect(r.status).toBe(201)
    expect(r.key).toMatch(/^[\w-]{22}$/)
    expect((await fetch(`${b.http}/t/${r.key}`)).status).toBe(200)
    const p = await new Phone(r.key!).open(b)
    expect(p.see.players).toEqual([])
    expect(p.see.me).toBe(null)
  })
  test('there is no such room: the page says so with 404 and the connection with 4404', async () => {
    expect((await fetch(`${a.http}/t/nothing-here`)).status).toBe(404)
    expect((await new Phone('nothing-here').open(a)).code).toBe(4404)
  })
  test('one address can make ten in an hour, and there are never more than two hundred', async () => {
    const got = []
    for (let i = 0; i < PER_HOUR + 1; i++)
      got.push((await create(i % 2 ? a : b, '10.9.9.9')).status)
    expect(got.filter(s => s === 201).length).toBe(PER_HOUR)
    expect(got.at(-1)).toBe(429)
    expect((await create(a, '2001:db8:1:2:aaaa::1')).status).toBe(201)
    for (let i = 0; i < PER_HOUR - 1; i++)
      await create(a, `2001:db8:1:2:bbbb::${i}`)
    expect(await create(a, '2001:db8:1:2:cccc::1')).toMatchObject({
      status: 429,
      no: 'many'
    }) // the same house, another address
    const now = Date.now()
    const n = ROOMS - Number(await ask('ZCARD', ['poker:rooms']))
    await ask('ZADD', [
      'poker:rooms',
      ...Array.from({ length: n }, (_, i) => [String(now), `full${i}`]).flat()
    ])
    expect(await create(a)).toMatchObject({ status: 429, no: 'full' })
    await ask('ZREM', [
      'poker:rooms',
      ...Array.from({ length: n }, (_, i) => `full${i}`)
    ])
    expect((await create(a)).status).toBe(201)
  })
  test('a server that would forget every room when it stops says that it isn’t well', async () => {
    const at = port++
    start(at, '')
    const health = await until(
      () => fetch(`http://localhost:${at}/health`).catch(() => null),
      'the server never came up'
    )
    expect(health.status).toBe(500)
    expect(await health.text()).toBe('REDIS_URL is not set')
  })
  test('another site can’t make one or listen in', async () => {
    expect(
      (await create(a, undefined, { origin: 'https://elsewhere.example' }))
        .status
    ).toBe(403)
    expect((await create(a, undefined, { origin: 'null' })).status).toBe(403)
    expect(
      (
        await fetch(`${a.http}/ws/${FAMILY}?me=${token()}`, {
          headers: { origin: 'https://elsewhere.example' }
        })
      ).status
    ).toBe(403)
    expect((await fetch(`${a.http}/rooms`)).status).toBe(404)
  })
  test('two rooms don’t mix', async () => {
    const [one, two] = [(await create(a)).key!, (await create(a)).key!]
    const p = await sit(a, one, 'Ann')
    const q = await sit(a, two, 'Ben')
    expect(p.see.players.map((x: any) => x.name)).toEqual(['Ann'])
    expect(q.see.players.map((x: any) => x.name)).toEqual(['Ben'])
    const seen = p.all.length
    await q.do({ t: 'away', on: true })
    await q.do({ t: 'away', on: false })
    await sleep(100)
    expect(p.all.length).toBe(seen)
  })
  test('four people sit down; for a fifth it’s full; two can’t have the same name', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await new Phone(key).open(b)
    expect(await q.do({ t: 'sit', name: ' Ann ' })).toBe('taken')
    expect(await q.do({ t: 'sit', name: '  ' })).toBe('name')
    expect(await q.do({ t: 'sit', name: 'Ben' })).toBe('done')
    await sit(b, key, 'Cat')
    await sit(a, key, 'Dan')
    const r = await new Phone(key).open(a)
    expect(r.see.players.length).toBe(4)
    expect(await r.do({ t: 'sit', name: 'Eve' })).toBe('full')
    await until(() => p.see.players.length === 4)
  })
  test('unused for sixty days it’s gone, and every use starts that anew. The family’s own room never goes, and is made if it isn’t there', async () => {
    const id = (k: string) =>
      'poker:room:' + createHash('sha256').update(k).digest('hex').slice(0, 40)
    const key = (await create(a)).key!
    expect(Number(await ask('TTL', [id(key)]))).toBeGreaterThan(59 * 86400)
    await ask('EXPIRE', [id(key), '100'])
    await new Phone(key).open(a)
    expect(Number(await ask('TTL', [id(key)]))).toBeGreaterThan(59 * 86400)
    await sit(a, FAMILY, 'Ann')
    expect(Number(await ask('TTL', [id(FAMILY)]))).toBe(-1)
    expect((await fetch(`${a.http}/t/${FAMILY}`)).status).toBe(200)
  })
  test('nobody can read a link in the store', async () => {
    const key = (await create(a)).key!
    await sit(a, key, 'Ann')
    for (const k of await ask<string[]>('KEYS', ['poker:*']))
      expect(k).not.toContain(key)
  })
})

describe('two servers, one table', () => {
  test('people on different servers play whole hands together, and no chip is made or lost', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    const r = await sit(a, key, 'Cat')
    await until(() =>
      [p, q, r].every(
        x => x.see.players.length === 3 && x.see.players.every((y: any) => y.on)
      )
    )
    await play([p, q, r], v => v.hand?.no === 3 && !!v.hand.over)
    expect(chips(p.see)).toBe(900)
    expect(q.see.hand.no).toBe(3)
    // what's hidden stays hidden
    for (const m of q.all)
      if (m.hand && !m.hand.over && !m.hand.faceUp)
        for (const s of m.hand.seats)
          if (s.id !== m.me) expect(s.down).toBe(null)
  }, 20000)
  test('one stops with 1012, the other one is killed: the hand goes on and nobody is ever shown as gone', async () => {
    const [c, d] = await Promise.all([serve(), serve()])
    const key = (await create(a)).key!
    const p = await sit(c, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    await play([p, q], v => v.hand?.street === 1)
    const from = q.all.length
    const hand = p.see.hand.no
    c.p.kill('SIGTERM')
    await until(() => p.code === 1012, 'not told to come back')
    await p.open(d)
    await until(() => c.p.exitCode !== null, 'it never stopped')
    expect(c.p.exitCode).toBe(0)
    await play([p, q], v => v.hand?.street === 2)
    d.p.kill('SIGKILL')
    await until(() => p.code, 'the line stayed open')
    await p.open(a)
    expect(p.see.hand.no).toBe(hand)
    await play([p, q], v => !!v.hand?.over)
    expect(
      q.all.slice(from).filter(m => m.players?.some((x: any) => !x.on)).length
    ).toBe(0)
    expect(chips(p.see)).toBe(600)
  }, 20000)
  test('the same act arriving twice counts once', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    await play([p, q], v => v.hand?.street === 1)
    const x = p.see.options ? p : q
    const n = x.see.hand.n
    const m = { t: 'act', move: { k: 'check' }, ...x.at(), i: 'once' }
    x.say(m)
    x.say(m)
    await until(() => x.see.hand.n > n)
    await sleep(150)
    expect(x.see.hand.n).toBe(n + 1)
    expect(x.no).toEqual([])
    // and again after the line broke, on another server
    await x.open(x === p ? b : a)
    x.say(m)
    await sleep(150)
    expect(x.see.hand.n).toBe(n + 1)
    expect(x.no).toEqual([])
    const before = x.see.players.find((y: any) => y.id === x.see.me).has
    const s = {
      t: 'swap',
      k: 0,
      with: p.see.hand.seats.find((y: any) => y.id !== x.see.me).id,
      i: 'swapped'
    }
    x.say(s)
    x.say(s)
    await sleep(200)
    const after = x.see.players.find((y: any) => y.id === x.see.me).has
    expect(before[0] - after[0]).toBe(1)
  }, 15000)
  test('twenty people reach for the same thing at the same moment and one of them gets it', async () => {
    const key = (await create(a)).key!
    const all = await Promise.all(
      Array.from({ length: 20 }, (_, i) => new Phone(key).open(i % 2 ? a : b))
    )
    const got = await Promise.all(
      all.map((p, i) => p.do({ t: 'sit', name: i < 10 ? 'Ann' : 'Ben' }))
    )
    expect(got.filter(x => x === 'done').length).toBe(2)
    await until(() => all[0].see.players.length === 2)
    expect(new Set(all[0].see.players.map((p: any) => p.name)).size).toBe(2)
  }, 15000)
  test('when a deal is asked for twice at once, one hand is dealt', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    const twin = await new Phone(key, p.me).open(b)
    await until(() => p.see.deal && twin.see.deal)
    p.say({ t: 'deal', v: p.see.v, i: 'x' })
    twin.say({ t: 'deal', v: twin.see.v, i: 'y' })
    await until(() => q.see.hand)
    await sleep(150)
    expect(q.see.hand.no).toBe(1)
    expect(q.see.hand.street).toBe(0)
    expect(chips(q.see)).toBe(600)
  })
  test('news that gets lost is found out with the next hello', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    await ask('CLIENT', ['KILL', 'TYPE', 'pubsub'])
    await p.do({ t: 'away', on: true }) // whether this one still arrives depends on how fast it listens again
    q.hi()
    await until(() => q.seat('Ann').away === true)
    await sleep(900)
    await p.do({ t: 'away', on: false })
    await until(() => q.seat('Ann').away === false, 'it never listened again')
  })
  test('a look and chips in the hand reach the other server, but not oneself', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    await play([p, q], v => !!v.hand)
    p.say({ t: 'look', i: [0, 1] })
    const m = await until(() => q.all.find(m => m.look))
    expect(m.look).toMatchObject({ id: p.see.me, i: [0, 1] })
    expect(p.all.some(m => m.look)).toBe(false)
  })
})

describe('coming and going', () => {
  test('close it and open the link again: the same place, the same chips', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(a, key, 'Ben')
    p.ws.close()
    await until(() => q.seat('Ann').on === false)
    expect(q.seat('Ann')).toMatchObject({ chips: 300, out: false })
    await p.open(b)
    expect(p.see.me).toBe(p.seat('Ann').id)
    await until(() => q.seat('Ann').on)
  })
  test('leaving between hands: the place stays, the others see it, and the link brings you back', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    p.say({ t: 'leave' })
    p.ws.close()
    await until(() => q.seat('Ann').out && !q.seat('Ann').on)
    expect(q.seat('Ann').chips).toBe(300)
    expect(q.see.news.k).toBe('left')
    expect(q.see.deal).toBe(false)
    await p.open(a)
    expect(p.seat('Ann')).toMatchObject({ on: true, out: false, chips: 300 })
    await until(() => q.seat('Ann').on && !q.seat('Ann').out)
  })
  test('leaving in the middle of a hand lays down the cards, whoever’s turn it is, and nobody has to wait', async () => {
    const key = (await create(a)).key!
    const all = [
      await sit(a, key, 'Ann'),
      await sit(b, key, 'Ben'),
      await sit(a, key, 'Cat')
    ]
    await play(all, v => v.hand?.street === 1)
    const turn = all.find(p => p.see.options)!
    const goes = all.find(p => p !== turn)!
    const stays = all.find(p => p !== turn && p !== goes)!
    const n = turn.see.hand.n
    expect(goes.see.needed).toBe(true)
    goes.say({ t: 'leave' })
    goes.ws.close()
    await until(
      () => turn.see.hand.seats.find((s: any) => s.id === goes.see.me)?.folded
    )
    expect(turn.see.options).not.toBe(null)
    expect(turn.see.hand.n).toBe(n) // it's still their turn
    await play([turn, stays], v => !!v.hand?.over)
    expect(chips(turn.see)).toBe(900)
    await goes.open(b)
    expect(
      goes.see.players.find((p: any) => p.id === goes.see.me)
    ).toMatchObject({ chips: 299, on: true })
  }, 15000)
  test('a deal pressed before somebody left and ended the hand doesn’t start the next one', async () => {
    const key = (await create(a)).key!
    const all = [
      await sit(a, key, 'Ann'),
      await sit(b, key, 'Ben'),
      await sit(a, key, 'Cat')
    ]
    await play(all, v => v.hand?.street === 1)
    const dealer = all.find(p => p.see.me === p.see.dealer)!
    const [folder, leaver] = all.filter(p => p !== dealer)
    while (!folder.see.options) {
      const turn = await until(() => all.find(p => p.see.options))
      if (turn !== folder)
        await turn.do({ t: 'act', move: { k: 'check' }, ...turn.at() })
    }
    await folder.do({ t: 'act', move: { k: 'fold' }, ...folder.at() })
    await play(all, v => v.hand.due)
    const pressed = { t: 'deal', v: dealer.see.v }
    leaver.say({ t: 'leave' })
    await until(() => dealer.see.hand.over)
    expect(await dealer.do(pressed)).toBe('late')
    expect(dealer.see.hand).toMatchObject({
      no: 1,
      over: { win: dealer.see.me }
    })
  }, 15000)
  test('somebody whose phone is gone can be passed over after a few seconds, but not before', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    await play([p, q], v => v.hand?.street === 1)
    const x = p.see.options ? p : q
    const y = x === p ? q : p
    x.ws.close()
    await until(() => Object.keys(y.see.skipIn).length)
    const id = x.see.me
    expect(await y.do({ t: 'skip', id })).toBe('wait')
    await sleep(4200)
    expect(await y.do({ t: 'skip', id })).toBe('done')
  }, 12000)
  test('a phone that goes silent without saying so is seen as gone by the others’ next hello', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(b, key, 'Ben')
    const id = createHash('sha256').update(key).digest('hex').slice(0, 40)
    for (const k of await ask<string[]>('ZRANGE', [
      `poker:here:${id}`,
      '0',
      '-1'
    ]))
      if (k.startsWith(p.me))
        await ask('ZADD', [`poker:here:${id}`, String(Date.now() - 11000), k])
    q.hi()
    await until(() => q.seat('Ann').on === false)
    p.hi()
    await until(() => {
      q.hi()
      return q.seat('Ann').on
    }) // both servers are asked at once, so ask again, as every phone does
  })
  test('“that’s me” from another browser, and the first one can take it back', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await new Phone(key).open(b)
    const id = p.see.me
    expect(await q.do({ t: 'claim', id })).toBe('taken') // she's there
    p.ws.close()
    await until(() => !q.seat('Ann').on)
    expect(await q.do({ t: 'claim', id })).toBe('done')
    expect(q.see.me).toBe(id)
    await p.open(a)
    expect(p.see.me).toBe(null)
    expect(p.see.was).toBe(id)
    expect(await p.do({ t: 'claim', id })).toBe('done')
    await until(() => q.see.me === null)
  })
  test('“that’s not me”: a place nobody has played from is gone, one with a story waits for its owner', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Amn')
    const q = await sit(b, key, 'Ben')
    expect(await p.do({ t: 'notme' })).toBe('done')
    expect(p.see.me).toBe(null)
    expect(p.see.players.map((x: any) => x.name)).toEqual(['Ben'])
    expect(await p.do({ t: 'sit', name: 'Ann' })).toBe('done')
    await play([p, q], v => !!v.hand?.over)
    const id = p.see.me
    expect(await p.do({ t: 'notme' })).toBe('done')
    expect(p.see.me).toBe(null)
    await until(() => q.see.players.length === 2 && !q.seat('Ann').on)
    expect(await p.do({ t: 'claim', id })).toBe('done')
  }, 15000)
  test('six hours after the last hand whoever comes first finds a new evening', async () => {
    const key = (await create(a)).key!
    const p = await sit(a, key, 'Ann')
    const q = await sit(a, key, 'Ben')
    const id =
      'poker:room:' +
      createHash('sha256').update(key).digest('hex').slice(0, 40)
    await play([p, q], v => !!v.hand?.over)
    p.ws.close()
    q.ws.close()
    await sleep(100)
    const s = JSON.parse(await ask<string>('HGET', [id, 'text']))
    s.t.at -= 7 * 3600e3
    await ask('HSET', [id, 'text', JSON.stringify(s), 'v', '900'])
    await Promise.all([p.open(a), q.open(b)])
    await until(() => p.see.last && q.see.last)
    expect(p.see.hands).toBe(0)
    expect(p.see.last.rows.length).toBe(2)
    expect(p.see.players.map((x: any) => x.chips)).toEqual([300, 300])
  }, 15000)
  test('the page gives each browser a token to keep, and keeps the one it has', async () => {
    const r = await fetch(`${a.http}/`)
    const c = r.headers.get('set-cookie')!
    expect(c).toMatch(/^me=[0-9a-f]{32}; .*Max-Age=31536000/)
    const again = await fetch(`${b.http}/`, {
      headers: { cookie: c.split(';')[0], 'x-forwarded-proto': 'https' }
    })
    expect(again.headers.get('set-cookie')).toContain(c.split(';')[0])
    expect(again.headers.get('set-cookie')).toContain('Secure')
    const old = await fetch(`${a.http}/t/${FAMILY}/practice`, {
      redirect: 'manual'
    })
    expect(old.status).toBe(302)
    expect(old.headers.get('location')).toBe('/solo')
  })
})

// Memory and Redis have to behave the same.
for (const kind of ['memory', 'redis'])
  describe(`the store: ${kind}`, () => {
    let s: Store & { close?(): void }
    const id = 'st' + Math.random().toString(36).slice(2)
    beforeAll(async () => {
      s = kind === 'redis' ? await openRedis(url) : new Memory()
    })
    afterAll(() => s.close?.())
    test('puts a room back only over the one it was made from', async () => {
      expect(await s.load(id)).toBe(null)
      expect(await s.hear(id, 'a 1')).toBe(null)
      expect(await s.save(id, 0, 'one')).toBe(true)
      expect(await s.save(id, 0, 'two')).toBe(false)
      expect(await s.load(id)).toEqual({ v: 1, text: 'one', heard: {} })
      expect(
        (
          await Promise.all([
            s.save(id, 1, 'x'),
            s.save(id, 1, 'y'),
            s.save(id, 1, 'z')
          ])
        ).filter(Boolean).length
      ).toBe(1)
    })
    test('knows who was heard, and tells everyone what changed', async () => {
      const got: any[] = []
      s.listen((i, m) => {
        if (i === id && (m as { v?: number }).v !== 2) got.push(m)
      }) // 2 was saved by the test before; its message may still be on the way
      await s.hear(id, 'a 1')
      await s.hear(id, 'a 2')
      expect(Object.keys((await s.hear(id, 'b 3'))!.heard).sort()).toEqual([
        'a 1',
        'a 2',
        'b 3'
      ])
      expect(
        Object.keys((await s.hear(id, 'a 1', true))!.heard).sort()
      ).toEqual(['a', 'a 2', 'b 3'])
      await s.save(id, 2, 'more')
      s.shout(id, { say: { x: 1 }, from: 'me' })
      await until(() => got.some(m => m.say))
      expect(got.slice(-2)).toEqual([{ v: 3 }, { say: { x: 1 }, from: 'me' }])
    })
    test('counts new rooms', async () => {
      for (let i = 0; i < PER_HOUR; i++)
        expect(await s.make(id + i, new Room().text(), kind)).toBe('')
      expect(await s.make(id + 'x', '', kind)).toBe('many')
    })
  })
