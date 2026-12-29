import { displayName, whyNot } from '../words/words.ts'
import { Label } from './Label.tsx'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'

/** A refused move leaves a plain word beside the chips it sent back. */
export function Refusal() {
  const { width, height, mine, buttons } = useLayout()
  const words = useWords()
  const table = useTable(s => s.table)
  const why = useTable(s => s.why)
  const uncertain = useTable(
    s =>
      !!s.pendingExchange?.uncertain ||
      [...s.unconfirmedExchanges].some(quote => quote.from === s.table?.me)
  )
  if (!table || (!why && !uncertain)) return null
  const name = (id: string) =>
    displayName(words, table.players.find(p => p.id === id)?.name ?? '')
  const reason = why && whyNot(words, why, name)
  const count = mine.count
  const reserved = count.height * 2.4
  const laptop = width > height && height > 520
  const box = laptop
    ? {
        x: mine.stacks.x,
        y: mine.stacks.floor + 2,
        width: Math.max(count.height, count.x - mine.stacks.x),
        height: count.height
      }
    : { ...count, x: count.x + reserved, width: count.width - reserved }
  const notice = whyNot(words, { why: 'exchange unknown' }, name)
  // The longer outcome notice stands just below the counts and above the buttons.
  const noticeX = laptop ? mine.stacks.x : count.x
  const noticeY = count.y + count.height - 5
  const noticeBox = {
    x: noticeX,
    y: noticeY,
    width: width - noticeX - (laptop ? 0 : count.x),
    height: buttons.y - noticeY
  }
  const shallow = width > height && !laptop
  const landscapeNotice = {
    left: count.x + count.width,
    top: Math.min(count.y + (count.height - 30) / 2, buttons.y - 30),
    width: mine.clothCount.x - count.x - count.width,
    height: 30,
    fontSize: 14,
    lineHeight: 1.05,
    whiteSpace: 'normal' as const,
    textAlign: 'center' as const,
    justifyContent: 'center'
  }
  return (
    <>
      {reason && (
        <Label box={box} plain={reason}>
          <span role="status">{reason}</span>
        </Label>
      )}
      {uncertain &&
        (shallow ? (
          <div className="label" role="status" style={landscapeNotice}>
            {notice}
          </div>
        ) : (
          <Label
            box={noticeBox}
            plain={notice}
            center={noticeBox.x + noticeBox.width / 2}
          >
            <span role="status">{notice}</span>
          </Label>
        ))}
    </>
  )
}
