import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  constants,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import console from 'node:console'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    project: { type: 'string', multiple: true },
    testNamePattern: { type: 'string', short: 't' },
    maxWorkers: { type: 'string' }
  }
})
const [beforeRef, afterRef, ...files] = positionals
if (!beforeRef || !afterRef || files.some(file => file.startsWith('-')))
  throw Error(
    'Usage: npm run gallery:compare -- BEFORE AFTER [story file] [--project phone|laptop] [-t STORY]'
  )

const repo = process.cwd()
const git = (...args) =>
  execFileSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024
  }).trim()
const commit = ref => git('rev-parse', '--verify', ref + '^{commit}')
const before = commit(beforeRef)
const after = commit(afterRef)
if (before === after)
  throw Error('Give two distinct source commits to compare.')
const harness = commit('HEAD')

function listFiles(ref) {
  return git('ls-tree', '-r', '--name-only', ref).split('\n')
}

function isStory(file) {
  return file.startsWith('src/app/') && file.endsWith('.stories.tsx')
}

const fixtures = listFiles(harness).filter(
  file => file.startsWith('.storybook/') || isStory(file)
)
const tools = [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'vitest.gallery.config.ts'
]
const dependencies = join(repo, 'node_modules')
const lock = JSON.parse(git('show', harness + ':package-lock.json'))
const installedLock = join(dependencies, '.package-lock.json')
if (!existsSync(installedLock))
  throw Error('Install the gallery dependencies with npm ci first.')
const installed = JSON.parse(readFileSync(installedLock, 'utf8'))
// Reuse one local installation. Reject a stale installation rather than
// compare with unrecorded dependency versions.
const mismatched = Object.entries(installed.packages).filter(
  ([path, pkg]) =>
    pkg.version !== lock.packages[path]?.version ||
    pkg.integrity !== lock.packages[path]?.integrity
)
const root = lock.packages['']
const missing = [
  ...Object.keys(root.dependencies),
  ...Object.keys(root.devDependencies)
].filter(name => !installed.packages['node_modules/' + name])
if (mismatched.length || missing.length)
  throw Error('The local dependencies differ from HEAD. Run npm ci first.')

const scratch = mkdtempSync(join(tmpdir(), 'poker-gallery-'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const archive = join(scratch, 'source.tar')
const sharedModules = join(scratch, 'modules')
const caches = ['.cache', '.vite', '.vite-temp', '.vitest-cache']

function extract(ref, paths, directory) {
  git('archive', '--format=tar', '--output=' + archive, ref, '--', ...paths)
  execFileSync('tar', ['-xf', archive, '-C', directory])
}

// Vitest imports Storybook's setup file by absolute path. A symlink to
// another checkout puts that file outside the browser test root. Clone the
// installed files once and move the tree into each source directory in turn.
function cloneDependencies() {
  const entries = readdirSync(dependencies).filter(
    name => !caches.includes(name)
  )
  mkdirSync(sharedModules)
  if (process.platform === 'darwin') {
    // macOS cp -c uses clonefile(), falling back to a copy if needed.
    execFileSync('/bin/cp', [
      '-cR',
      ...entries.map(name => join(dependencies, name)),
      sharedModules
    ])
  } else {
    for (const name of entries)
      cpSync(join(dependencies, name), join(sharedModules, name), {
        recursive: true,
        mode: constants.COPYFILE_FICLONE,
        verbatimSymlinks: true
      })
  }
}

function fixtureHash(directory) {
  const hash = createHash('sha256')
  for (const path of fixtures) {
    hash
      .update(path)
      .update('\0')
      .update(sha(readFileSync(join(directory, path))))
  }
  return hash.digest('hex')
}

function render(side, ref, filters, fixture) {
  const directory = join(scratch, side)
  mkdirSync(directory)
  extract(ref, ['src', 'art'], directory)
  // In particular, don't run deleted or historical stories on just one side.
  for (const path of listFiles(ref).filter(isStory))
    rmSync(join(directory, path))
  extract(harness, [...fixtures, ...tools], directory)
  if (fixtureHash(directory) !== fixture)
    throw Error(side + ' received different story fixtures.')
  const modules = join(directory, 'node_modules')
  renameSync(sharedModules, modules)

  console.log(`\n${side}: ${ref}`)
  let test
  try {
    test = spawnSync(
      process.execPath,
      [
        join(modules, 'vitest', 'vitest.mjs'),
        'run',
        '--config',
        'vitest.gallery.config.ts',
        ...filters
      ],
      {
        cwd: directory,
        env: { ...process.env, STORYBOOK_DISABLE_TELEMETRY: '1' },
        stdio: 'inherit'
      }
    )
  } finally {
    // The next source runs in a new directory with fresh Vite caches.
    for (const cache of caches)
      rmSync(join(modules, cache), { recursive: true, force: true })
    renameSync(modules, sharedModules)
  }
  if (test.error) throw test.error
  return {
    pictures: join(directory, 'shots', 'gallery'),
    checksPassed: test.status === 0
  }
}

function readPictures(result, widths) {
  if (!existsSync(result.pictures))
    throw Error(
      'No pictures were captured. Check the story filter and test output.'
    )
  const pictures = new Map()
  for (const file of readdirSync(result.pictures).sort()) {
    const match = /^(\d+)-([a-z0-9-]+)\.png$/.exec(file)
    if (!match) throw Error('Unexpected picture: ' + file)
    const [, viewport, story] = match
    const buffer = readFileSync(join(result.pictures, file))
    const width = buffer.readUInt32BE(16)
    const height = buffer.readUInt32BE(20)
    if (!widths.includes(Number(viewport)) || width !== Number(viewport))
      throw Error('Wrong picture width: ' + file)
    pictures.set(file, { story, width, height, sha256: sha(buffer) })
  }
  if (!pictures.size)
    throw Error('No pictures were captured. Check the story filter.')
  const stories = new Set([...pictures.values()].map(picture => picture.story))
  for (const story of stories) {
    for (const width of widths) {
      if (!pictures.has(`${width}-${story}.png`))
        throw Error(`Missing picture for ${story} at ${width}px`)
    }
  }
  return pictures
}

function comparison(a, b) {
  if ([...a.keys()].join() !== [...b.keys()].join())
    throw Error(
      'Both revisions must capture exactly the same stories and viewports.'
    )
  return [...a].map(([file, previous]) => {
    const current = b.get(file)
    return {
      file,
      changed: previous.sha256 !== current.sha256,
      before: previous,
      after: current
    }
  })
}

function report(output, manifest) {
  const { before, after, fixture, checks, pictures } = manifest
  const rows = pictures.map(({ file, changed }) => {
    const sides = ['before', 'after'].map(
      side =>
        `<figure><figcaption>${side}</figcaption><a href="${side}/${file}"><img src="${side}/${file}" alt="${side} ${file}"></a></figure>`
    )
    return `<section><h2>${file.slice(0, -4)} · ${changed ? 'Different PNGs' : 'Same PNG'}</h2><div class="pair">${sides.join('')}</div></section>`
  })
  const changed = pictures.filter(picture => picture.changed).length
  writeFileSync(
    join(output, 'index.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Gallery comparison</title>
<style>body{font:16px system-ui;margin:24px;color:#17181c}section{margin-bottom:40px}h2{font-size:20px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0;min-width:0}figcaption{margin:8px 0;color:#45484d}img{display:block;max-width:100%;height:auto;border:1px solid #ddd}code{overflow-wrap:anywhere}</style>
<h1>Gallery comparison</h1><p>${changed} of ${pictures.length} pictures differ. Both revisions used the same committed stories, fixtures, dependencies and browser settings.</p>
<p>Before <code>${before}</code> (${checks.before ? 'checks passed' : 'checks failed'})<br>After <code>${after}</code> (${checks.after ? 'checks passed' : 'checks failed'})<br>Fixture <code>${fixture}</code></p>
<p>Click a picture for its original size. PNG differences can include anti-aliasing changes. <a href="comparison.json">Comparison details</a></p>${rows.join('')}</html>`
  )
  console.log(
    `${changed}/${pictures.length} pictures differ: ${join(output, 'index.html')}`
  )
}

try {
  const toolDirectory = join(scratch, 'harness')
  mkdirSync(toolDirectory)
  extract(harness, [...fixtures, ...tools], toolDirectory)
  const { viewports } = await import(
    pathToFileURL(join(toolDirectory, '.storybook/viewports.ts')).href
  )
  const projects = values.project ?? Object.keys(viewports)
  for (const name of projects) {
    if (!viewports[name]) throw Error('Unknown viewport: ' + name)
  }
  const widths = projects.map(name => viewports[name].width)
  const filters = [...files, ...projects.flatMap(name => ['--project', name])]
  if (values.testNamePattern) filters.push('-t', values.testNamePattern)
  if (values.maxWorkers) {
    if (!/^[1-9]\d*$/.test(values.maxWorkers))
      throw Error('--maxWorkers must be a positive integer.')
    filters.push('--maxWorkers', values.maxWorkers)
  }

  const fixture = fixtureHash(toolDirectory)
  cloneDependencies()
  const previous = render('before', before, filters, fixture)
  const current = render('after', after, filters, fixture)
  const pictures = comparison(
    readPictures(previous, widths),
    readPictures(current, widths)
  )
  const manifest = {
    before,
    after,
    harness,
    fixture,
    sourceTrees: {
      before: {
        src: git('rev-parse', before + ':src'),
        art: git('rev-parse', before + ':art')
      },
      after: {
        src: git('rev-parse', after + ':src'),
        art: git('rev-parse', after + ':art')
      }
    },
    dependencyLock: sha(readFileSync(join(toolDirectory, 'package-lock.json'))),
    installedLock: sha(readFileSync(installedLock)),
    node: process.version,
    playwright: installed.packages['node_modules/playwright'].version,
    viewports: Object.fromEntries(
      projects.map(name => [name, viewports[name]])
    ),
    filters,
    checks: {
      before: previous.checksPassed,
      after: current.checksPassed
    },
    pictures
  }
  const outputRoot = join(repo, 'shots', 'compare')
  mkdirSync(outputRoot, { recursive: true })
  const output = mkdtempSync(
    join(outputRoot, `${before.slice(0, 7)}-${after.slice(0, 7)}-`)
  )
  for (const [side, result] of [
    ['before', previous],
    ['after', current]
  ]) {
    mkdirSync(join(output, side))
    for (const { file } of pictures)
      copyFileSync(join(result.pictures, file), join(output, side, file))
  }
  writeFileSync(
    join(output, 'comparison.json'),
    JSON.stringify(manifest, null, 2) + '\n'
  )
  report(output, manifest)
  if (!previous.checksPassed || !current.checksPassed) process.exitCode = 1
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
