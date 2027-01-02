import { useShallow } from 'zustand/react/shallow'
import { spotOf } from '../layout/spot.ts'
import { aroundOf } from '../state/around.ts'
import { paymentInHand } from '../state/target.ts'
import { stackFromTop } from '../things/hand.ts'
import { chipsIn, worthOf } from '../things/thing.ts'
import { presentChips } from '../pace/trips.ts'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import { Refusal } from './Refusal.tsx'
import { LEADING, written } from './written.ts'

/** Every word and number on the table, each beside the thing it labels. */
export function Labels() {
  const layout = useLayout()
  const words = useWords()
  const { table, quiet, things, trips, hand, target, reveal } = useTable(
    useShallow(({ table, quiet, things, trips, hand, target, reveal }) => {
      return { table, quiet, things, trips, hand, target, reveal }
    })
  )
  if (!table) return null
  const all = written({
    layout,
    table,
    things,
    hand,
    target,
    quiet,
    revealing: reveal?.stage === 'turning',
    words,
    // A number counts the chips that have landed there.
    landed: place => presentChips(things, place, trips)
  })
  return (
    <>
      {all.map(({ key, look, text, x, y, width, height, size }) => (
        <span
          key={key}
          className={`label ${look}`}
          data-for={key}
          style={{
            left: x,
            top: y,
            width: Math.ceil(width),
            height,
            fontSize: size,
            lineHeight: text.includes('\n') ? LEADING : `${height}px`
          }}
        >
          {text}
        </span>
      ))}
      <HeldCount />
      <Refusal labels={all} />
    </>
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
          : paymentInHand(s)
            ? [...chipsIn(s.things, 'fingers'), ...chipsIn(s.things, 'cloth')]
            : chipsIn(s.things, 'fingers')
      if (!chips.length) return { n: 0, x: 0, y: 0 }
      const boxes = chips.map(chip => spotOf(layout, chip, aroundOf(s, chip)))
      const x =
        (Math.min(...boxes.map(b => b.x)) +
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
