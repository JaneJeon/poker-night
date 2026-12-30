// Every word and number on the table: what it says, and exactly where. Worked out without drawing anything, so that a test can hold every
// one of them against every other and against the chips and cards (test/app/written.test.ts).
import { worth as chipWorth } from '../../engine.ts'
import type { Box, Layout } from '../layout/layout.ts'
import { linesOf, textWidth } from '../layout/text.ts'
import { labels, type Label } from '../signs/labels.ts'
import { lit } from '../signs/lit.ts'
import { outlines } from '../signs/outlines.ts'
import type { ChipPlace } from '../things/place.ts'
import { personOf, type Said } from '../things/said.ts'
import type { Things } from '../things/thing.ts'
import { displayName, text, type Words } from '../words/words.ts'

export type Look = 'name' | 'lit' | 'count' | 'tag' | 'said'
export interface Written extends Box {
  /** The same as long as it is the same word or number, whatever it says. */
  key: string
  look: Look
  /** A long one has more than one line. */
  text: string
  /** How high its letters are. */
  size: number
}
interface Table {
  layout: Layout
  table: Said
  /** Something is still on its way, so nobody is waited for. */
  quiet: boolean
  words: Words
  things: Things
  /** What the chips that have landed in a place are worth. */
  worth: (place: ChipPlace) => number
}

export function written(at: Table): Written[] {
  const { layout, table, quiet, words, worth } = at
  const { seats, me, strip, heapCount } = layout
  const said = labels(table, quiet)
  const awaited = quiet ? [] : outlines(table, at.things)
  const out = table.players.flatMap(p =>
    aboutPerson(
      at,
      p.id,
      said.filter(l => l.who === p.id)
    )
  )
  for (const label of said) {
    if (standsByName(label)) continue
    const word = text(words, label.word)
    if (!label.who) out.push(line('round', word, 'said', strip, 0.7))
    else if (label.at === 'won' || label.at === 'result')
      out.push(
        fitted(
          line(`won ${label.who}`, word, 'said', seats[label.who].wonWord),
          seats[label.who].wonWord.width
        )
      )
    else if (label.at !== 'bet')
      out.push(inLines(`did ${label.who}`, word, seats[label.who].word))
  }
  for (const p of table.players) {
    const place = `bet:${p.id}` as const
    const own = p.id === me
    const box = seats[p.id].word
    const act = said.find(l => l.at === 'bet' && l.who === p.id)
    const laid = own ? worth('cloth') : 0
    const due = awaited.find(
      o => o.of === 'chips' && o.place === (own ? 'cloth' : place)
    )
    const missing = due?.of === 'chips' ? chipWorth(due.chips) : 0
    const wordsHere: Written[] = []
    if (act)
      wordsHere.push(line(`did ${p.id}`, text(words, act.word), 'said', box))
    if (laid) wordsHere.push(line('cloth', String(laid), 'count', box))
    if (missing) {
      const n = act || laid ? `+${missing}` : String(missing)
      wordsHere.push(line(`owe ${p.id}`, n, 'count', box))
    }
    if (wordsHere.length === 1 && act) {
      out.push(inLines(`did ${p.id}`, text(words, act.word), box))
    } else if (wordsHere.length) {
      // Keep each label on the bet's existing line, with room between their letters.
      const gap = box.height * 0.25
      const wide = wordsHere.reduce((sum, w) => sum + w.width, 0)
      const scale = Math.min(
        1,
        (box.width - gap * (wordsHere.length - 1)) / wide
      )
      let x = box.x
      for (const w of wordsHere) {
        const fittedWord = {
          ...w,
          x,
          width: w.width * scale,
          size: w.size * scale
        }
        out.push(fittedWord)
        x += fittedWord.width + gap
      }
    }
  }
  const heap = worth('heap')
  if (heap) {
    const count = line('heap', String(heap), 'count', heapCount)
    const room = heapCount.width - count.width
    const x = heapCount.x + (layout.bigLetters ? room : room / 2)
    out.push({ ...count, x })
  }
  return out.filter((w, i) => out.findLastIndex(o => o.key === w.key) === i)
}

/** Who starts, who is away and what somebody's cards make are about the person and about no chip. */
const BY_NAME = new Set([
  'first',
  'away',
  'hand',
  'yourTurn',
  'pickTwo',
  'youDeal'
])
const standsByName = (l: Label) => BY_NAME.has(l.word.say)
/** You have no name on your own screen. These stand where it would. */
const FOR_YOUR_NAME = new Set(['yourTurn', 'pickTwo', 'youDeal'])

const COUNT = 0.83 // how high a number is in its line
const WORD = 0.72
const TAG = 0.56
const PAD = 0.3 // beside the letters of a lit name and of a tag

/** One line: the name, the number, and what else there is to say. A name that's too long gets a little smaller and is then cut, but
 * never the number. A tag that has no room beside them goes under the name. */
function aboutPerson(at: Table, who: string, said: Label[]): Written[] {
  const { layout, table, words, worth } = at
  const { name: box } = layout.seats[who]
  const gap = box.height * 0.25
  const isLit = lit(table, at.quiet).includes(who)
  const instead = said.find(l => FOR_YOUR_NAME.has(l.word.say))
  const own = who === layout.me ? '' : nameOf(at, who)
  const called = instead ? text(words, instead.word) : own
  const name = line(`name ${who}`, called, isLit ? 'lit' : 'name', box)
  const count = worth(`stacks:${who}`)
  const number = line(`has ${who}`, count ? String(count) : '', 'count', box)
  const tags = said
    .filter(l => l.word.say === 'first' || l.word.say === 'away')
    .map(l => line(`tag ${who} ${l.word.say}`, text(words, l.word), 'tag', box))
  const best = said.find(l => l.word.say === 'hand')
  const hand = best && handName(at, who, text(words, best.word))

  // While hands are compared the line goes on as far as the cards, and the name makes room before the hand's name can't be read.
  let room = hand?.inName
    ? hand.end - box.x - textWidth(hand.text, HAND_AT_LEAST) - gap
    : box.width
  room = Math.min(room, box.width) - (count ? number.width + gap : 0)
  const beside = tags.filter(tag => {
    const fits = room - tag.width - gap >= leastOf(name)
    if (fits) room -= tag.width + gap
    return fits
  })

  const out: Written[] = []
  let x = box.x
  for (const w of [cut(name, room), number, ...beside]) {
    if (!w.text) continue
    out.push({ ...w, x })
    x += w.width + gap
  }
  let underX = box.x
  for (const tag of tags.filter(tag => !beside.includes(tag))) {
    out.push({ ...tag, x: underX, y: box.y + box.height })
    underX += tag.width + gap
  }
  if (hand?.inName) {
    const w = line(`hand ${who}`, hand.text, 'said', { ...box, x })
    out.push(fitted(w, hand.end - x))
  } else if (hand)
    out.push(
      fitted(line(`hand ${who}`, hand.text, 'said', hand.box), hand.box.width)
    )
  return out
}
const nameOf = ({ table, words }: Table, who: string) =>
  displayName(words, personOf(table, who)!.name)

const NAME_AT_LEAST = 0.88 // of its size, before it's cut
/** Four letters and "…" are the least that's left of a name. */
const leastOf = ({ text, size, width }: Written) =>
  Math.min(width, textWidth(`${text.slice(0, 4)}…`, size)) * NAME_AT_LEAST
function cut(name: Written, room: number): Written {
  const part = Math.max(NAME_AT_LEAST, Math.min(1, room / name.width))
  const width = Math.min(name.width * part, Math.max(leastOf(name), room))
  return { ...name, size: name.size * part, width }
}

/** As small as it has to be for this much room. */
function fitted(w: Written, room: number): Written {
  const part = Math.min(1, room / w.width)
  return { ...w, size: w.size * part, width: w.width * part }
}

const HAND_AT_LEAST = 12.5
/** What their cards make goes on in the line of the name, or has a place of its own. */
function handName({ layout }: Table, who: string, text: string) {
  const place = layout.others[who]?.handName
  if (place && 'width' in place)
    return { text, inName: false as const, box: place }
  const { name } = layout.seats[who]
  const end = place ? place.inNameUpTo - 3 : name.x + name.width
  return { text, inName: true as const, end }
}

function line(
  key: string,
  text: string,
  look: Look,
  box: Box,
  part = look === 'count' ? COUNT : look === 'tag' ? TAG : WORD
): Written {
  const { x, y, height } = box
  const size = height * part
  const pad = look === 'lit' || look === 'tag' ? 2 * PAD * size : 0
  const width = textWidth(text, size) + pad
  if (look !== 'tag') return { key, look, text, x, y, width, height, size }
  const high = size * 1.4
  const middle = y + (height - high) / 2
  return { key, look, text, x, y: middle, width, height: high, size }
}

/** As long as the box is wide, and then on in the next line. */
function inLines(key: string, said: string, box: Box): Written {
  // A word gets a little smaller before it goes on in a second line.
  const inOne = box.width / textWidth(said)
  const longest = Math.max(...said.split(' ').map(word => textWidth(word)))
  const size = Math.min(
    box.height * WORD,
    inOne > box.height * 0.6 ? inOne : box.width / longest
  )
  const lines = linesOf(said, box.width + 0.01, size)
  const one = lines.length === 1
  return {
    key,
    look: 'said',
    text: lines.join('\n'),
    x: box.x,
    y: box.y,
    width: Math.max(...lines.map(l => textWidth(l, size))),
    height: one ? box.height : lines.length * size * LEADING,
    size
  }
}
export const LEADING = 1.12
