// Makes the two things that go to Railway: dist/index.tsx, the whole server in one file, and dist/page.html, everything a
// browser needs. Railway itself only runs src/boot.ts. It knows both by fingerprint (SERVER and PAGE), so after a change:
// build, set those two to what this prints, and send the files with send.sh.
import { mkdirSync } from 'node:fs'
import { PAGE } from './src/page'
const sha = (b: string | ArrayBuffer) => new Bun.CryptoHasher('sha256').update(b).digest('hex')
const art = sha(await Bun.file('art/courts.webp').arrayBuffer())
const door = sha(await Bun.file('art/door.jpg').arrayBuffer())
const page = PAGE.replaceAll('/art/ART.webp', `/art/${art.slice(0, 16)}.webp`).replaceAll('/art/DOOR.jpg', `/art/${door.slice(0, 16)}.jpg`)
let out = '// Family poker, the server. Built from src/ by build.ts: edit there, not here.\n'
for (const p of ['engine', 'bot', 'server']) {
  let s = await Bun.file(`src/${p}.ts`).text()
  s = s.replace(/^import .* from '\.\/.*'\n/gm, '').replace(/^export (?=(const|function|class|interface|type)\b)/gm, '')
  if (p === 'server') s = s.replace(/\bE\.(?=[A-Za-z])/g, '')
  out += `\n// ================================ ${p}\n\n${s.trim()}\n`
}
// Joined files share one set of names. Two functions with the same name would quietly become one.
const names = [...out.matchAll(/^(?:async )?(?:function|const|let|class) (\w+)/gm)].map(m => m[1]), twice = names.filter((n, i) => names.indexOf(n) !== i)
if (twice.length) throw new Error('used twice: ' + twice.join(', '))
out = out.replace('PAGEHASH', sha(page)).replace('ARTHASH', art).replace('DOORHASH', door)
mkdirSync('dist', { recursive: true })
await Bun.write('dist/index.tsx', out)
await Bun.write('dist/page.html', page)
console.log(`index.tsx ${(out.length / 1024).toFixed(1)} KB ${sha(out)}\npage.html ${(page.length / 1024).toFixed(1)} KB ${sha(page)}\ndoor ${door}`)
