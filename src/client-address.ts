import { isIP, SocketAddress } from 'node:net'

// Accept only a single address. Canonicalise IPv4-mapped IPv6 and count each
// IPv6 /64 together, including addresses that use compressed zeroes.
function networkOf(address: string | undefined): string | undefined {
  if (!address) return
  const version = isIP(address)
  if (version === 4) return address
  if (version !== 6) return

  const ip = new SocketAddress({ address, family: 'ipv6' }).address
  if (ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) return ip.slice(7)

  const [before, after] = ip.split('::')
  const first = before ? before.split(':') : []
  const last = after ? after.split(':') : []
  const zeroes =
    after === undefined
      ? []
      : Array<string>(8 - first.length - last.length).fill('0')
  return [...first, ...zeroes, ...last].slice(0, 4).join(':')
}

export function clientAddress(
  remote: string | undefined,
  realIp: string | undefined,
  behindRailway: boolean
): string {
  // Railway's public HTTP edge replaces X-Real-IP, including for recognised
  // Cloudflare traffic. This assumes other services in its environment are
  // trusted and there is no public TCP proxy. Outside Railway, use the socket.
  return (
    (behindRailway ? networkOf(realIp) : undefined) ?? networkOf(remote) ?? ''
  )
}
