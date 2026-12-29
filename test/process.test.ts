// docs/PROCESS.md isn't only words: every rule and every kind of mistake in it names what holds it, and that has to be there.
import fs from 'node:fs'
import { expect, test } from 'bun:test'
import { KINDS } from './asked.ts'

const ROOT = `${import.meta.dirname}/..`
const page = fs.readFileSync(`${ROOT}/docs/PROCESS.md`, 'utf8')

function rows(heading: string) {
  const section = page.split(`\n## ${heading}\n`)[1].split('\n## ')[0]
  const table = section.split('\n').filter(line => line.startsWith('|'))
  return table.slice(2).map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
}
const files = (cell: string) => [...cell.matchAll(/`((?:test|e2e|src|\.github)\/[^`]+)`/g)].map(match => match[1])
const isThere = (file: string) => fs.existsSync(`${ROOT}/${file}`)

test('every rule is held by something that’s there, and at most three by a person', () => {
  const rules = rows('The rules')
  const checked = rules.filter(([, by]) => by !== 'A person')
  expect(rules.length - checked.length).toBeLessThanOrEqual(3)
  expect(checked.filter(([, by]) => !files(by).length || !files(by).every(isThere))).toEqual([])
})

test('the kinds are the ones a pull request is asked about, and what catches them is there', () => {
  const kinds = rows('The kinds of mistake')
  expect(kinds.map(([kind]) => kind.replaceAll('`', ''))).toEqual(KINDS)
  expect(kinds.filter(([, , by]) => !by.startsWith('Nothing') && !files(by).length)).toEqual([])
  expect(kinds.filter(([, , by]) => !files(by).every(isThere))).toEqual([])
})
