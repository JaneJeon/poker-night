import { expect, test } from 'bun:test'
import { byHand, moments } from './moments.ts'
import {
  about,
  happens,
  HANDS,
  imaginable,
  QUESTIONS,
  shown,
  whyNever,
  type Moment,
  type Question
} from './situations.ts'

const handOf = ({ name }: Moment) =>
  Object.keys(HANDS).find(hand => name.includes(`: ${hand}`))
const inPictures = (list: Moment[]) =>
  new Set(
    list
      .filter(({ view, doing }) => view && !doing)
      .flatMap(({ view }) => shown(about(view)))
  )
const withHands = new Set(
  moments
    .filter(handOf)
    .flatMap(moment => shown(about(moment.view), handOf(moment)))
)
const possible = happens()

test('every situation that can happen is in the pictures', () => {
  const pictures = new Set([...inPictures(moments), ...withHands])
  expect(
    [...possible].filter(combination => !pictures.has(combination))
  ).toEqual([])
  console.log(
    `${possible.size} situations can happen. ${inPictures(byHand).size} are in the ${byHand.length} moments picked by hand, the rest in ${moments.length - byHand.length} more.`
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
  expect([...possible, ...inPictures(byHand)].filter(whyNever)).toEqual([])
})

test('every answer is on the list', () => {
  for (const { view } of moments.filter(moment => moment.view))
    for (const [question, answer] of Object.entries(about(view)))
      expect(QUESTIONS[question as Question].answers).toContain(answer)
})

test('every moment has a name of its own', () => {
  expect(new Set(moments.map(({ name }) => name)).size).toBe(moments.length)
})
