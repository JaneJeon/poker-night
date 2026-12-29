import { expect, test } from 'bun:test'
import { byHand, moments } from './moments.ts'
import {
  about,
  imaginable,
  possible,
  QUESTIONS,
  shown,
  whyNever,
  type Moment,
  type Question
} from './situations.ts'

const inPictures = (list: Moment[]) =>
  new Set(
    list.filter(({ view }) => view).flatMap(({ view }) => shown(about(view)))
  )
const happens = new Set(
  [...possible().keys()].flatMap(answers => shown(JSON.parse(answers)))
)

test('every situation that can happen is in the pictures', () => {
  const pictures = inPictures(moments)
  expect(
    [...happens].filter(combination => !pictures.has(combination))
  ).toEqual([])
  const hand = [...inPictures(byHand)].length
  console.log(
    `${happens.size} situations can happen. ${hand} are in the ${byHand.length} moments picked by hand, the rest in ${moments.length - byHand.length} more.`
  )
})

test('what never came up can’t come up, and there’s a reason', () => {
  expect(
    imaginable().filter(
      combination => !happens.has(combination) && !whyNever(combination)
    )
  ).toEqual([])
})

test('what’s said to be impossible doesn’t happen', () => {
  expect([...happens, ...inPictures(byHand)].filter(whyNever)).toEqual([])
})

test('every answer is on the list', () => {
  for (const { view } of moments.filter(moment => moment.view))
    for (const [question, answer] of Object.entries(about(view)))
      expect(QUESTIONS[question as Question].answers).toContain(answer)
})

test('every moment has a name of its own', () => {
  expect(new Set(moments.map(({ name }) => name)).size).toBe(moments.length)
})
