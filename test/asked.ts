// Reads a pull request and asks what somebody would otherwise have to remember to ask. Runs on every one (.github/workflows/answers.yml).
// Wherever it can, it looks at what the change does and not at what's said about it. Only where it can't, it wants a line.
//
//   BASE=origin/master BODY="$(cat text.md)" bun test/asked.ts
//
// ALONE=phone or ALONE=laptop says that only the stills of that device changed (changed.ts).
// The kinds of mistake, and what catches each of them, are in docs/PROCESS.md.
import { execFileSync } from 'node:child_process'

export const KINDS = ['mark', 'hand', 'moment', 'situation', 'lost', 'likeness']

export interface Change {
  files: string[]
  /** Checks, named expectations and things to keep that were there before and aren't any more. */
  gone: string[]
  /** Looks and buttons the page didn't have before. */
  fresh: string[]
  /** Layout faults that weren't there before and are only written down in test/known.txt. */
  putUpWith: string[]
  /** The text of the pull request. */
  body: string
  /** The one device whose stills changed, if the other's didn't. */
  alone?: string
}

const SEEN = /^(src|art|public)\/|^index\.html$/
const MODEL = /^(MODEL|RULES)\.md$|^docs\/EXPECTATIONS\.md$/
const CHECK = /^(test|e2e|\.github)\//

/** What stands behind "Name:" in the text. The comments of the template don't count. */
export function line(body: string, name: string) {
  const said = body.replace(/<!--[\s\S]*?-->/g, '')
  const found = said.match(new RegExp(`^[\\s*-]*${name}:[ \\t]*(.*)$`, 'mi'))
  return found?.[1].replace(/[*_`]/g, '').trim() ?? ''
}

const isReason = (text: string) =>
  text.split(/\s+/).filter(word => /\p{L}/u.test(word)).length >= 4
const mentions = (text: string, name: string) =>
  new RegExp(`(^|[^\\w-])${name}($|[^\\w-])`).test(text)

/** What still has to be answered. */
export function asked({
  files,
  gone,
  fresh,
  putUpWith,
  body,
  alone
}: Change): string[] {
  const out: string[] = []
  const touches = (what: RegExp) => files.some(file => what.test(file))
  const foundBy = line(body, 'Found by').toLowerCase()

  if (touches(SEEN)) {
    if (!touches(MODEL) && !isReason(line(body, 'Model')))
      out.push(
        'This changes what people see or do, and neither MODEL.md nor docs/EXPECTATIONS.md. Change them, or say where they already say it: "Model: ..."'
      )
    if (!/^(a person|a check|whoever built it|new)/.test(foundBy))
      out.push(
        'Who noticed? "Found by: a person", "a check", "whoever built it", or "new" if it isn’t a repair.'
      )
  }

  if (foundBy.startsWith('a person')) {
    const kind = line(body, 'Kind').toLowerCase()
    const isKnown = KINDS.includes(kind.split(/[\s,.:]/)[0])
    const isAdded = /^new\b/.test(kind) && files.includes('docs/PROCESS.md')
    if (!isKnown && !isAdded)
      out.push(
        `A person had to point this out. Which kind is it? "Kind: ${KINDS.join(' | ')}". None of these: "Kind: new", and add it to docs/PROCESS.md.`
      )
    if (!isReason(line(body, 'Missed because')))
      out.push(
        'docs/PROCESS.md says what should catch that kind. Why didn’t it? "Missed because: ..."'
      )
    if (!touches(CHECK) && !isReason(line(body, 'From now on')))
      out.push(
        'Nothing that runs by itself changed, so the next one gets through as well. Change a check, or say why none can catch it: "From now on: ..."'
      )
  }

  const unsaid = fresh.filter(
    name => !mentions(line(body, 'New on the screen'), name)
  )
  if (unsaid.length)
    out.push(
      `New on the screen, by their names in the code: ${unsaid.join(', ')}. For each: is it a thing on a real table, one of the four signs, a label (on which thing?), or a button (who would say it, about what?). "New on the screen: name is ..., name is ..."`
    )
  if (gone.length && !isReason(line(body, 'Gone')))
    out.push(
      `These were there before and aren't any more: ${gone.join(', ')}. What looks after them now? "Gone: ..."`
    )
  if (putUpWith.length && !isReason(line(body, 'Put up with')))
    out.push(
      `New layout faults, added to test/known.txt instead of being repaired: ${putUpWith.join(', ')}. Why for now? "Put up with: ..."`
    )
  if (alone && !isReason(line(body, `Only on the ${alone}`)))
    out.push(
      `Only the stills of the ${alone} changed. Most of what's true on one device is true on the other. Do it there too, or say why not: "Only on the ${alone}: ..."`
    )
  return out
}

/** What somebody might miss: expectations by their name, and what MODEL.md says has to be kept. */
export function keepsakes(expectations: string, model: string) {
  const named = [...expectations.matchAll(/^\| `([\w.-]+)`/gm)].map(
    match => match[1]
  )
  const kept = model.split('\n## Keep these')[1]?.split('\n## ')[0] ?? ''
  return [
    ...named,
    ...[...kept.matchAll(/^- (.*)/gm)].map(match => `"${match[1]}"`)
  ]
}

/** Everything the page can draw with a look of its own, and every button, by their names in the code. */
export function looks(code: string) {
  const attributes = [
    ...code.matchAll(/class="((?:[^"`$]|\$\{(?:[^{}]|\{[^}]*\})*\})*)"/g)
  ].map(match => match[1])
  const fixed = attributes.map(text => text.replace(/\$\{[^}]*\}/g, ' '))
  const chosen = attributes.flatMap(text =>
    [...text.matchAll(/'([\w -]+)'/g)].map(match => match[1])
  )
  const buttons = [...code.matchAll(/\bbtn\(\s*'(\w+)'|data-do="(\w+)"/g)].map(
    match => match[1] ?? match[2]
  )
  const names = [...fixed, ...chosen, ...buttons].flatMap(text =>
    text.split(/\s+/)
  )
  return new Set(names.filter(name => name.length > 1))
}

const git = (...args: string[]) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 1e8,
    stdio: ['ignore', 'pipe', 'ignore']
  })

function read(commit: string, file: string) {
  try {
    return git('show', `${commit}:${file}`)
  } catch {
    return '' // it isn't there in that commit
  }
}

function page(commit: string) {
  const sources = git('ls-tree', '-r', '--name-only', commit, 'src')
    .split('\n')
    .filter(file => /\.tsx?$/.test(file))
  return looks(sources.map(file => read(commit, file)).join('\n'))
}

/** What a change does, as far as git can tell. */
export function change(
  base: string,
  head: string
): Omit<Change, 'body' | 'alone'> {
  const from = git('merge-base', base, head).trim()
  const rows = git('diff', '--name-status', '-M', from, head)
    .split('\n')
    .filter(Boolean)
    .map(row => row.split('\t'))
  const deletedChecks = rows
    .filter(
      ([status, file]) =>
        status === 'D' && /^(test|e2e)\/.*\.[cm]?[jt]s$/.test(file)
    )
    .map(([, file]) => file)
  const kept = (commit: string) =>
    keepsakes(read(commit, 'docs/EXPECTATIONS.md'), read(commit, 'MODEL.md'))
  const keptNow = kept(head)
  const pageBefore = page(from)
  const faultsBefore = read(from, 'test/known.txt').split('\n')
  const faults =
    faultsBefore.length > 1 ? read(head, 'test/known.txt').split('\n') : []
  return {
    files: rows.flatMap(([, ...files]) => files),
    gone: [
      ...deletedChecks,
      ...kept(from).filter(name => !keptNow.includes(name))
    ],
    fresh: [...page(head)].filter(name => !pageBefore.has(name)),
    putUpWith: faults.filter(fault => !faultsBefore.includes(fault))
  }
}

if (import.meta.main) {
  const { BASE, HEAD = 'HEAD', BODY = '', ALONE, CI } = process.env
  const open = asked({ ...change(BASE!, HEAD), body: BODY, alone: ALONE })
  for (const question of open)
    console.log(CI ? `::error::${question}` : `- ${question}`)
  if (!open.length) console.log('Nothing left to answer.')
  process.exit(open.length ? 1 : 0)
}
