import type { Box, Seat } from '../layout/layout.ts'
import { spotOf } from '../layout/spot.ts'
import { labels, type Label as Said } from '../signs/labels.ts'
import { lit } from '../signs/lit.ts'
import { aroundOf } from '../state/around.ts'
import { heldAt } from '../state/grip.ts'
import { stackFromTop } from '../things/hand.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, worthOf } from '../things/thing.ts'
import { displayName, text } from '../words/words.ts'
import { useShallow } from 'zustand/react/shallow'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import { Label } from './Label.tsx'

/** Every word and number on the table, each beside the thing it labels. */
export function Labels() {
  const { seats, me, strip, heapCount } = useLayout()
  const words = useWords()
  const { table, quiet } = useTable(
    useShallow(({ table, quiet }) => ({ table, quiet }))
  )
  const heap = useWorth('heap')
  const laid = useWorth('cloth')
  const paid = useWorth(`bet:${me}`)
  if (!table) return null
  const all = labels(table, quiet)
  const waitedFor = lit(table, quiet)
  return (
    <>
      {table.players.map(p => (
        <NameLine
          key={p.id}
          box={seats[p.id].name}
          who={p.id}
          name={p.id === table.me ? '' : displayName(words, p.name)}
          isLit={waitedFor.includes(p.id)}
          said={all.filter(l => l.who === p.id && standsByName(l))}
        />
      ))}
      {all
        .filter(
          l => !standsByName(l) && !(laid && l.at === 'bet' && l.who === me)
        )
        .map(l => {
          const word = text(words, l.word)
          return (
            <Label
              key={`${l.at} ${l.who}`}
              box={l.who ? wordBox(seats[l.who], l) : strip}
              plain={word}
            >
              <span className="said">{word}</span>
            </Label>
          )
        })}
      {/* While you lay chips out, the number over them is what would lie there then. */}
      {laid > 0 && (
        <Label box={seats[me].word} plain={String(laid + paid)}>
          <span className="count">{laid + paid}</span>
        </Label>
      )}
      {heap > 0 && (
        <Label box={heapCount} plain={String(heap)} atEnd>
          <span className="count">{heap}</span>
        </Label>
      )}
      <HeldCount />
    </>
  )
}

/** Who somebody is, and what is true of them and of no chip: who starts, who is away, and what their cards make. */
const BY_NAME = new Set(['first', 'away', 'hand', 'yourTurn', 'pickTwo'])
const standsByName = (l: Said) => BY_NAME.has(l.word.say)
/** What they did begins where their bet begins, also when no chip lies there. */
const wordBox = (seat: Seat, l: Said): Box =>
  l.at === 'won' || l.at === 'result' ? seat.wonWord : seat.word

/** You have no name on your own screen. These stand where it would. */
const FOR_YOUR_NAME = new Set(['yourTurn', 'pickTwo'])

interface NameLineProps {
  box: Box
  who: string
  name: string
  isLit: boolean
  said: Said[]
}
function NameLine({ box, who, name, isLit, said }: NameLineProps) {
  const words = useWords()
  const worth = useWorth(`stacks:${who}`)
  const yours = said.find(l => FOR_YOUR_NAME.has(l.word.say))
  const shownName = yours ? text(words, yours.word) : name
  const tags = said.filter(l => l.word.say === 'first' || l.word.say === 'away')
  const hand = said.find(l => l.word.say === 'hand')
  return (
    <div
      className="label name-line"
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        fontSize: box.height * 0.83
      }}
    >
      {shownName && (
        <span className={isLit ? 'name lit' : 'name'}>{shownName}</span>
      )}
      {worth > 0 && <span className="count">{worth}</span>}
      {tags.map(tag => (
        <span key={tag.word.say} className="tag">
          {text(words, tag.word)}
        </span>
      ))}
      {hand && <span className="said">{text(words, hand.word)}</span>}
    </div>
  )
}

/** What the chips of a place are worth: the ones that have landed there. */
const useWorth = (place: ChipPlace) =>
  useTable(s =>
    worthOf(chipsIn(s.things, place).filter(c => !s.trips.has(c.id)))
  )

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
