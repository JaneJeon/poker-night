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
import { Label } from './Label.tsx'

/** Every word and number on the table, each in the box beside the thing it labels. */
export function Labels() {
  const layout = useLayout()
  const { seats, heapCount, mine } = layout
  const words = useWords()
  const { table, quiet, things } = useTable(
    useShallow(({ table, quiet, things }) => ({ table, quiet, things }))
  )
  if (!table) return null
  const all = labels(table, quiet).map((label): Said =>
    label.at === 'won' && !chipsIn(things, `won:${label.who}`).length
      ? { ...label, at: 'result' }
      : label
  )
  const waitedFor = lit(table, quiet)
  const byName = (who: string) =>
    all.filter(l => l.at === 'name' && l.who === who)
  const resultBy = new Set(all.filter(l => l.at === 'result').map(l => l.who))
  const elsewhere = all.filter(
    l => l.at !== 'name' && (l.at !== 'cards' || !resultBy.has(l.who))
  )
  return (
    <>
      {table.players.map(p => {
        const wordsHere = byName(p.id)
        const own = p.id === table.me
        const seat = seats[p.id]
        const name = nameOrYourLine(
          own ? '' : displayName(words, p.name),
          wordsHere,
          words
        )
        const tags = wordsHere
          .filter(l => !STANDS_FOR_YOUR_NAME.has(l.word.say))
          .map(l => text(words, l.word))
        const separate = seat.tags
        const nameBox =
          own && mine.pickName && wordsHere.some(l => l.word.say === 'pickTwo')
            ? mine.pickName
            : seat.name
        return (
          <div key={p.id}>
            {(name || (!separate && tags.length > 0)) && (
              <Label
                box={nameBox}
                plain={[name, ...(!separate ? tags : [])].join(' ')}
              >
                {name && (
                  <span
                    className={waitedFor.includes(p.id) ? 'name lit' : 'name'}
                  >
                    {name}
                  </span>
                )}
                {!separate &&
                  tags.map(tag => (
                    <span key={tag} className="tag">
                      {tag}
                    </span>
                  ))}
              </Label>
            )}
            {separate && tags.length > 0 && (
              <Label box={separate} plain={tags.join(' ')}>
                {tags.map(tag => (
                  <span key={tag} className="tag row-tag">
                    {tag}
                  </span>
                ))}
              </Label>
            )}
            <Count box={seat.count} place={`stacks:${p.id}`} />
          </div>
        )
      })}
      {elsewhere.map(l => {
        const word = text(words, l.word)
        const hand =
          l.at === 'result'
            ? all.find(rank => rank.at === 'cards' && rank.who === l.who)
            : undefined
        const rank = hand && text(words, hand.word)
        const afterBet =
          l.at === 'bet' && l.who === layout.me && layout.mine.wordAfterBet
        const fixed = boxOf(layout, l)
        const box = afterBet ? besideBet(layout, things, fixed) : fixed
        return (
          <Label
            key={`${l.at} ${l.who} ${l.word.say}`}
            box={box}
            plain={rank ? `${rank}  ${word}` : word}
            center={
              !afterBet && l.who && (l.at === 'bet' || l.at === 'won')
                ? groupCenter(layout, things, `${l.at}:${l.who}`)
                : undefined
            }
          >
            {rank && <span className="said">{rank}</span>}
            <span className={l.at === 'result' ? 'said result-word' : 'said'}>
              {word}
            </span>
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
  const boxes = {
    bet: seat.word,
    cards: seat.handName,
    won: seat.wonWord,
    result: seat.handName
  }
  return boxes[label.at as keyof typeof boxes]
}

/** A label follows the group it counts, inside its own reserved space. */
function groupCenter(
  layout: Layout,
  things: Things,
  place: ChipPlace
): number | undefined {
  const edges = groupEdges(layout, things, place)
  return edges && (edges.left + edges.right) / 2
}

function besideBet(layout: Layout, things: Things, box: Box): Box {
  const edges = groupEdges(layout, things, `bet:${layout.me}`)
  if (!edges) return box
  const x = Math.max(box.x, edges.right + layout.mine.bet.size * 0.12)
  return { ...box, x, width: Math.max(0, box.x + box.width - x) }
}

function groupEdges(layout: Layout, things: Things, place: ChipPlace) {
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
  return {
    left: Math.min(...boxes.map(b => b.x)),
    right: Math.max(...boxes.map(b => b.x + b.width))
  }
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
