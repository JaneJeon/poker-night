import { afterAll, expect, test } from 'vitest'
import { clientAddress } from '../src/client-address.ts'
import { ROOMS_PER_HOUR } from '../src/store.ts'
import { askForRoom, closeEverything, startServer } from './table.ts'

afterAll(closeEverything)

test('normalises different spellings and addresses of the same IPv6 household', () => {
  const address = (ip: string) => clientAddress('127.0.0.1', ip, true)
  expect(address('2001:DB8::1')).toBe(address('2001:0db8:0:0:abcd:0:0:2'))
  expect(address('2001:db8:0:1::1')).not.toBe(address('2001:db8::1'))
  expect(address('2001:db8::1:2:3:4')).not.toBe(address('2001:db8::1:2:3:4:5'))
  expect(address('::ffff:c000:201')).toBe(address('192.0.2.1'))
  expect(address('::ffff:192.0.2.1')).toBe(address('192.0.2.1'))
})

test('uses the socket when the address is missing or invalid', () => {
  expect(clientAddress('::ffff:192.0.2.1', undefined, true)).toBe('192.0.2.1')
  expect(clientAddress('192.0.2.1', '203.0.113.1, 203.0.113.2', true)).toBe(
    '192.0.2.1'
  )
  expect(clientAddress('192.0.2.1', 'unknown', true)).toBe('192.0.2.1')
})

test('room creation uses separate Railway addresses and ignores other forwarding headers', async () => {
  const server = await startServer({ REDIS_URL: '' })
  for (let i = 0; i < ROOMS_PER_HOUR; i++) {
    expect(
      (
        await askForRoom(server, {
          'x-real-ip': '192.0.2.1',
          'cf-connecting-ip': `203.0.113.${i + 1}`,
          'x-forwarded-for': `198.51.100.${i + 1}`
        })
      ).status
    ).toBe(201)
  }
  expect(
    (
      await askForRoom(server, {
        'x-real-ip': '192.0.2.1',
        'cf-connecting-ip': '203.0.113.100',
        'x-forwarded-for': '198.51.100.100'
      })
    ).status
  ).toBe(429)
  expect((await askForRoom(server, { 'x-real-ip': '192.0.2.2' })).status).toBe(
    201
  )
})

test('a directly reached server ignores caller-supplied address headers', async () => {
  const server = await startServer({
    REDIS_URL: '',
    RAILWAY_ENVIRONMENT_ID: ''
  })
  // localhost can connect over IPv4 or IPv6, which have separate limits.
  // Every request in this test must come from the same socket address.
  server.http = `http://127.0.0.1:${server.port}`
  for (let i = 0; i < ROOMS_PER_HOUR; i++) {
    expect((await askForRoom(server)).status).toBe(201)
  }
  expect(
    (
      await askForRoom(server, {
        'x-real-ip': '192.0.2.1',
        'cf-connecting-ip': '192.0.2.1',
        'x-forwarded-for': '192.0.2.1'
      })
    ).status
  ).toBe(429)
})
