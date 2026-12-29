import type { Box, Layout } from '../layout/layout.ts'
import { labels, type Label as Said } from '../signs/labels.ts'
import { lit } from '../signs/lit.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, worthOf } from '../things/thing.ts'
import { text } from '../words/words.ts'
import { useShallow } from 'zustand/react/shallow'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'

/** Every word and number on the table, each in the box beside the thing it labels. */
export function Labels() {
  const layout = useLayout()
  const { seats, heapCount, mine } = layout
  const words = useWords()
  const { table, quiet } = useTable(
    useShallow(({ table, quiet }) => ({ table, quiet }))
  )
  if (!table) return null
  const all = labels(table, quiet)
  const waitedFor = lit(table, quiet)
  const byName = (who: string) =>
    all.filter(l => l.at === 'name' && l.who === who)
  const elsewhere = all.filter(l => l.at !== 'name')
  return (
    <>
      {table.players.map(p => (
        <div key={p.id}>
          <Label box={seats[p.id].name}>
            <span className={waitedFor.includes(p.id) ? 'name lit' : 'name'}>
              {nameOrYourLine(p.name, byName(p.id), words)}
            </span>
            {byName(p.id)
              .filter(l => !STANDS_FOR_YOUR_NAME.has(l.word.say))
              .map(l => (
                <span key={l.word.say} className="tag">
                  {text(words, l.word)}
                </span>
              ))}
          </Label>
          <Count box={seats[p.id].count} place={`stacks:${p.id}`} />
        </div>
      ))}
      {elsewhere.map(l => (
        <Label key={`${l.at} ${l.who} ${l.word.say}`} box={boxOf(layout, l)}>
          <span className="said">{text(words, l.word)}</span>
        </Label>
      ))}
      <Count box={heapCount} place="heap" />
      <Count box={mine.clothCount} place="cloth" />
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
  children
}: {
  box: Box
  children: React.ReactNode
}) {
  const { x, y, width, height } = box
  return (
    <div
      className="label"
      style={{ left: x, top: y, width, height, fontSize: height * 0.78 }}
    >
      {children}
    </div>
  )
}

/** Counts the chips of the one place it stands by: the ones that have landed there. */
function Count({ box, place }: { box: Box; place: ChipPlace }) {
  const worth = useTable(s =>
    worthOf(chipsIn(s.things, place).filter(c => !s.trips.has(c.id)))
  )
  if (!worth) return null
  return (
    <Label box={box}>
      <span className="count">{worth}</span>
    </Label>
  )
}
