// Looks after the checks. Once an hour it asks GitHub whether they still run, whether what's live is the newest version and passed them,
// whether anything went in around them, and who finds the faults. The answer is one issue, always the same one, open while something is
// wrong (.github/workflows/watch.yml).
//
//   bun test/watch.ts OWNER/REPO            prints it
//   bun test/watch.ts OWNER/REPO --write    puts it in the issue
//   bun test/watch.ts OWNER/REPO --alive    fails when the watch hasn't run for two days; every pull request asks that
import { execFileSync } from 'node:child_process'
import { KINDS, line } from './asked.ts'

const TITLE = 'How our checks are doing'
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

type Result = 'success' | 'failure' | '' // '' while it runs
interface Version {
  sha: string
  checks: Result[]
}
interface Merged {
  number: number
  at: number
  body: string
  /** How the check that asks the questions ended. */
  answers: Result
}
export interface Facts {
  now: number
  branch: string
  newest: Version & { at: number }
  live: Version | null
  /** Versions that went in without a pull request. */
  loose: string[]
  /** Newest first. */
  merged: Merged[]
  /** Open issues written by agents that don't say when they're done. */
  vague: number[]
}

const foundBy = ({ body }: Merged) => line(body, 'Found by').toLowerCase()
const kindOf = ({ body }: Merged) =>
  line(body, 'Kind')
    .toLowerCase()
    .split(/[\s,.:]/)[0]
const isTold = (pull: Merged) => foundBy(pull).startsWith('a person')
const short = (sha: string) => sha.slice(0, 7)
const list = (pulls: Merged[]) =>
  pulls.map(({ number }) => `#${number}`).join(', ')

export function wrong({
  now,
  branch,
  newest,
  live,
  loose,
  merged,
  vague
}: Facts): string[] {
  const out: string[] = []
  const isSettled = now - newest.at > 30 * MINUTE

  if (isSettled && !newest.checks.length)
    out.push(
      `No check ran on ${short(newest.sha)}, the newest version of \`${branch}\`. Do the workflows still watch the right branch?`
    )
  if (isSettled && live?.sha !== newest.sha)
    out.push(
      `What's live is ${live ? short(live.sha) : 'unknown'}, and the newest version is ${short(newest.sha)}. Does the host still watch the right branch?`
    )
  if (live?.checks.includes('failure'))
    out.push(`What's live, ${short(live.sha)}, failed its checks.`)
  if (loose.length)
    out.push(
      `Went in without a pull request, so nothing asked about them: ${loose.map(short).join(', ')}.`
    )

  const unanswered = merged.filter(
    ({ answers, at }) => answers === 'failure' && now - at < 7 * DAY
  )
  if (unanswered.length)
    out.push(`Went in with questions left to answer: ${list(unanswered)}.`)
  if (vague.length)
    out.push(
      `Nobody can tell when these are done, they have no "Done when": ${vague.map(number => `#${number}`).join(', ')}.`
    )

  for (const kind of KINDS) {
    const again = merged.filter(
      pull => isTold(pull) && kindOf(pull) === kind && now - pull.at < 14 * DAY
    )
    if (again.length >= 3)
      out.push(
        `A person had to point out \`${kind}\` ${again.length} times in two weeks (${list(again)}), though each time something was changed so it wouldn't come back. The check is at the wrong level. Before repairing the next one, change how the thing is built, or which cases the check makes.`
      )
  }
  return out
}

export function counts(merged: Merged[]) {
  const repairs = merged
    .filter(pull => /^(a person|a check|whoever)/.test(foundBy(pull)))
    .slice(0, 20)
  if (!repairs.length) return 'No repairs on record yet.'
  const told = repairs.filter(isTold)
  const by = (who: string) =>
    repairs.filter(pull => foundBy(pull).startsWith(who)).length
  const known = told.filter(pull => KINDS.includes(kindOf(pull))).length
  return `Of the last ${repairs.length} repairs, a person had to point out ${told.length}, a check found ${by('a check')}, and whoever built it noticed ${by('whoever')}. Of the ${told.length} from a person, ${known} were of a kind we already knew.`
}

function report(facts: Facts) {
  const open = wrong(facts)
  return `${open.length ? open.map(item => `- [ ] ${item}`).join('\n') : 'Nothing is wrong that can be seen from here.'}

${counts(facts.merged)}

A fault that a person noticed and nobody wrote down doesn't show here. Only that person can say whether the numbers are right.

Looked at on ${new Date(facts.now).toISOString().slice(0, 16).replace('T', ' ')} UTC by \`test/watch.ts\`. The kinds, and what catches them, are in \`docs/PROCESS.md\`.`
}

// ---------------------------------------------------------------- asking GitHub

const [repo, mode] = process.argv.slice(2)
const gh = (...args: string[]) =>
  JSON.parse(
    execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1e8 })
  )
const get = (what: string) =>
  gh(what ? `repos/${repo}/${what}` : `repos/${repo}`)

function checks(sha: string): Result[] {
  const runs = get(`commits/${sha}/check-runs?per_page=100`).check_runs
  const isCheck = ({ app, name }: any) =>
    app.slug === 'github-actions' &&
    !['watch', 'answers', 'pictures'].includes(name)
  return runs.filter(isCheck).map(({ conclusion }: any) => conclusion ?? '')
}

function live(): Version | null {
  const isUp = ({ id }: any) =>
    get(`deployments/${id}/statuses?per_page=5`).some(
      ({ state }: any) => state === 'success'
    )
  const deployment = get('deployments?per_page=15').find(isUp)
  return deployment
    ? { sha: deployment.sha, checks: checks(deployment.sha) }
    : null
}

function facts(): Facts {
  const { default_branch: branch } = get('')
  const newest = get(`commits/${branch}`)

  // Only what went in after the watch did had anything to answer.
  const start = get(`commits?path=test/watch.ts&sha=${branch}&per_page=100`).at(
    -1
  )
  const since = start ? Date.parse(start.commit.committer.date) : Infinity
  const later = start
    ? get(
        `commits?sha=${branch}&since=${start.commit.committer.date}&per_page=60`
      ).filter(({ sha }: any) => sha !== start.sha)
    : []
  const pulls = get(
    `pulls?state=closed&base=${branch}&sort=updated&direction=desc&per_page=60`
  ).filter(({ merged_at }: any) => Date.parse(merged_at ?? '') > since)
  const answers = (sha: string): Result =>
    get(`commits/${sha}/check-runs?check_name=answers`).check_runs[0]
      ?.conclusion ?? ''

  const issues = get('issues?state=open&per_page=100').filter(
    ({ pull_request, title }: any) => !pull_request && title !== TITLE
  )
  const isVague = ({ body }: any) =>
    /Claude Code/.test(body ?? '') && !/done when|- \[ \]/i.test(body)

  return {
    now: Date.now(),
    branch,
    newest: {
      sha: newest.sha,
      at: Date.parse(newest.commit.committer.date),
      checks: checks(newest.sha)
    },
    live: live(),
    loose: later
      .map(({ sha }: any) => sha)
      .filter((sha: string) => !get(`commits/${sha}/pulls`).length),
    merged: pulls
      .map(({ number, merged_at, body, head }: any) => ({
        number,
        at: Date.parse(merged_at),
        body: body ?? '',
        answers: answers(head.sha)
      }))
      .sort((a: Merged, b: Merged) => b.at - a.at),
    vague: issues.filter(isVague).map(({ number }: any) => number)
  }
}

function write(text: string, isOpen: boolean) {
  const fields = ['-f', `body=${text}`]
  const mine = get(
    'issues?state=all&creator=app/github-actions&per_page=50'
  ).find(({ title }: any) => title === TITLE)
  if (mine)
    gh(
      '-X',
      'PATCH',
      `repos/${repo}/issues/${mine.number}`,
      ...fields,
      '-f',
      `state=${isOpen ? 'open' : 'closed'}`
    )
  else if (isOpen)
    gh('-X', 'POST', `repos/${repo}/issues`, '-f', `title=${TITLE}`, ...fields)
}

function isAlive() {
  const last = get('actions/workflows/watch.yml/runs?status=success&per_page=1')
    .workflow_runs[0]
  return !!last && Date.now() - Date.parse(last.created_at) < 2 * DAY
}

if (import.meta.main && mode === '--alive') {
  if (!isAlive()) {
    console.log(
      '::error::Nobody has looked after the checks for two days. Start it by hand and see why: gh workflow run watch.yml'
    )
    process.exit(1)
  }
} else if (import.meta.main) {
  const now = facts()
  const text = report(now)
  console.log(text)
  if (mode === '--write') write(text, wrong(now).length > 0)
}
