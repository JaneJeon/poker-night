// Which situations are there, and which of them does nobody look at?
//
// Whoever builds the table has certain moments in mind: four people, all there, their own turn. So the moments it's judged by aren't only
// picked by hand. questions.ts says what can be different about a table. Random evenings (evenings.ts) show which answers come up
// together, and `missing` takes the fewest tables that show all of them.
//
// A combination that never comes up has to be in never.ts with the reason, or test/situations.test.ts fails. When something is wrong in
// a situation that has no picture, add the question that's missing, and its pictures come by themselves.
import type { Moment } from '../moments.ts'
import { possible } from './evenings.ts'
import { NEVER } from './never.ts'
import {
  about,
  QUESTIONS,
  type Answers,
  type Question,
  type Some,
  type View
} from './questions.ts'

// These change what the other one looks like or means, so every answer to the one has to be seen with every answer to the other.
const CROSSED: [Question, Question][] = [
  ['when', 'people'],
  ['when', 'you'],
  ['when', 'somebody else'],
  ['when', 'names'],
  ['you', 'your chips'],
  ['people', 'deck']
]
const ALONE: Question[] = ['why you only watch']

/** The combinations one table shows. */
export function shown(answers: Answers) {
  return [
    ...CROSSED.map(([a, b]) => `${a}: ${answers[a]} + ${b}: ${answers[b]}`),
    ...ALONE.map(question => `${question}: ${answers[question]}`)
  ]
}
/** Every combination there could be, possible or not. */
export function imaginable() {
  return [
    ...CROSSED.flatMap(([a, b]) =>
      QUESTIONS[a].answers.flatMap(x =>
        QUESTIONS[b].answers.map(y => `${a}: ${x} + ${b}: ${y}`)
      )
    ),
    ...ALONE.flatMap(question =>
      QUESTIONS[question].answers.map(answer => `${question}: ${answer}`)
    )
  ]
}

/** Why a combination can't happen, if it can't. */
export function whyNever(combination: string) {
  const parts = combination.split(' + ')
  const answers = Object.fromEntries(
    parts.map(part => part.split(': '))
  ) as Partial<Answers>
  const isOneOf = (some: Some) =>
    Object.entries(some).some(([question, list]) =>
      list.includes(answers[question as Question] ?? '')
    )
  return NEVER.find(({ when, never }) => isOneOf(when) && isOneOf(never))
    ?.because
}

function title(answers: Answers) {
  const them = answers['somebody else']
  const isUsual = them === 'nobody else' || them === 'all there and playing'
  const part =
    answers.you === 'only watch'
      ? answers['why you only watch']
      : `you ${answers.you}`
  const isAtDoor = answers.when === 'at the door'
  const parts = [
    isAtDoor ? 'the door' : answers.when,
    `${answers.people} ${isAtDoor ? 'inside' : 'at the table'}`,
    isUsual ? '' : `somebody ${them}`,
    isAtDoor || answers['your chips'] === 'some of each'
      ? ''
      : `your chips: ${answers['your chips']}`,
    part,
    answers.names === 'long' ? 'long names' : ''
  ]
  const text = parts.filter(Boolean).join(', ')
  return text[0].toUpperCase() + text.slice(1)
}

/** Every table there could be. */
function candidates() {
  return [...possible()].map(([text, view]) => {
    const { answers } = JSON.parse(text) as { answers: Answers }
    return { view, answers, shows: shown(answers) }
  })
}
export const happens = () => new Set(candidates().flatMap(({ shows }) => shows))

/** Combinations actually represented by these moments. */
export function coveredBy(moments: Moment[]) {
  return new Set(
    moments.flatMap(({ view }) => (view ? shown(about(view as View)) : []))
  )
}

/** The fewest moments that show every combination that's possible and not in `have`. */
export function missing(have: Moment[]): Moment[] {
  const seen = coveredBy(have)
  const all = candidates()
  const added: Moment[] = []
  for (;;) {
    const news = all.map(
      ({ shows }) => shows.filter(combination => !seen.has(combination)).length
    )
    const most = Math.max(...news)
    if (!most) return added
    const { answers, view, shows } = all[news.indexOf(most)]
    for (const combination of shows) seen.add(combination)
    const name = title(answers)
    const isTaken = added.some(other => other.name === name)
    added.push({
      name: isTaken ? `${name}, the deck ${answers.deck}` : name,
      ask: `You ${answers.you}.`,
      view
    })
  }
}
