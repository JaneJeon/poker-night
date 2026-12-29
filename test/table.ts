// What the room tests share: servers the way they run live (several at once, on one real Redis), and people with phones.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { createClient } from '@redis/client'
import { expect } from 'vitest'
import { unitPort } from './ports.ts'

export const TABLE_KEY = 'link-for-tests'

// Several test files run at once, each in a worker of its own. So each has its own ports, and its own database in a shared Redis.
const WORKER = Number(process.env.VITEST_POOL_ID)
let nextPort = unitPort(WORKER)

const servers: ChildProcess[] = []
const phones: Phone[] = []
let ownRedis: ChildProcess | null = null
let redisUrl = ''
let nextHouse = 1

export type Redis = Awaited<ReturnType<typeof openRedis>>['redis']
export interface Server {
  process: ChildProcess
  port: number
  http: string
}

export async function until<T>(
  look: () => T | Promise<T>,
  otherwise = 'it never happened'
) {
  const end = Date.now() + 6000
  while (Date.now() < end) {
    const seen = await look()
    if (seen) return seen
    await sleep(15)
  }
  throw new Error(otherwise)
}

// TEST_REDIS_URL must name a disposable Redis instance for this invocation. Worker databases are cleared before use.
// Without it a separate redis-server is started here.
export async function openRedis() {
  if (process.env.TEST_REDIS_URL)
    redisUrl = `${process.env.TEST_REDIS_URL}/${WORKER}`
  else {
    const port = nextPort++
    const command = ['--port', `${port}`, '--save', '']
    ownRedis = spawn('redis-server', command, { stdio: 'ignore' })
    redisUrl = `redis://localhost:${port}`
  }
  const redis = createClient({ url: redisUrl })
  redis.on('error', () => {}) // it isn't up yet
  await Promise.race([
    redis.connect(),
    sleep(6000).then(() => {
      throw new Error('no Redis: install redis-server or set TEST_REDIS_URL')
    })
  ])
  for (const key of await redis.keys('poker:*')) await redis.del(key)
  return { redis, redisUrl }
}

// Give one server its own Redis user so it can lose news without losing access to the rooms.
export async function withNewsLost(
  redis: Redis,
  play: (server: Server, hearTheNewsAgain: () => Promise<void>) => Promise<void>
) {
  const user = `poker-test-news-${newToken()}`
  const url = new URL(redisUrl)
  url.username = user
  url.password = 'test'
  const acl = (...rules: string[]) =>
    redis.sendCommand(['ACL', 'SETUSER', user, ...rules])
  const listening = async () => {
    const reply = await redis.sendCommand<string>([
      'CLIENT',
      'LIST',
      'TYPE',
      'pubsub'
    ])
    return reply.split('\n').some(line => line.includes(` user=${user} `))
  }
  await acl('on', 'nopass', '+@all', '~*', '&*')
  let server: Server | undefined
  try {
    server = await startServer({ REDIS_URL: url.href })
    // A killed subscriber reconnects at once. Deny SUBSCRIBE until the test lets it listen again.
    await acl('-subscribe')
    expect(
      await redis.sendCommand<number>([
        'CLIENT',
        'KILL',
        'TYPE',
        'pubsub',
        'USER',
        user
      ])
    ).toBe(1)
    expect(await listening()).toBe(false)
    await play(server, async () => {
      expect(await listening()).toBe(false)
      await acl('+subscribe')
      await until(listening, 'the server never subscribed again')
    })
  } finally {
    server?.process.kill('SIGKILL')
    await redis.sendCommand(['ACL', 'DELUSER', user])
  }
}

export async function startServer(
  settings: Record<string, string> = {}
): Promise<Server> {
  const port = settings.PORT ? Number(settings.PORT) : nextPort++
  const env = {
    ...process.env,
    TABLE_KEY,
    REDIS_URL: redisUrl,
    PORT: `${port}`,
    ...settings
  }
  const child = spawn('node', ['src/server.ts'], {
    env,
    stdio: ['ignore', 'ignore', 'inherit']
  })
  const server = { process: child, port, http: `http://localhost:${port}` }
  servers.push(child)
  await until(
    () => fetch(`${server.http}/health`).catch(() => null),
    'the server never came up'
  )
  return server
}

export function closeEverything() {
  for (const phone of phones) phone.socket.close()
  for (const server of servers) server.kill('SIGKILL')
  ownRedis?.kill()
}

export const newToken = () => crypto.randomUUID().replaceAll('-', '')

// The name of a room in the store.
export const roomId = (key: string) =>
  createHash('sha256').update(key).digest('hex').slice(0, 40)

export function askForRoom(
  server: Server,
  headers: Record<string, string> = {}
) {
  const house = `10.0.0.${nextHouse++}`
  return fetch(`${server.http}/rooms`, {
    method: 'POST',
    headers: { 'x-real-ip': house, ...headers }
  })
}

export async function newRoom(server: Server): Promise<string> {
  const response = await askForRoom(server)
  expect(response.status).toBe(201)
  return (await response.json()).key
}

// Somebody with a phone.
export class Phone {
  socket!: WebSocket
  key: string
  token: string
  table: any = null // what is on their screen now
  received: any[] = []
  refusals: string[] = []
  closedWith = 0
  private asked = 0

  constructor(key: string, token = newToken()) {
    this.key = key
    this.token = token
    phones.push(this)
  }

  async open(server: Server) {
    this.table = null
    this.closedWith = 0
    const socket = new WebSocket(
      `ws://localhost:${server.port}/ws/${this.key}?me=${this.token}`
    )
    this.socket = socket
    socket.onmessage = e => this.receive(JSON.parse(String(e.data)))
    socket.onclose = e => {
      if (socket === this.socket) this.closedWith = e.code
    }
    await until(() => this.table || this.closedWith, 'nothing came back')
    return this
  }

  private receive(message: any) {
    if (message.hi) return
    this.received.push(message)
    if (message.no) this.refusals.push(message.no)
    if (message.players) this.table = message
  }

  close() {
    this.socket.close()
  }

  say(message: object) {
    this.socket.send(JSON.stringify(message))
  }

  // Waits for the answer: 'done', or why not.
  async ask(
    message: { t: string; id?: string; roomRevision?: number } & Record<
      string,
      unknown
    >
  ) {
    const i = `${++this.asked}`
    const refused = this.refusals.length
    const proof =
      (message.t === 'remove' || message.t === 'notme') &&
      !('roomRevision' in message)
        ? {
            roomRevision: this.table.roomRevision,
            from: this.me,
            ...(message.t === 'remove'
              ? {
                  awaySince: this.table.returnAway?.[message.id!] ?? 0,
                  awayObservedAt: this.table.returnObservedAt
                }
              : {})
          }
        : {}
    this.say({ ...message, ...proof, i })
    const answered = () =>
      this.table.got === i || this.refusals.length > refused
    await until(answered, `no answer to ${JSON.stringify(message)}`)
    return this.refusals.length > refused ? this.refusals.at(-1) : 'done'
  }

  get me(): string {
    return this.table.me
  }

  get moment() {
    const { no, n } = this.table.hand
    return { no, n }
  }

  get seat() {
    return this.table.hand.seats.find((seat: any) => seat.id === this.me)
  }

  player(name: string) {
    return this.table.players.find((player: any) => player.name === name)
  }

  names(): string[] {
    return this.table.players.map((player: any) => player.name)
  }
}

export async function sitDown(server: Server, key: string, name: string) {
  const phone = await new Phone(key).open(server)
  expect(await phone.ask({ t: 'sit', name })).toBe('done')
  return phone
}

export function chipsOnTable({ players, hand }: any): number {
  const inStacks = players.reduce(
    (sum: number, player: any) => sum + player.chips,
    0
  )
  if (!hand || hand.over) return inStacks
  const [black, red, white] = hand.pot
  return inStacks + black * 50 + red * 10 + white
}

// Everyone does the least that's asked of them until the table is as wanted.
export async function playUntil(
  phones: Phone[],
  wanted: (table: any) => boolean
) {
  for (let i = 0; i < 80 && !wanted(phones[0].table); i++) {
    const { v, hand } = phones[0].table
    if (!hand || hand.over || hand.due) await dealNext(phones)
    else if (hand.street === 0) await chooseTwo(phones)
    else await checkOrCall(phones)
    await until(() => phones.every(p => p.table.v > v), 'not everyone saw it')
    await until(() => new Set(phones.map(p => p.table.v)).size === 1)
  }
}

async function dealNext(phones: Phone[]) {
  const dealer = await until(
    () => phones.find(p => p.table.deal),
    'nobody can deal'
  )
  await dealer.ask({ t: 'deal', v: dealer.table.v })
}

async function chooseTwo(phones: Phone[]) {
  for (const phone of phones) {
    const { seat } = phone
    if (!seat || seat.ready || seat.folded) continue
    await phone.ask({
      t: 'pick',
      cards: seat.down.slice(0, 2),
      ...phone.moment
    })
  }
}

async function checkOrCall(phones: Phone[]) {
  const phone = await until(
    () => phones.find(p => p.table.options),
    'it is nobody’s turn'
  )
  const k = phone.table.options.check ? 'check' : 'call'
  await phone.ask({ t: 'act', move: { k }, ...phone.moment })
}
