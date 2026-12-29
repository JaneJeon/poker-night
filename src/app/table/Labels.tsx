import type { Box, Layout } from '../layout/layout.ts'
import { labels, type Label as Said } from '../signs/labels.ts'
import { lit } from '../signs/lit.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipSpot, spotOf } from '../layout/spot.ts'
import { aroundOf } from '../state/around.ts'
import { heldAt } from '../state/grip.ts'
import { stackFromTop } from '../things/hand.ts'
import { chipsIn, worthOf, type Things } from '../things/thing.ts'
import { displayName, text } from '../words/words.ts'
import { useShallow } from 'zustand/react/shallow'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'

/** Every word and number on the table, each in the box beside the thing it labels. */
export function Labels() {
  const layout = useLayout()
  const { seats, heapCount, mine } = layout
  const words = useWords()
  const { table, quiet, things } = useTable(
    useShallow(({ table, quiet, things }) => ({ table, quiet, things }))
  )
  if (!table) return null
  const all = labels(table, quiet)
  const waitedFor = lit(table, quiet)
  const byName = (who: string) =>
    all.filter(l => l.at === 'name' && l.who === who)
  const elsewhere = all.filter(
    l =>
      l.at !== 'name' &&
      (l.at !== 'won' || chipsIn(things, `won:${l.who}`).length)
  )
  return (
    <>
      {table.players.map(p => {
        const wordsHere = byName(p.id)
        const own = p.id === table.me
        const name = nameOrYourLine(
          own ? '' : displayName(words, p.name),
          wordsHere,
          words
        )
        const tags = wordsHere
          .filter(l => !STANDS_FOR_YOUR_NAME.has(l.word.say))
          .map(l => text(words, l.word))
        return (
          <div key={p.id}>
            {(name || tags.length > 0) && (
              <Label box={seats[p.id].name} plain={[name, ...tags].join(' ')}>
                {name && (
                  <span
                    className={waitedFor.includes(p.id) ? 'name lit' : 'name'}
                  >
                    {name}
                  </span>
                )}
                {tags.map(tag => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))}
              </Label>
            )}
            <Count box={seats[p.id].count} place={`stacks:${p.id}`} />
          </div>
        )
      })}
      {elsewhere.map(l => {
        const word = text(words, l.word)
        return (
          <Label
            key={`${l.at} ${l.who} ${l.word.say}`}
            box={boxOf(layout, l)}
            plain={word}
            center={
              l.who && (l.at === 'bet' || l.at === 'won')
                ? groupCenter(layout, things, `${l.at}:${l.who}`)
                : undefined
            }
          >
            <span className="said">{word}</span>
          </Label>
        )
      })}
      <Count box={heapCount} place="heap" />
      <Count box={mine.clothCount} place="cloth" />
      <HeldCount />
    </>
  )
}

/** You have no name on your own screen. These stand where it would. */
const STANDS_FOR_YOUR_NAME = new Set(['yourTurn', 'pickTwo'])
function nameOrYourLine(
  name: string,
  byName: Said[],
  words: ReturnType<typeof useWords>
) {
  const line = byName.find(l => STANDS_FOR_YOUR_NAME.has(l.word.say))
  return line ? text(words, line.word) : name
}

/** The box by the thing a word labels. Words by a name are drawn with the name. */
function boxOf(layout: Layout, label: Said): Box {
  if (label.at === 'strip' || !label.who) return layout.strip
  const seat = layout.seats[label.who]
  const boxes = { bet: seat.word, cards: seat.handName, won: seat.wonWord }
  return boxes[label.at as keyof typeof boxes]
}

export function Label({
  box,
  plain,
  center,
  children
}: {
  box: Box
  plain?: string
  center?: number
  children: React.ReactNode
}) {
  const { x, y, width, height } = box
  const fontSize = Math.min(
    height * 0.78,
    plain ? (width - 4) / textWidth(plain) : Infinity
  )
  const labelWidth =
    center != null && plain
      ? Math.min(width, textWidth(plain) * fontSize)
      : width
  const left =
    center != null
      ? Math.max(x, Math.min(x + width - labelWidth, center - labelWidth / 2))
      : x
  return (
    <div
      className="label"
      style={{
        left,
        top: y,
        width: labelWidth,
        height,
        fontSize,
        justifyContent: center != null ? 'center' : undefined
      }}
    >
      {children}
    </div>
  )
}

/** Conservative width in ems for the two writing systems. This leaves room for the edge of a lit name. */
function textWidth(plain: string) {
  return (
    [...plain].reduce(
      (sum, c) =>
        sum +
        (/\p{Script=Hangul}/u.test(c)
          ? 1
          : /[A-Z0-9]/.test(c)
            ? 0.68
            : c === ' '
              ? 0.34
              : 0.58),
      0
    ) + 0.6
  )
}

/** A label follows the group it counts, inside its own reserved space. */
function groupCenter(
  layout: Layout,
  things: Things,
  place: ChipPlace
): number | undefined {
  const chips = chipsIn(things, place)
  if (!chips.length) return undefined
  const boxes = chips.map(chip =>
    chipSpot(layout, chip, {
      dealer: null,
      fingers: null,
      carried: null,
      parted: null,
      raised: false
    })
  )
  return (
    (Math.min(...boxes.map(b => b.x)) +
      Math.max(...boxes.map(b => b.x + b.width))) /
    2
  )
}

/** Counts the chips of the one place it stands by: the ones that have landed there. */
function Count({ box, place }: { box: Box; place: ChipPlace }) {
  const layout = useLayout()
  const { worth, center } = useTable(
    useShallow(s => ({
      worth: worthOf(chipsIn(s.things, place).filter(c => !s.trips.has(c.id))),
      center:
        place === 'cloth' ? groupCenter(layout, s.things, place) : undefined
    }))
  )
  if (!worth) return null
  return (
    <Label box={box} plain={String(worth)} center={center}>
      <span className="count">{worth}</span>
    </Label>
  )
}

/** The worth in your fingers stays with the physical group, above the fingertip. */
function HeldCount() {
  const layout = useLayout()
  const held = useTable(
    useShallow(s => {
      const pointed = s.pointed && !s.hand && s.table?.me
      const chips =
        pointed && s.pointed
          ? stackFromTop(
              s.things,
              s.table!.me!,
              s.pointed.kind,
              s.pointed.stack
            ).slice(0, s.pointed.n)
          : chipsIn(s.things, 'fingers')
      if (!chips.length) return { n: 0, x: 0, y: 0 }
      const boxes = chips.map(chip => spotOf(layout, chip, aroundOf(s, chip)))
      const x = s.hand
        ? heldAt(s.hand).x
        : (Math.min(...boxes.map(b => b.x)) +
            Math.max(...boxes.map(b => b.x + b.width))) /
          2
      const top = Math.min(...boxes.map(box => box.y))
      return {
        n: worthOf(chips),
        x: Math.max(24, Math.min(layout.width - 24, x)),
        y: Math.max(4, top - 25)
      }
    })
  )
  if (!held.n) return null
  return (
    <span className="held-count" style={{ left: held.x, top: held.y }}>
      {held.n}
    </span>
  )
}
