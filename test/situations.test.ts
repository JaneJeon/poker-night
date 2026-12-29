import { expect, test } from 'vitest'
import { everyMoment, moments, type Moment } from '../e2e/moments.ts'
import { HANDS } from '../e2e/situations/hands.ts'
import {
  happens,
  imaginable,
  shown,
  whyNever
} from '../e2e/situations/index.ts'
import {
  about,
  QUESTIONS,
  type Question,
  type View
} from '../e2e/situations/questions.ts'

const handOf = ({ name }: Moment) =>
  Object.keys(HANDS).find(hand => name.includes(`: ${hand}`))
const inPictures = (list: Moment[]) =>
  new Set(
    list
      .filter(({ view, doing }) => view && !doing)
      .flatMap(({ view }) => shown(about(view as View)))
  )
const withHands = new Set(
  everyMoment
    .filter(handOf)
    .flatMap(moment => shown(about(moment.view as View), handOf(moment)))
)
const possible = happens()

test('every situation that can happen is in the pictures', () => {
  const pictures = new Set([...inPictures(everyMoment), ...withHands])
  expect(
    [...possible].filter(combination => !pictures.has(combination))
  ).toEqual([])
  console.log(
    `${possible.size} situations can happen. ${inPictures(moments).size} are in the ${moments.length} moments picked by hand, the rest in ${everyMoment.length - moments.length} more.`
  )
})

test('what never came up can’t come up, and there’s a reason', () => {
  expect(
    imaginable().filter(
      combination => !possible.has(combination) && !whyNever(combination)
    )
  ).toEqual([])
})

test('what’s said to be impossible doesn’t happen', () => {
  expect([...possible, ...inPictures(moments)].filter(whyNever)).toEqual([])
})

test('every answer is on the list', () => {
  for (const { view } of everyMoment.filter(moment => moment.view))
    for (const [question, answer] of Object.entries(about(view as View)))
      expect(QUESTIONS[question as Question].answers).toContain(answer)
})

test('every moment has a name of its own', () => {
  expect(new Set(everyMoment.map(({ name }) => name)).size).toBe(
    everyMoment.length
  )
})
