// Render the same real table states from two revisions, with the same screen sizes.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import process from 'node:process'
import console from 'node:console'
import { URL, URLSearchParams } from 'node:url'
/* global document, requestAnimationFrame */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { chromium } from '@playwright/test'

const [beforeRef, afterRef, destination] = process.argv.slice(2)
if (!beforeRef || !afterRef || !destination)
  throw Error('Usage: node scripts/gallery-compare.mjs BEFORE AFTER DIRECTORY')
const output = resolve(destination)
const repo = process.cwd()
const git = (...args) =>
  execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const before = git('rev-parse', `${beforeRef}^{commit}`)
const after = git('rev-parse', `${afterRef}^{commit}`)
const scratch = await mkdtemp(join(tmpdir(), 'poker-gallery-'))
const checkouts = []
const screens = {
  phone: { width: 402, height: 681 },
  laptop: { width: 1470, height: 800 }
}
const moments = {
  phone: [
    'before the first hand',
    'four dealt',
    'your turn, nothing bet',
    'your turn, a bet to call',
    'hands compared',
    'everybody else folded'
  ],
  laptop: ['four dealt', 'your turn, a bet to call', 'hands compared']
}
const scenes = Object.entries(moments).flatMap(([screen, names]) =>
  names.map(name => ({
    screen,
    name,
    id: `${screen}-${name.replaceAll(/[^a-z]+/g, '-').replace(/-$/, '')}`,
    ...screens[screen]
  }))
)
const hash = b => createHash('sha256').update(b).digest('hex')
const run = (cwd, command, args) =>
  execFileSync(command, args, { cwd, stdio: 'inherit' })
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

async function checkout(ref, name) {
  const directory = join(scratch, name)
  git('worktree', 'add', '--detach', directory, ref)
  checkouts.push(directory)
  const install =
    process.env.GALLERY_COMPARE_OFFLINE === '1'
      ? '--offline'
      : '--prefer-offline'
  run(directory, 'npm', ['ci', '--ignore-scripts', install])
  return directory
}

// The fixture belongs to one version only. Both renderers receive those exact bytes.
function fixture(directory) {
  const source =
    "import { moments } from './src/app/situations/moments.ts'; process.stdout.write(JSON.stringify(Object.fromEntries(moments())))"
  const states = JSON.parse(
    execFileSync('node', ['--input-type=module', '-e', source], {
      cwd: directory,
      encoding: 'utf8'
    })
  )
  for (const scene of scenes)
    if (!states[scene.name]) throw Error(`Missing fixture: ${scene.name}`)
  return JSON.stringify(
    Object.fromEntries(
      [...new Set(scenes.map(s => s.name))].map(name => [name, states[name]])
    )
  )
}

async function build(directory, states) {
  await writeFile(join(directory, 'gallery-comparison.json'), states)
  await writeFile(
    join(directory, 'gallery-comparison.html'),
    '<!doctype html><html lang="en"><meta charset="utf-8"><body><div id="root"></div><script type="module" src="/gallery-comparison.tsx"></script></body></html>'
  )
  await writeFile(
    join(directory, 'gallery-comparison.tsx'),
    `
import { createRoot } from 'react-dom/client'
import { createTable } from './src/app/state/play.ts'
import { Table } from './src/app/table/Table.tsx'
import { Symbols } from './src/app/draw/Symbols.tsx'
import './src/app/base.css'
import './src/fonts.css'
import states from './gallery-comparison.json'
const query = new URLSearchParams(location.search)
const screen = { width: Number(query.get('width')), height: Number(query.get('height')) }
const table = createTable()
table.hear(states[query.get('moment')])
createRoot(document.getElementById('root')!).render(<><Symbols/><Table table={table} screen={screen}/></>)
`
  )
  await writeFile(
    join(directory, 'gallery-comparison.vite.ts'),
    `
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
export default defineConfig({ plugins: [react()], build: { outDir: 'dist-comparison', rollupOptions: { input: 'gallery-comparison.html' } } })
`
  )
  run(directory, 'node', [
    'node_modules/vite/bin/vite.js',
    'build',
    '--config',
    'gallery-comparison.vite.ts'
  ])
  return join(directory, 'dist-comparison')
}

async function serve(root) {
  const server = createServer(async (req, res) => {
    const file = resolve(
      root,
      '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    )
    if (!file.startsWith(root + sep)) {
      res.writeHead(404).end()
      return
    }
    try {
      const body = await readFile(file)
      res
        .writeHead(200, {
          'content-type': mime[extname(file)] ?? 'application/octet-stream'
        })
        .end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  return {
    address: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(done => server.close(done))
  }
}

async function capture(browser, directory, label) {
  const server = await serve(directory)
  const results = new Map()
  try {
    await mkdir(join(output, label), { recursive: true })
    for (const scene of scenes) {
      const page = await browser.newPage({
        viewport: { width: scene.width, height: scene.height },
        deviceScaleFactor: 1,
        locale: 'en-US',
        reducedMotion: 'reduce'
      })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      try {
        const query = new URLSearchParams({
          moment: scene.name,
          width: String(scene.width),
          height: String(scene.height)
        })
        await page.goto(`${server.address}/gallery-comparison.html?${query}`)
        const table = page.locator('main.cloth')
        await table.waitFor()
        await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise(done =>
            requestAnimationFrame(() => requestAnimationFrame(done))
          )
        })
        const box = await table.boundingBox()
        if (
          errors.length ||
          !box ||
          box.width !== scene.width ||
          box.height !== scene.height
        )
          throw Error(
            `${label} ${scene.id}: ${errors.join(', ')}; wrong table size ${JSON.stringify(box)}`
          )
        const image = await table.screenshot({
          path: join(output, label, scene.id + '.png'),
          animations: 'disabled'
        })
        results.set(scene.id, hash(image))
      } finally {
        await page.close()
      }
    }
  } finally {
    await server.close()
  }
  return results
}

try {
  const previous = await checkout(before, 'before')
  const current = await checkout(after, 'after')
  const states = fixture(previous)
  const previousBuild = await build(previous, states)
  const currentBuild = await build(current, states)
  const browser = await chromium.launch()
  let a, b
  try {
    a = await capture(browser, previousBuild, 'before')
    b = await capture(browser, currentBuild, 'after')
  } finally {
    await browser.close()
  }
  const rows = scenes.map(scene => ({
    ...scene,
    changed: a.get(scene.id) !== b.get(scene.id),
    before: a.get(scene.id),
    after: b.get(scene.id)
  }))
  const count = rows.filter(row => row.changed).length
  await writeFile(
    join(output, 'comparison.json'),
    JSON.stringify(
      { before, after, fixture: hash(states), scenes: rows },
      null,
      2
    ) + '\n'
  )
  await writeFile(
    join(output, 'index.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Table comparison</title><style>body{font:16px system-ui;margin:24px;color:#17181c}section{margin-bottom:40px}h2{font-size:20px}p{color:#45484d}figure{margin:0;min-width:0}img{display:block;width:100%;height:auto;border:1px solid #ddd}figcaption{margin-bottom:8px;font-size:13px;color:#45484d}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}code{overflow-wrap:anywhere}</style><h1>Table comparison</h1><p>${count} of ${rows.length} pictures differ. Both builds received the same synthetic table states and viewport sizes.</p><p>Before <code>${before}</code><br>After <code>${after}</code> · Fixture <code>${hash(states)}</code></p>${rows.map(r => `<section><h2>${r.name} · ${r.screen} (${r.width}×${r.height})${r.changed ? '' : ' · identical'}</h2><div class="pair"><figure><figcaption>Before</figcaption><a href="before/${r.id}.png"><img src="before/${r.id}.png" alt="Before ${r.name}"></a></figure><figure><figcaption>After</figcaption><a href="after/${r.id}.png"><img src="after/${r.id}.png" alt="After ${r.name}"></a></figure></div></section>`).join('')}</html>`
  )
  console.log(
    `${count}/${rows.length} pictures differ; open ${join(output, 'index.html')}`
  )
} finally {
  for (const directory of checkouts.reverse())
    git('worktree', 'remove', '--force', directory)
  await rm(scratch, { recursive: true, force: true })
}
