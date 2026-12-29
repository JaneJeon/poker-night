// What the room tests share: servers the way they run live (the built one, several at once, on one real Redis), and people with phones.
import { expect } from 'bun:test'
import { RedisClient } from 'bun'

const ROOT = `${import.meta.dir}/..`
export const TABLE_KEY = 'link-for-tests'

const servers: Bun.Subprocess[] = []
const phones: Phone[] = []
let ownRedis: Bun.Subprocess | null = null
let redisUrl = ''
let nextPort = 4200 + Math.floor(Math.random() * 800)
let nextHouse = 1

export interface Server {
  process: Bun.Subprocess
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
    if (seen) return seen as NonNullable<T>
    await Bun.sleep(15)
  }
  throw new Error(otherwise)
}

// TEST_REDIS_URL says which Redis to use, and every room in it is deleted. Without it a `redis-server` is started here.
export async function openRedis() {
  redisUrl = Bun.env.TEST_REDIS_URL ?? ''
  if (!redisUrl) {
    const port = nextPort++
    const quiet = { stdout: 'ignore', stderr: 'ignore' } as const
    ownRedis = Bun.spawn(
      ['redis-server', '--port', `${port}`, '--save', ''],
      quiet
    )
    redisUrl = `redis://localhost:${port}`
  }
  const redis = new RedisClient(redisUrl)
  const answers = () =>
    redis.ping().then(
      () => true,
      () => false
    )
  await until(answers, 'no Redis: install redis-server or set TEST_REDIS_URL')
  for (const key of await redis.keys('poker:*')) await redis.del(key)
  return { redis, redisUrl }
}

export function build() {
  const { exitCode } = Bun.spawnSync(['bun', 'build.ts'], { cwd: ROOT })
  expect(exitCode).toBe(0)
}

export async function startServer(
  settings: Record<string, string> = {}
): Promise<Server> {
  const port = nextPort++
  const env = {
    ...process.env,
    TABLE_KEY,
    REDIS_URL: redisUrl,
    PORT: `${port}`,
    ...settings
  }
  const child = Bun.spawn(['bun', `${ROOT}/dist/index.tsx`], {
    env,
    stdout: 'ignore',
    stderr: 'inherit'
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
  new Bun.CryptoHasher('sha256').update(key).digest('hex').slice(0, 40)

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
  async ask(message: object) {
    const i = `${++this.asked}`
    const refused = this.refusals.length
    this.say({ ...message, i })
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
