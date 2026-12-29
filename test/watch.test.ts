import { describe, expect, test } from 'bun:test'
import { counts, wrong, type Facts } from './watch.ts'

const DAY = 864e5
const NOW = 100 * DAY
const fine: Facts = {
  now: NOW,
  branch: 'master',
  newest: { sha: 'b'.repeat(40), at: NOW - DAY, checks: ['success'] },
  live: { sha: 'b'.repeat(40), checks: ['success'] },
  loose: [],
  merged: [],
  vague: []
}
const says = (change: Partial<Facts>) =>
  wrong({ ...fine, ...change }).join('\n')
const pull = (number: number, body: string, daysAgo = 1) => ({
  number,
  at: NOW - daysAgo * DAY,
  body,
  answers: 'success' as const
})
const TOLD = 'Found by: a person\nKind: hand'

test('nothing wrong, nothing said', () => expect(says({})).toBe(''))

describe('says so when', () => {
  test('the checks watch a branch that isn’t there any more', () =>
    expect(says({ newest: { ...fine.newest, checks: [] } })).toContain(
      'No check ran'
    ))
  test('the host does', () =>
    expect(
      says({ live: { sha: 'a'.repeat(40), checks: ['success'] } })
    ).toContain("What's live is aaaaaaa"))
  test('what’s live failed its checks', () =>
    expect(
      says({ live: { ...fine.live!, checks: ['success', 'failure'] } })
    ).toContain('failed its checks'))
  test('something was pushed straight in', () =>
    expect(says({ loose: ['c'.repeat(40)] })).toContain(
      'without a pull request'
    ))
  test('something was merged with questions open', () =>
    expect(
      says({ merged: [{ ...pull(7, ''), answers: 'failure' }] })
    ).toContain('#7'))
  test('a person points out the same kind for the third time', () => {
    expect(says({ merged: [pull(3, TOLD), pull(2, TOLD)] })).toBe('')
    expect(
      says({ merged: [pull(4, TOLD), pull(3, TOLD), pull(2, TOLD)] })
    ).toContain('wrong level')
    expect(
      says({ merged: [pull(4, TOLD), pull(3, TOLD), pull(2, TOLD, 30)] })
    ).toBe('')
  })
})

test('a new version gets half an hour', () => {
  expect(
    says({ newest: { sha: 'd'.repeat(40), at: NOW - 6e5, checks: [] } })
  ).toBe('')
})

test('counts who found it', () => {
  const merged = [
    pull(4, TOLD),
    pull(3, 'Found by: a check'),
    pull(2, 'Found by: new'),
    pull(1, 'Found by: a person\nKind: new, too slow')
  ]
  expect(counts(merged)).toBe(
    'Of the last 3 repairs, a person had to point out 2, a check found 1, and whoever built it noticed 0. Of the 2 from a person, 1 were of a kind we already knew.'
  )
})
