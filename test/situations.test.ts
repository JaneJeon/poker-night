import { expect, test } from 'vitest'
import { browserMoments, everyMoment, layoutMoments } from '../e2e/moments.ts'
import { possible } from '../e2e/situations/evenings.ts'
import { HANDS } from '../e2e/situations/hands.ts'
import {
  coveredBy,
  happens,
  imaginable,
  missing,
  shown,
  whyNever
} from '../e2e/situations/index.ts'
import {
  about,
  QUESTIONS,
  type Question,
  type View
} from '../e2e/situations/questions.ts'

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

test('hand action exclusions agree with the actions available on real views', () => {
  const available = new Set<string>()
  for (const view of possible().values()) {
    const answers = about(view)
    for (const [name, action] of Object.entries(HANDS))
      if (action.available(view))
        for (const combination of shown(answers, name))
          available.add(combination)
  }
  expect([...available].filter(whyNever)).toEqual([])
  expect(
    [...available].filter(combination => !observed.has(combination))
  ).toEqual([])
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

const allPictures = everyMoment()

test('the stills scheduled on each layout cover the observed combinations', () => {
  expect(new Set(allPictures.map(picture => picture.name)).size).toBe(
    allPictures.length
  )
  expect([...coveredBy(allPictures)].filter(whyNever)).toEqual([])
  for (const device of ['phone', 'laptop']) {
    const scheduled = ['en', 'ko'].flatMap(lang =>
      layoutMoments(allPictures, device, lang).map(({ moment }) => moment)
    )
    const covered = coveredBy(scheduled)
    expect(
      [...observed].filter(combination => !covered.has(combination)),
      device
    ).toEqual([])
    for (const [index, moment] of allPictures.entries())
      expect(
        scheduled.filter(picture => picture === moment),
        `${device}: ${moment.name}`
      ).toHaveLength(index < browserMoments.length ? 2 : 1)
  }
})

test('a returning person alone with one red chip gets a generated still', () => {
  const combination = 'you: wait for more people + your chips: no whites'
  expect(observed.has(combination)).toBe(true)
  expect(coveredBy(browserMoments).has(combination)).toBe(false)
  const witness = allPictures.find(
    picture => !picture.doing && coveredBy([picture]).has(combination)
  )!
  expect(witness).toBeDefined()
  const view = witness.view as Exclude<View, { sealed: unknown }>
  expect(view.hands).toBeGreaterThan(0)
  expect(view.hand).toBeNull()
  expect(view.players).toHaveLength(1)
  expect(view.players[0].has).toEqual([0, 1, 0])
})

// Existing rooms may include lone seats left by the older Not me behavior.
test('old saved singleton rooms stay represented even without random evenings', () => {
  const views = [...possible(0).values()].map(about)
  for (const chips of ['none', 'one colour gone', 'no whites'])
    expect(views).toContainEqual(
      expect.objectContaining({
        people: 'one',
        you: 'wait for more people',
        'your chips': chips
      })
    )
})
