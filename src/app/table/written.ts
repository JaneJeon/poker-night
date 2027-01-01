// Every word and number on the table: what it says, and exactly where. Worked out without drawing anything, so that a test can hold every
// one of them against every other and against the chips and cards (test/app/written.test.ts).
import { NONE, worth as worthOfMix, type Chips } from '../../engine.ts'
import type { Box, Layout } from '../layout/layout.ts'
import { linesOf, textWidth } from '../layout/text.ts'
import { AT_REST, chipSpot, widthOf } from '../layout/spot.ts'
import { labels, type Label } from '../signs/labels.ts'
import { lit } from '../signs/lit.ts'
import { visibleOutlines } from '../signs/outlines.ts'
import type { Carrying } from '../state/target.ts'
import type { ChipPlace } from '../things/place.ts'
import { personOf, type Said } from '../things/said.ts'
import { chipsIn, free, KINDS, worthOf, type Chip } from '../things/thing.ts'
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
interface Table extends Carrying {
  layout: Layout
  table: Said
  /** Something is still on its way, so nobody is waited for. */
  quiet: boolean
  /** The hidden cards are still turning. */
  revealing?: boolean
  words: Words
  /** The chips that have landed in a place. */
  landed: (place: ChipPlace) => Chip[]
}

export function written(at: Table): Written[] {
  const { layout, table, quiet, words, landed } = at
  const { seats, strip } = layout
  const said = labels(table, quiet).filter(
    l => !at.revealing || l.word.say !== 'hand'
  )
  const out = table.players.flatMap(p =>
    aboutPerson(
      at,
      p.id,
      said.filter(l => l.who === p.id)
    )
  )
  for (const label of said) {
    if (
      standsByName(label) ||
      (!layout.bigLetters && label.word.say === 'checked')
    )
      continue
    const word = text(words, label.word)
    if (!label.who) out.push(line('round', word, 'said', strip, 0.7))
    else if (label.word.say === 'folded' && !layout.bigLetters) {
      const cards = layout.others[label.who]?.handName
      const box = cards && 'width' in cards ? cards : layout.mine.why
      out.push(under(line(`did ${label.who}`, word, 'said', box), box, !!cards))
    } else if (label.at === 'won' || label.at === 'result')
      out.push(byWon(at, label, word))
    else if (label.at !== 'bet')
      out.push(inLines(`did ${label.who}`, word, seats[label.who].word))
  }
  const awaited = visibleOutlines(at).awaited
  for (const p of table.players) {
    const place = `bet:${p.id}` as const
    const act = said.find(l => l.at === 'bet' && l.who === p.id)
    const due = awaited.find(o => o.of === 'chips' && o.place === place)
    const chips = due?.of === 'chips' ? due.chips : NONE
    const n = worthOfMix(chips)
    if (!act && !n) continue
    const ownWords = out.filter(
      w =>
        w.key === `name ${p.id}` ||
        w.key === `has ${p.id}` ||
        w.key.startsWith(`tag ${p.id} `)
    )
    out.push(...byBet(at, p.id, act, chips, ownWords))
  }

  const laid = landed('cloth')
  if (laid.length) {
    const box = layout.mine.clothCount
    const count = line('cloth', String(worthOf(laid)), 'count', box)
    const spots = laid.map(chip => chipSpot(layout, chip, AT_REST))
    const left = Math.min(...spots.map(s => s.x))
    const right = Math.max(...spots.map(s => s.x + s.width))
    const top = Math.min(...spots.map(s => s.y))
    const bottom = Math.max(...spots.map(s => s.y + s.height))
    const above = top - count.height - 3
    const centered = layout.bigLetters && above >= layout.mine.word.y
    const x = centered ? (left + right - count.width) / 2 : right + 5
    const y = centered ? above : (top + bottom - count.height) / 2
    const placed = { ...count, x, y }
    out.push(
      layout.bigLetters && !centered
        ? fitted(placed, Math.max(count.size, layout.mine.bet.x - x - 4))
        : placed
    )
  }
  const heap = landed('heap')
  if (heap.length) out.push(byHeap(layout, heap))
  return out.filter((w, i) => out.findLastIndex(o => o.key === w.key) === i)
}

/** The spoken wager and its awaited additions share a ground, with separate values. */
function byBet(
  at: Table,
  who: string,
  act: Label | undefined,
  due: Chips,
  names: Written[]
): Written[] {
  const { layout, table, words, things } = at
  const seat = layout.seats[who]
  const place = `bet:${who}` as const
  const spots = KINDS.flatMap((kind, i) => {
    const paid = chipsIn(things, place, kind).map(c => c.spot)
    return [...paid, ...free(paid, due[i])].map(spot =>
      chipSpot(layout, { place, kind, spot }, AT_REST)
    )
  })
  if (!spots.length) return []
  const top = Math.min(...spots.map(s => s.y))
  const left = Math.min(...spots.map(s => s.x))
  const right = Math.max(...spots.map(s => s.x + s.width))
  const bottom = Math.max(...spots.map(s => s.y + s.height))
  const gapFromChips = seat.bet.size * 0.14
  let box = seat.word
  // On a phone the short bet lane can borrow the space below the name
  // only when the group's actual chips leave enough height there.
  if (layout.bigLetters && who !== layout.me && box.x < right) {
    const nameBottom = Math.max(box.y, ...names.map(w => w.y + w.height))
    const x = seat.stacks.x + widthOf(seat.stacks) + 2
    const below = Math.max(box.y, nameBottom + 2)
    if (x < box.x && below + box.height + gapFromChips <= top) {
      box = { ...box, x, y: below, width: box.x + box.width - x }
    }
  }
  const rows: Written[] = []
  if (act) rows.push(line(`did ${who}`, text(words, act.word), 'said', box))
  const n = worthOfMix(due)
  if (n) rows.push(line(`owe ${who}`, act ? `+${n}` : String(n), 'count', box))
  if (rows.length === 1 && act && (!layout.bigLetters || box.x >= right))
    rows[0] = inLines(rows[0].key, rows[0].text, box)
  const gap = box.height * 0.25
  const scale = Math.min(
    1,
    (box.width - gap * (rows.length - 1)) /
      rows.reduce((sum, w) => sum + w.width, 0)
  )
  const width =
    rows.reduce((sum, w) => sum + w.width * scale, 0) + gap * (rows.length - 1)
  const before = box.x + box.width <= left
  const center = before ? left - gap - width : (left + right - width) / 2
  let x = Math.max(box.x, Math.min(box.x + box.width - width, center))
  const deck = seat.deck
  const overDeck =
    table.dealer === who && x < deck.x + deck.size && x + width > deck.x
  const height = Math.max(...rows.map(w => w.height))
  const y =
    before || box.x >= right
      ? Math.max(box.y, (top + bottom - height) / 2)
      : Math.max(
          box.y,
          Math.min(
            top - height - gapFromChips,
            overDeck ? deck.y - height - 2 : Infinity
          )
        )
  return rows.map(row => {
    const w = { ...row, x, y, width: row.width * scale, size: row.size * scale }
    x += w.width + gap
    return w
  })
}

/** A winner's words stay beside their own place. On a narrow phone,
 * a large won heap often leaves the owner's earlier stack ground vacant. */
function byWon(at: Table, label: Label, word: string): Written {
  const { layout, landed } = at
  const who = label.who!
  const seat = layout.seats[who]
  const box = seat.wonWord
  const full = line(`won ${who}`, word, 'said', box)
  const fixed = fitted(full, box.width)
  if (!layout.bigLetters || !layout.others[who]) return fixed
  if (label.at === 'result') {
    // Once the heap has been put away, the empty gap has room for a second
    // line, and the amount still belongs to this person's finished hand.
    if (fixed.size >= 12) return fixed
    return inLines(full.key, word, {
      ...box,
      y: box.y >= seat.stacks.floor ? box.y : seat.name.y + seat.name.height + 2
    })
  }
  const heap = landed(`won:${who}`).map(chip => chipSpot(layout, chip, AT_REST))
  if (!heap.length) return fixed
  const left = Math.min(...heap.map(s => s.x))
  const top = Math.min(...heap.map(s => s.y))
  const bottom = Math.max(...heap.map(s => s.y + s.height))
  const y = (top + bottom - box.height) / 2
  const stocks = landed(`stacks:${who}`).map(chip =>
    chipSpot(layout, chip, AT_REST)
  )
  // Only use ground actually vacant in the line beside the won heap.
  const occupied = stocks.filter(
    s => s.y < y + box.height && s.y + s.height > y
  )
  const available = Math.max(seat.stacks.x, ...occupied.map(s => s.x + s.width))
  const room = left - available - 6
  if (room <= 0) return fixed
  const beside = fitted(full, room)
  return beside.size >= fixed.size
    ? { ...beside, x: left - beside.width - 4, y }
    : fixed
}

/** The heap count follows its occupied ground, including only chips already there. */
function byHeap(layout: Layout, chips: Chip[]): Written {
  const { heapCount, heap } = layout
  const count = line('heap', String(worthOf(chips)), 'count', heapCount)
  if (heapCount.at === 'below') {
    return { ...count, x: heapCount.x + (heapCount.width - count.width) / 2 }
  }
  const spots = chips.map(chip => chipSpot(layout, chip, AT_REST))
  const right = Math.max(...spots.map(spot => spot.x + spot.width))
  const top = Math.min(...spots.map(spot => spot.y))
  const bottom = Math.max(...spots.map(spot => spot.y + spot.height))
  const x = right + heap.size * 0.12
  const y = (top + bottom - count.height) / 2
  return fitted({ ...count, x, y }, heapCount.x + heapCount.width - x)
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
  const { layout, table, words, landed } = at
  const { name: nameBox, stackCount } = layout.seats[who]
  const gap = nameBox.height * 0.25
  const box =
    stackCount && who === layout.me && said.some(l => l.word.say === 'checked')
      ? { ...nameBox, width: layout.mine.bet.x - nameBox.x - gap }
      : nameBox
  const isLit = lit(table, at.quiet).includes(who)
  const instead = said.find(l => FOR_YOUR_NAME.has(l.word.say))
  const own = who === layout.me && !isLit ? '' : nameOf(at, who)
  const called = instead ? text(words, instead.word) : own
  const compactResult =
    layout.bigLetters &&
    layout.width <= 360 &&
    said.some(l => l.word.say === 'hand')
  const name = line(
    `name ${who}`,
    called,
    isLit ? 'lit' : 'name',
    box,
    compactResult ? 0.63 : undefined
  )
  const count = worthOf(landed(`stacks:${who}`))
  const number = line(
    `has ${who}`,
    count ? String(count) : '',
    'count',
    stackCount ?? box,
    compactResult ? 0.65 : undefined
  )
  const tags = said
    .filter(
      l =>
        l.word.say === 'first' ||
        l.word.say === 'away' ||
        (stackCount && l.word.say === 'checked')
    )
    .map(l =>
      l.word.say === 'checked'
        ? line(`did ${who}`, text(words, l.word), 'said', box)
        : line(`tag ${who} ${l.word.say}`, text(words, l.word), 'tag', box)
    )
  const best = said.find(l => l.word.say === 'hand')
  const hand = best && handName(at, who, text(words, best.word))

  // While hands are compared the line goes on as far as the cards, and the name makes room before the hand's name can't be read.
  let room = hand?.inName
    ? hand.end -
      box.x -
      textWidth(hand.text, Math.min(HAND_AT_LEAST, box.height * WORD)) -
      gap
    : box.width
  room =
    Math.min(room, box.width) - (count && !stackCount ? number.width + gap : 0)
  const beside = new Map<Written, Written>()
  for (const tag of tags) {
    const available = room - gap - leastOf(name)
    if (available >= tag.width * 0.8) {
      const word = fitted(tag, available)
      beside.set(tag, word)
      room -= word.width + gap
    }
  }

  const out: Written[] = []
  const group = [
    cut(name, room),
    ...(stackCount ? [] : [number]),
    ...beside.values()
  ].filter(w => w.text)
  const groupWidth = group.reduce((sum, w) => sum + w.width + gap, -gap)
  let x =
    box.x +
    (stackCount && who !== layout.me
      ? Math.max(0, (box.width - groupWidth) / 2)
      : 0)
  if (stackCount && count) out.push(fitted(number, stackCount.width))
  for (const w of group) {
    if (!w.text) continue
    out.push({ ...w, x })
    x += w.width + gap
  }
  if (
    who === layout.me &&
    stackCount &&
    !table.hand &&
    instead?.word.say === 'youDeal'
  ) {
    const deck = layout.mine.deck
    const cue = out.find(w => w.key === `name ${who}`)
    if (cue) {
      cue.x = deck.x + (deck.size - cue.width) / 2
      cue.y = deck.y - deck.size * 0.4 - cue.height
    }
  }
  let underX = box.x
  for (const tag of tags.filter(tag => !beside.has(tag))) {
    out.push({ ...tag, x: underX, y: box.y + box.height })
    underX += tag.width + gap
  }
  if (hand?.inName) {
    const w = line(`hand ${who}`, hand.text, 'said', { ...box, x })
    out.push(fitted(w, hand.end - x))
  } else if (hand)
    out.push(
      under(line(`hand ${who}`, hand.text, 'said', hand.box), hand.box, true)
    )
  return out
}
function under(word: Written, box: Box, center: boolean) {
  const fit = fitted(word, box.width)
  return center ? { ...fit, x: box.x + (box.width - fit.width) / 2 } : fit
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
