import { expect, test } from 'vitest'
import { possible } from '../e2e/situations/evenings.ts'
import {
  coveredBy,
  happens,
  imaginable,
  missing,
  whyNever
} from '../e2e/situations/index.ts'
import { about, QUESTIONS, type Question } from '../e2e/situations/questions.ts'

const observed = happens()
const declared = imaginable()

test('the named combinations have either a witness or a reason they cannot occur', () => {
  expect(new Set(declared).size).toBe(declared.length)
  expect(
    declared.filter(
      combination => !observed.has(combination) && !whyNever(combination)
    )
  ).toEqual([])
  expect(
    [...observed].filter(combination => !declared.includes(combination))
  ).toEqual([])
  console.log(
    `${observed.size} observed combinations of ${declared.length} declared combinations; ${declared.length - observed.size} excluded.`
  )
})

test('a combination declared impossible is never observed', () => {
  expect([...observed].filter(whyNever)).toEqual([])
})

test('every observed answer belongs to its named question', () => {
  for (const view of possible().values())
    for (const [question, answer] of Object.entries(about(view)))
      expect(QUESTIONS[question as Question].answers).toContain(answer)
})

test('the generator selects pictures covering the observed combinations', () => {
  const pictures = missing([])
  const covered = coveredBy(pictures)
  expect(
    [...observed].filter(combination => !covered.has(combination))
  ).toEqual([])
  expect(new Set(pictures.map(moment => moment.name)).size).toBe(
    pictures.length
  )
})
