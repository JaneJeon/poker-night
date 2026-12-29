// Family poker. This little file is all that Railway runs. The table itself is a file on the disk beside the scores,
// known by its fingerprint, so a new version is: set SERVER to the new fingerprint, then send the file (send.sh).
// Nothing but that exact file is ever accepted or run.
const code = Bun.env.SERVER ?? '', dir = Bun.env.DATA_DIR ?? '/data', at = `${dir}/server-${code.slice(0, 16)}.ts`
const print = (b: ArrayBuffer) => new Bun.CryptoHasher('sha256').update(b).digest('hex')
const here = async () => (await Bun.file(at).exists()) && print(await Bun.file(at).arrayBuffer()) === code
if (!(await here())) await new Promise<void>(go => {
  const wait = Bun.serve({
    port: Number(Bun.env.PORT ?? 3000),
    async fetch(req) {
      const { pathname } = new URL(req.url)
      if (pathname === '/health') return new Response('waiting for the server file') // Railway only lets people in once this says yes
      if (req.method !== 'PUT' || pathname !== '/files/server') return new Response('One moment, the table is being set up.', { status: 503, headers: { 'retry-after': '10' } })
      if (Number(req.headers.get('content-length') ?? 1e9) > 3e5) return new Response('too big', { status: 413 })
      const body = await req.arrayBuffer()
      if (print(body) !== code) return new Response('not that file', { status: 403 })
      await Bun.write(at, body)
      setTimeout(() => wait.stop(true).then(() => go()), 300)
      return new Response('kept')
    },
  })
})
await import(at)
