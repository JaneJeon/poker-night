// Makes dist/, a folder that runs on its own: index.tsx, the whole server in one file, page.html, everything a browser needs,
// and the pictures. The host builds it from the repository after every push to master (Dockerfile).
import { mkdirSync } from 'node:fs'
import { PAGE } from './src/page'
const sha = (b: string | ArrayBuffer) =>
  new Bun.CryptoHasher('sha256').update(b).digest('hex')
const art = sha(await Bun.file('art/courts.webp').arrayBuffer())
const door = sha(await Bun.file('art/door.jpg').arrayBuffer())
const page = PAGE.replaceAll(
  '/art/ART.webp',
  `/art/${art.slice(0, 16)}.webp`
).replaceAll('/art/DOOR.jpg', `/art/${door.slice(0, 16)}.jpg`)
const { outputs } = await Bun.build({
  entrypoints: ['src/server.ts'],
  target: 'bun'
})
let out = await outputs[0].text()
out = out
  .replace('ARTHASH', art.slice(0, 16))
  .replace('DOORHASH', door.slice(0, 16))
mkdirSync('dist', { recursive: true })
await Bun.write('dist/index.tsx', out)
await Bun.write('dist/page.html', page)
for (const f of ['courts.webp', 'door.jpg'])
  await Bun.write(`dist/${f}`, Bun.file(`art/${f}`))
console.log(`index.tsx ${(out.length / 1024).toFixed(1)} KB ${sha(out)}
page.html ${(page.length / 1024).toFixed(1)} KB ${sha(page)}`)
